import { norm } from './texte.ts';

export type Rayon = 'fl' | 'cr' | 'po' | 'ep' | 'su' | 'autre';

export const RAYONS: Record<Rayon, string> = {
  fl: 'Fruits & légumes',
  cr: 'Crèmerie',
  po: 'Poisson & viande',
  ep: 'Épicerie',
  su: 'Surgelés',
  autre: 'Autre',
};

// Ce que Popote sait d'un aliment. `nom` : le bon nom (synonymes regroupés sous lui) ; `poids` : g d'une pièce, 0 si
// l'aliment ne se compte pas ; `basique` : on en a toujours (sel…), jamais dans les courses ; `ordre` : place dans le magasin.
export type InfoAliment = { nom: string; rayon: Rayon; compte: boolean; poids: number; basique: boolean; ordre: number; famille: string; saison: [number, number] | null; pret?: boolean };

// Dictionnaire, dans l'ordre des allées. Une ligne : « bon nom|synonymes / noms anglais / poids d'une pièce en g ».
// Le poids manque = ne se compte pas. « b » : basique. « s:10-3 » : de saison d'octobre à mars (calendrier France).
// « #légume » : famille des lignes qui suivent (pour la recherche : « poisson » trouve le cabillaud).
// Un aliment qui s'achète à la pièce doit avoir un poids, sinon « 2 mangues » s'affiche en orange (à vérifier).
const DICO: Record<Exclude<Rayon, 'autre'>, string> = {
  fl: `
#légume
pomme de terre|patate|pdt|pomme de terre grenaille|grenaille/potato|potatoes/150
patate douce/sweet potato/300
carotte/carrot/100
oignon|oignon jaune|oignon blanc/onion|yellow onion|white onion/100
oignon rouge/red onion/100
échalote/shallot/30
ail|gousse d'ail|gousses d'ail/garlic|garlic clove/5
oignon nouveau|cébette/spring onion|green onion|scallion/20
poireau/leek/200/s:9-4
céleri|céleri branche/celery/40
céleri-rave/celeriac/600/s:9-3
navet/turnip/150/s:10-3
radis/radish/10/s:4-7
betterave/beetroot|beet/150/s:9-3
panais/parsnip/150/s:10-3
topinambour/jerusalem artichoke/50/s:10-3
courgette/zucchini|courgette/200/s:6-9
aubergine/eggplant|aubergine/300/s:6-9
poivron/bell pepper/150/s:7-9
poivron rouge/red pepper|red bell pepper/150/s:7-9
poivron vert/green pepper|green bell pepper/150/s:7-9
poivron jaune/yellow pepper|yellow bell pepper/150/s:7-9
piment|piment rouge|piment oiseau/chili|chilli|red chili|chili pepper/10
tomate/tomato/120/s:6-9
tomate cerise/cherry tomato|cherry tomatoes/15/s:6-9
concombre/cucumber/300/s:5-9
avocat/avocado/200
brocoli/broccoli/s:6-11
chou-fleur|chou fleur/cauliflower/800/s:9-3
chou|chou blanc|chou vert/cabbage/1000/s:10-3
chou rouge/red cabbage/1000/s:10-3
chou kale|kale/kale/s:10-2
chou chinois|pak choï|bok choy/bok choy|pak choi/250
choux de Bruxelles/brussels sprouts/s:10-2
fenouil/fennel/250/s:6-11
artichaut/artichoke/300/s:5-9
asperge/asparagus/s:4-6
haricot vert/green bean|green beans/s:6-9
pois gourmands/snow peas|sugar snap peas/s:5-7
châtaigne|châtaignes|marron/chestnut|chestnuts/s:10-12
petit pois/peas|green peas/s:5-7
fève/broad bean|fava bean/s:5-7
maïs/corn|sweet corn/s:8-9
butternut|courge butternut/butternut squash|butternut/1000/s:9-2
potimarron/red kuri squash|kuri squash/1000/s:9-2
potiron|citrouille/pumpkin/2000/s:9-12
courge/squash/s:9-1
champignon|champignon de Paris|champignons de Paris|champignon brun|champignons bruns/mushroom|button mushroom|mushrooms/20
champignon shiitake|shiitake/shiitake
pousse de soja|pousses de soja|germe de soja/bean sprouts
épinard|pousse d'épinard|pousses d'épinards/spinach|baby spinach/s:9-5
#salade
salade|laitue|salade verte/lettuce|salad/s:4-10
roquette/rocket|arugula/s:4-10
mâche/lamb's lettuce/s:10-3
endive/endive|chicory/120/s:10-4
cresson/watercress
#herbe
persil|persil plat/parsley|flat-leaf parsley
coriandre/coriander|cilantro
basilic/basil
menthe/mint
ciboulette/chives
aneth/dill
thym/thyme
romarin/rosemary
laurier|feuille de laurier/bay leaf|bay leaves
estragon/tarragon
sauge/sage
citronnelle/lemongrass
gingembre|gingembre frais/ginger|fresh ginger
#fruit
citron|citron jaune/lemon/100
citron vert/lime/70
orange/orange/200/s:12-3
pamplemousse/grapefruit/350/s:12-4
clémentine|mandarine/clementine|mandarin|tangerine/70/s:11-2
pomme/apple/150/s:9-3
poire/pear/170/s:8-2
banane/banana/120
kiwi/kiwi/80/s:11-4
mangue/mango/300
ananas/pineapple/1500
pêche/peach/150/s:6-9
nectarine/nectarine/150/s:6-9
abricot/apricot/45/s:6-8
prune/plum/50/s:7-9
cerise/cherry|cherries/s:5-7
raisin/grape|grapes/s:8-10
fraise/strawberry|strawberries/s:5-7
framboise/raspberry|raspberries/s:6-9
myrtille/blueberry|blueberries/s:7-9
mûre/blackberry|blackberries/s:8-9
melon/melon/1000/s:6-9
pastèque/watermelon/3000/s:7-8
figue/fig/50/s:8-10
grenade/pomegranate/300/s:10-12
fruit de la passion/passion fruit/40
datte/date|dates/10
noix de coco/coconut/500
#légume
pomme de terre nouvelle|pomme de terre primeur/new potato|new potatoes/50/s:5-7
chou-rave|chou rave/kohlrabi/200/s:6-10
chou romanesco|romanesco/romanesco/600/s:9-11
chou frisé|chou de Milan/savoy cabbage/1000/s:10-3
chou pointu/pointed cabbage|sweetheart cabbage/800
chou pé-tsaï|chou de Chine/napa cabbage|chinese cabbage/1000
rutabaga/rutabaga|swede/400/s:10-3
radis noir/black radish/300/s:10-3
daïkon|radis blanc|radis daïkon/daikon/400
betterave chioggia/chioggia beet/150/s:9-3
salsifis/salsify/80/s:10-3
crosne/chinese artichoke/s:11-3
cardon/cardoon/1000/s:10-12
blette|bette|poirée/swiss chard|chard/s:6-11
côte de blette/chard stalks/50
oseille/sorrel/s:4-10
pourpier/purslane/s:5-9
tétragone/new zealand spinach/s:6-10
ortie/nettle/s:3-6
ail noir/black garlic/5
ail des ours/wild garlic|ramps/s:3-5
aillet|ail nouveau/green garlic/10/s:4-6
oignon rose|oignon rose de Roscoff/pink onion/100
oignon grelot/pearl onion/15
piment vert|jalapeño/green chili|green chilli|jalapeno pepper/15
piment doux|piment végétarien/sweet pepper/20
poivron orange/orange pepper/150/s:7-9
poivron corne|poivron pointu/pointed pepper|romano pepper/100/s:7-9
tomate cœur de bœuf|cœur de bœuf/beefsteak tomato/250/s:6-9
tomate grappe|tomates en grappe/vine tomato|vine tomatoes/110/s:6-9
tomate ancienne|tomate noire de Crimée/heirloom tomato|heirloom tomatoes/200/s:6-9
tomate verte/green tomato/120/s:7-10
tomate cocktail/cocktail tomato/40/s:6-9
tomate allongée|tomate roma|tomate olivette/plum tomato|roma tomato/80/s:6-9
tomatille|tomatillo/tomatillo/40
mini-concombre|concombre libanais/baby cucumber|persian cucumber/100/s:5-9
courgette ronde/round zucchini/250/s:6-9
courgette jaune/yellow squash|yellow zucchini/200/s:6-9
fleur de courgette/zucchini flower|courgette flowers/10/s:6-8
courge spaghetti|spaghetti végétal/spaghetti squash/1200/s:9-1
courge musquée|courge muscade|musquée de Provence/musk squash/2500/s:9-2
courge longue de Nice/tromboncino squash/1500/s:9-1
courge delicata|delicata/delicata squash/500/s:9-1
pâtisson/pattypan squash/400/s:7-10
giraumon/west indian pumpkin/2000
chayote|christophine|chouchou/chayote/300
gombo/okra/10
haricot plat|haricot coco plat/runner beans|flat beans/s:6-9
haricot beurre/wax beans|yellow beans/s:6-9
haricot à écosser|coco de Paimpol/fresh shelling beans/s:7-10
pois mange-tout/mangetout/s:5-7
edamame/edamame
épi de maïs|maïs en épi/corn on the cob|ear of corn/250/s:8-9
mini-maïs|mini maïs/baby corn/10
asperge blanche/white asparagus/40/s:4-6
asperge verte/green asparagus/25/s:4-6
artichaut poivrade|artichaut violet/baby artichoke/80/s:5-9
cœur d'artichaut/artichoke heart/40
fond d'artichaut/artichoke bottom/50
cœur de palmier/hearts of palm/40
pousse de bambou/bamboo shoot
châtaigne d'eau/water chestnut
graines germées|alfalfa|luzerne germée/sprouts|alfalfa sprouts
manioc|cassave/cassava|yuca/400
igname/yam/800
taro|dachine/taro/300
banane plantain|plantain/plantain/250
fruit à pain/breadfruit/1200
moringa/moringa
salicorne/samphire|sea beans/s:6-8
champignon portobello|portobello/portobello mushroom|portobello/80
girolle|chanterelle/chanterelle|girolle mushrooms/s:6-10
cèpe|bolet/porcini|porcini mushrooms/80/s:8-10
morille/morel/s:4-5
pleurote/oyster mushroom/s:9-12
trompette de la mort/black trumpet mushrooms/s:9-11
pied-de-mouton|pieds-de-mouton/hedgehog mushroom/s:9-11
champignon noir/wood ear mushroom
champignon enoki|enoki/enoki|enoki mushrooms
champignons séchés/dried mushrooms
truffe|truffe noire|truffe blanche/truffle|black truffle/30/s:12-3
légumes à soupe|légumes pour potage/soup vegetables
légumes à couscous|légumes pour couscous/couscous vegetables
légumes à ratatouille/ratatouille vegetables
macédoine de légumes|macédoine/mixed diced vegetables
julienne de légumes|brunoise de légumes/julienned vegetables
crudités/raw vegetables
#salade
batavia/batavia lettuce/300/s:4-10
laitue iceberg|iceberg|salade iceberg/iceberg lettuce|iceberg/400
romaine|laitue romaine|salade romaine/romaine lettuce|romaine|cos lettuce/350/s:4-10
sucrine/little gem lettuce|little gem/120/s:4-10
feuille de chêne|salade feuille de chêne/oak leaf lettuce/250/s:4-10
frisée|chicorée frisée|salade frisée/frisee|curly endive/300/s:9-3
scarole/escarole/350/s:9-3
trévise|radicchio|chicorée rouge/radicchio/250/s:9-3
endive rouge|carmine/red endive/120/s:10-4
mesclun|jeunes pousses|mélange de salades/mixed greens|salad mix|spring mix
pissenlit/dandelion greens/s:3-5
#herbe
cerfeuil/chervil
sarriette/savory
marjolaine/marjoram
verveine|verveine citronnelle/lemon verbena
oxalis/wood sorrel
basilic thaï/thai basil
coriandre longue/culantro
livèche/lovage
mélisse/lemon balm
hysope/hyssop
raifort/horseradish
galanga/galangal
curcuma frais/fresh turmeric
feuille de combava|feuilles de kaffir/kaffir lime leaves|makrut lime leaves
feuille de curry/curry leaves
bouquet garni/bouquet garni/10
herbes fraîches|fines herbes|herbes aromatiques/fresh herbs|mixed herbs
#fruit
combava|citron combava/kaffir lime|makrut lime/60
yuzu/yuzu/100
bergamote/bergamot/150/s:12-2
cédrat/citron fruit/400/s:11-2
kumquat/kumquat/15/s:12-3
orange sanguine/blood orange/150/s:12-3
orange amère|bigarade/bitter orange|seville orange/150/s:1-2
pomelo/pomelo/800/s:12-4
pomme golden|golden/golden delicious apple/150/s:9-3
pomme granny smith|granny smith|granny/granny smith apple|granny smith/150/s:9-3
pomme gala|gala/gala apple/150/s:9-3
pomme pink lady|pink lady/pink lady apple/150/s:11-3
pomme reinette|pomme canada|reinette/reinette apple/180/s:10-3
pomme chantecler/chantecler apple/150/s:9-3
pomme fuji/fuji apple/150/s:9-3
pomme boskoop|boskoop/boskoop apple/180/s:10-3
poire conférence/conference pear/170/s:9-3
poire williams/bartlett pear|williams pear/170/s:8-10
poire comice/comice pear/200/s:9-2
nashi|poire asiatique/asian pear|nashi pear/250/s:9-10
coing/quince/250/s:10-11
pêche blanche/white peach/150/s:6-9
pêche jaune/yellow peach/150/s:6-9
pêche de vigne/vineyard peach/130/s:8-9
pêche plate/flat peach|donut peach/90/s:6-9
brugnon/brugnon/150/s:6-9
mirabelle/mirabelle plum/12/s:8-9
quetsche/damson/30/s:8-9
reine-claude|reines-claudes/greengage/35/s:8-9
griotte/sour cherry|sour cherries|morello cherries/6/s:6-7
raisin blanc/white grapes|green grapes/s:8-10
raisin noir|raisin rouge/black grapes|red grapes/s:8-10
raisin muscat/muscat grapes/s:8-10
fraise des bois/wild strawberries/s:6-9
gariguette/gariguette strawberries/s:4-6
groseille/redcurrant|red currants/s:6-8
groseille à maquereau/gooseberry|gooseberries/s:6-8
cassis/blackcurrant/s:7-8
canneberge|cranberry|cranberries/cranberry|cranberries/s:10-12
sureau|baies de sureau/elderberry|elderberries/s:8-9
fleur de sureau/elderflower/s:5-6
fruits rouges|fruits des bois/mixed berries|red berries
rhubarbe/rhubarb/s:4-6
melon d'Espagne|melon vert|melon miel/honeydew melon|honeydew/1500/s:7-10
papaye/papaya/500
papaye verte/green papaya/600
mangue verte/green mango/300
litchi/lychee/15/s:12-1
ramboutan/rambutan/20
longane/longan/8
kaki/persimmon/200/s:10-12
goyave/guava/100
carambole/star fruit|starfruit/120
corossol/soursop/1000
chérimole|anone|pomme cannelle/cherimoya|custard apple/300
jacquier|fruit du jacquier/jackfruit
durian|dourian/durian
feijoa/feijoa/40
pitaya|fruit du dragon/dragon fruit|pitaya/350
figue de Barbarie/prickly pear/100
grenadille/granadilla/90
mangoustan/mangosteen/70
physalis|amour en cage/physalis|cape gooseberries/5
nèfle/loquat|medlar/40
arbouse/arbutus berries/8
acérola|cerise acérola/acerola cherry/5
tamarin|pâte de tamarin/tamarind|tamarind paste
argousier|baies d'argousier/sea buckthorn
aronia/aronia berries
prune de Cythère/ambarella/80
`,
  cr: `
#œuf
œuf|œuf entier/egg|eggs|large egg/55
jaune d'œuf/egg yolk/20
blanc d'œuf/egg white/35
#laitier
lait/milk
lait demi-écrémé/semi-skimmed milk
lait entier/whole milk
lait végétal|lait d'avoine|lait de soja/oat milk|soy milk|plant milk
beurre|beurre doux/butter|unsalted butter
beurre demi-sel/salted butter
crème fraîche|crème épaisse/sour cream|crème fraîche
crème liquide|crème entière|crème fleurette|crème liquide entière/heavy cream|double cream|whipping cream
crème/cream
yaourt|yaourt nature/yogurt|yoghurt|plain yogurt/125
yaourt grec/greek yogurt/150
fromage blanc/quark
skyr/skyr
petit-suisse/petit suisse
#fromage
fromage/cheese
fromage râpé|emmental râpé/grated cheese|shredded cheese
emmental/emmental
gruyère/gruyere
comté/comte
parmesan|parmigiano/parmesan|parmigiano reggiano
pecorino/pecorino
mozzarella/mozzarella
burrata/burrata/125
ricotta/ricotta
mascarpone/mascarpone
feta/feta
chèvre|fromage de chèvre|bûche de chèvre/goat cheese|goat's cheese
cheddar/cheddar
raclette|fromage à raclette/raclette cheese
reblochon/reblochon/450
camembert/camembert/250
brie/brie
roquefort|bleu/blue cheese|roquefort
saint-agur/saint agur
boursin/boursin/150
fromage frais|cream cheese|philadelphia|st Moret|saint Moret/cream cheese
stracciatella/stracciatella
tome fraîche|tome/tome
halloumi/halloumi
#végétal
tofu/tofu
#pâte à tarte
pâte feuilletée/puff pastry/230
pâte brisée/shortcrust pastry/230
pâte sablée/sweet pastry/250
pâte à pizza/pizza dough/400
#pâtes
gnocchi|gnocchis/gnocchi
ravioles|raviole/ravioles
ravioli/ravioli
tortellini|tortellinis/tortellini
pâtes fraîches/fresh pasta
#œuf
œuf dur/hard-boiled egg|hard boiled eggs/55
œuf à la coque|œuf mollet|œuf poché|œuf au plat/soft-boiled egg|poached egg|fried egg/55
œuf de caille/quail egg/10
œuf de cane/duck egg/75
œuf d'oie/goose egg/150
#laitier
lait écrémé/skim milk|skimmed milk
lait cru/raw milk
lait de chèvre/goat milk|goat's milk
lait de brebis/sheep milk|sheep's milk
lait de bufflonne/buffalo milk
lait ribot|lait fermenté|babeurre|buttermilk/buttermilk
lait sans lactose/lactose-free milk
kéfir|kéfir de lait/kefir
crème légère|crème allégée/light cream|half-and-half
crème chantilly|chantilly/whipped cream
crème d'Isigny/isigny cream
crème aigre/smetana
crème anglaise/custard
beurre allégé/light butter
beurre salé/salted butter spread
beurre clarifié|ghee/ghee|clarified butter
margarine/margarine
yaourt au lait de brebis|yaourt de brebis/sheep yogurt/125
yaourt au lait de chèvre|yaourt de chèvre/goat yogurt/125
yaourt aux fruits/fruit yogurt/125
yaourt à boire/drinking yogurt/180
yaourt vanille|yaourt à la vanille/vanilla yogurt/125
faisselle/fresh curd cheese/100
lebneh|labneh/labneh
crème dessert/custard dessert/100
#fromage
fromage à tartiner/cheese spread
fromage fondu|vache qui rit/processed cheese/17
fromage à burger|tranche de cheddar|fromage en tranches/american cheese|cheese slices/20
fromage à fondue/fondue cheese
fromage à pâte dure/hard cheese
fromage de brebis|brebis/sheep cheese|sheep's cheese
chèvre frais|fromage de chèvre frais/fresh goat cheese
crottin de chèvre|crottin de Chavignol|crottin/crottin/60
cabécou/cabecou/35
rocamadour/rocamadour/35
picodon/picodon/60
pélardon/pelardon/60
chabichou/chabichou/150
sainte-maure|sainte-maure de Touraine/sainte-maure/250
selles-sur-cher/selles-sur-cher/150
valençay/valencay/220
pouligny-saint-pierre/pouligny-saint-pierre/250
banon/banon/100
tête de moine/tete de moine
beaufort/beaufort
abondance/abondance cheese
cantal|cantal jeune|cantal entre-deux/cantal
salers/salers cheese
laguiole/laguiole
saint-nectaire/saint-nectaire
morbier/morbier
appenzeller/appenzeller
fribourg|vacherin fribourgeois/vacherin fribourgeois
mont d'or|vacherin mont-d'or/mont d'or cheese/500/s:10-3
tomme de Savoie|tome de Savoie|tomme/tomme de savoie
tome des Bauges/tome des bauges
tomme des Pyrénées|tome des Pyrénées/tomme des pyrenees
ossau-iraty|fromage basque/ossau-iraty
manchego/manchego
mimolette/mimolette
gouda/gouda
gouda au cumin/cumin gouda
édam/edam
maasdam|leerdammer/maasdam
saint-paulin/saint-paulin
asiago/asiago
fontina/fontina
provolone/provolone
grana padano/grana padano
scamorza/scamorza/250
mozzarella di bufala|mozzarella de bufflonne|bufala/buffalo mozzarella/125
mozzarella râpée/shredded mozzarella
parmesan râpé/grated parmesan
gruyère râpé|comté râpé/grated gruyere
gorgonzola/gorgonzola
stilton/stilton
bleu d'Auvergne/bleu d'auvergne
bleu de Gex/bleu de gex
bleu des Causses/bleu des causses
bleu de Bresse/bleu de bresse
fourme d'Ambert/fourme d'ambert
fourme de Montbrison/fourme de montbrison
coulommiers/coulommiers/400
brie de Meaux/brie de meaux
brie de Melun/brie de melun
chaource/chaource/250
neufchâtel/neufchatel/200
carré de l'Est/carre de l'est/200
saint-marcellin/saint-marcellin/80
saint-félicien/saint-felicien/150
brillat-savarin/brillat-savarin/200
munster/munster/200
maroilles/maroilles/200
livarot/livarot/250
langres/langres/180
époisses/epoisses/250
pont-l'évêque/pont-l'eveque/350
vieux-lille/vieux lille
boulette d'Avesnes/boulette d'avesnes/200
cancoillotte/cancoillotte
brousse/brousse cheese
brocciu|bruccio/brocciu
paneer/paneer
kashkaval/kashkaval
babybel|mini babybel/babybel/22
kiri/kiri/18
fromage végétal|faux-mage/vegan cheese
#végétal
tofu fumé/smoked tofu
tofu soyeux/silken tofu
tofu ferme/firm tofu
tempeh/tempeh
seitan/seitan
protéines de soja texturées|PST/textured vegetable protein|tvp|soy chunks
steak végétal|steak de soja/veggie burger|veggie patty/90
haché végétal/plant-based mince
houmous|hummus/hummus|houmous
guacamole/guacamole
caviar d'aubergine/eggplant dip|baba ganoush
#laitier
tzatziki/tzatziki
#pâte à tarte
pâte filo|feuille de filo|pâte phyllo/filo pastry|phyllo dough|phyllo/20
feuille de brick|brick/brick pastry/17
pâte à pain/bread dough/400
pâte à raviolis|feuilles de raviolis|pâte à gyoza|feuilles à gyoza/gyoza wrappers|wonton wrappers/8
pâte à crêpes/crepe batter
#pâtes
cannelloni frais|raviolis frais/fresh ravioli
`,
  po: `
#volaille
poulet/chicken
blanc de poulet|blancs de poulet|filet de poulet|escalope de poulet/chicken breast|chicken breasts|chicken fillet/150
aiguillette de poulet/chicken tenders
cuisse de poulet/chicken leg|chicken legs/250
haut de cuisse|haut de cuisse de poulet/chicken thigh|chicken thighs/120
pilon de poulet/drumstick|drumsticks/100
poulet entier/whole chicken/1500
dinde/turkey
escalope de dinde/turkey breast
canard/duck
magret de canard/duck breast/350
#viande
bœuf/beef
steak/steak/150
steak haché/beef patty/125
viande hachée|bœuf haché|viande hachée de bœuf/minced beef|ground beef|mince
veau/veal
agneau/lamb
porc/pork
filet mignon/pork tenderloin|pork loin
lardons|lardon/bacon lardons|lardons
bacon/bacon
jambon|jambon blanc/ham/40
jambon cru|prosciutto/prosciutto|cured ham
mortadelle|mortadella/mortadella
chorizo/chorizo
saucisse/sausage|sausages/100
merguez/merguez/60
#poisson
saumon|pavé de saumon|filet de saumon/salmon|salmon fillet/150
saumon fumé/smoked salmon
thon/tuna
cabillaud|dos de cabillaud/cod/150
colin|lieu|lieu noir/pollock|hake/150
merlu/hake/150
truite/trout
dorade|daurade/sea bream/400
bar|loup/sea bass/400
sardine/sardine|sardines
maquereau/mackerel
#fruits de mer
crevette|crevettes/shrimp|prawn|prawns
moule|moules/mussels
noix de Saint-Jacques|saint-jacques/scallops
calamar|encornet/squid|calamari
#poisson
poisson|poisson blanc/fish|white fish
#volaille
volaille|escalope de volaille/poultry
poulet fermier/free-range chicken/1500
aile de poulet/chicken wing/80
poulet haché/ground chicken|minced chicken
carcasse de poulet/chicken carcass/500
coquelet/cornish hen|poussin/500
poule|poule au pot/boiling hen/2000
coq/rooster/2500
chapon/capon/3000
poularde/fattened hen/2000
pintade/guinea fowl/1400
caille/quail/180
pigeon|pigeonneau/pigeon|squab/400
faisan/pheasant/1200
perdrix|perdreau/partridge/400
oie/goose/4000
autruche|steak d'autruche/ostrich
cuisse de dinde/turkey leg/700
dinde hachée/ground turkey|minced turkey
rôti de dinde/turkey roast/1000
filet de canard|aiguillettes de canard/duck tenders
cuisse de canard|confit de canard|cuisse de canard confite/duck leg|duck confit/250
gésier|gésiers confits/gizzard
foie de volaille|foies de poulet/chicken liver
blanc de dinde|jambon de dinde|jambon de volaille/turkey ham/30
saucisse de volaille/chicken sausage/50
nuggets|nuggets de poulet/chicken nuggets/20
cordon bleu/cordon bleu/100
#viande
viande/meat
entrecôte/ribeye|rib eye steak/250
faux-filet|contre-filet/sirloin steak|strip steak/220
rumsteck|romsteck/rump steak/180
bavette|bavette d'aloyau/flank steak|bavette steak/180
onglet/hanger steak/180
hampe/skirt steak/180
tournedos|filet de bœuf/beef tenderloin|filet mignon steak/170
côte de bœuf/beef rib|prime rib/1000
rosbif|rôti de bœuf/roast beef|beef roast/900
rôti de porc/pork roast/900
rôti de veau/veal roast/900
paleron|macreuse/chuck steak|beef chuck
gîte|gîte à la noix/beef shank
jarret de bœuf/beef shin
joue de bœuf/beef cheek/350
joue de porc/pork cheek/70
plat de côtes/short ribs
queue de bœuf/oxtail
bœuf bourguignon|bœuf à braiser|viande à bourguignon|viande à mijoter/stewing beef|beef stew meat
bœuf à fondue|viande à fondue/fondue beef
émincé de bœuf|lamelles de bœuf/beef strips
carpaccio de bœuf|carpaccio/beef carpaccio
os à moelle/marrow bone/200
boulettes de bœuf|boulettes de viande/meatball/30
escalope de veau/veal cutlet|veal escalope/130
côte de veau/veal chop/250
jarret de veau|osso buco/veal shank|osso buco/300
blanquette de veau|veau à blanquette/veal stew meat
paupiette de veau|paupiette/veal paupiette/130
ris de veau/veal sweetbreads|sweetbreads
rognon|rognon de veau/kidney
foie de veau/calf's liver|calf liver/130
foie de porc/pork liver
foie de bœuf/beef liver
tête de veau/calf's head
langue de bœuf/beef tongue/1500
cervelle|cervelle d'agneau/lamb brains
tripes/tripe
gigot d'agneau|gigot/leg of lamb/2000
souris d'agneau/lamb shank/400
épaule d'agneau/lamb shoulder/1500
côtelette d'agneau|côte d'agneau/lamb chop/80
carré d'agneau/rack of lamb/800
collier d'agneau/lamb neck
agneau haché/ground lamb|minced lamb
mouton/mutton
chevreau|cabri/goat meat|kid goat
côte de porc|côtelette de porc/pork chop/180
échine de porc|échine/pork shoulder|pork butt
épaule de porc/pork shoulder joint
travers de porc|ribs/spare ribs|pork ribs
jarret de porc/pork shank|ham hock/800
poitrine de porc/pork belly
rouelle de porc/pork leg steak/1000
porc haché|chair de porc/ground pork|minced pork
sauté de porc/diced pork
palette de porc|palette/pork blade shoulder/1000
pied de porc/pig's trotter/300
oreille de porc/pig's ear/150
lapin|cuisse de lapin|râble de lapin/rabbit/300
lièvre/hare/2500
sanglier/wild boar
chevreuil|biche|cerf/venison
gibier/game meat
cheval|viande de cheval/horse meat
bison/bison
grenouille|cuisses de grenouille/frog legs
kefta|köfte/kofta|kefta
brochette de bœuf/beef skewer/120
viande des Grisons|viande de Grisons/dried beef|bundnerfleisch
bresaola/bresaola
pastrami/pastrami
corned-beef|corned beef/corned beef
foie gras/foie gras
lard|lard fumé|poitrine fumée|poitrine de porc fumée/smoked pork belly|streaky bacon
lard gras|lard de Colonnata/fatback|lardo
pancetta/pancetta
guanciale/guanciale
speck/speck
coppa/coppa
jambon de Bayonne|jambon de pays|jambon sec/bayonne ham/20
jambon serrano|serrano|jambon ibérique|pata negra/serrano ham|iberico ham/15
jambon de Parme/parma ham/15
jambon fumé/smoked ham/30
jambon à griller|tranche de jambon épaisse/gammon|ham steak/150
jambon persillé/parsleyed ham
jambonneau/cured ham hock/500
dés de jambon|allumettes de jambon/diced ham|ham cubes
allumettes de lardons|allumettes de bacon/bacon matchsticks
salami/salami/8
saucisson|saucisson sec/dry sausage|saucisson
rosette|rosette de Lyon/rosette de lyon/8
saucisse sèche|fuet/cured sausage
saucisson à l'ail/garlic sausage
saucisson à cuire|saucisson brioché|saucisson de Lyon/cooking sausage/400
cervelas/cervelas/100
pepperoni/pepperoni
nduja/nduja
soubressade|sobrassada/sobrassada
chipolata/chipolata/60
saucisse de Toulouse/toulouse sausage/130
saucisse de Morteau|morteau/morteau sausage/350
saucisse de Montbéliard|montbéliard/montbeliard sausage/150
saucisse de Strasbourg|saucisse de Francfort|knack|knacki/frankfurter|hot dog sausage|wiener/40
saucisse cocktail/cocktail sausage/10
saucisse fumée/smoked sausage/150
diot/diot sausage/120
chair à saucisse/sausage meat
boudin noir|boudin/blood sausage|black pudding/120
boudin blanc/white pudding|boudin blanc/120
boudin antillais|boudin créole/creole blood sausage/40
andouillette/andouillette/150
andouille|andouille de Guémené|andouille de Vire/andouille
fromage de tête|museau/head cheese|brawn
pâté de campagne|terrine de campagne|terrine/country-style terrine
pâté de foie|mousse de foie/liver spread
pâté en croûte/meat pie terrine
rillettes|rillettes de porc/pork rillettes
rillettes de canard|rillettes d'oie/duck rillettes
rillettes de poulet/chicken rillettes
quenelle|quenelle nature/quenelle/80
saindoux/pork lard
graisse de canard|graisse d'oie/duck fat|goose fat
#poisson
saumon sauvage/wild salmon/150
gravlax|saumon gravlax/gravlax
truite fumée/smoked trout
truite saumonée/salmon trout
thon rouge|thon germon|thon albacore|steak de thon|pavé de thon/tuna steak|bluefin tuna|yellowfin tuna/150
thon en boîte|thon au naturel|miettes de thon|thon à l'huile/canned tuna|tinned tuna
morue|morue salée|morue dessalée/salt cod|salted cod
églefin|aiglefin/haddock fish
haddock|haddock fumé/smoked haddock
merlan/whiting/150
lieu jaune/pollack/150
filet de julienne|lingue/ling fish/150
limande|limande-sole/lemon sole|dab/150
sole|filet de sole/dover sole/250
carrelet|plie/plaice/250
turbot/turbot/1500
barbue/brill/1000
flétan/halibut/150
lotte|baudroie|queue de lotte/monkfish
raie|aile de raie/skate wing|skate/250
roussette|saumonette/dogfish/200
espadon/swordfish/150
mahi-mahi|mahi mahi|dorade coryphène/mahi mahi/150
vivaneau/red snapper|snapper/400
mérou/grouper
mulet/grey mullet/500
rouget|rouget barbet|rouget-barbet|filet de rouget/red mullet/150
grondin/gurnard/250
rascasse/scorpion fish/300
sébaste/redfish|ocean perch/150
saint-pierre/john dory/600
congre/conger eel
anguille|anguille fumée/eel|smoked eel
hareng/herring/120
hareng fumé|filets de hareng/smoked herring|kipper/50
rollmops/rollmops/60
sprat/sprat/10
éperlan/smelt/15
anchois|filet d'anchois/anchovy|anchovies|anchovy fillets/4
sardines à l'huile|sardines en boîte/canned sardines|tinned sardines/25
filets de maquereau|maquereau fumé/smoked mackerel|mackerel fillets/60
bonite/bonito/400
carpe/carp/1500
brochet/pike fish/1500
sandre/zander|pikeperch/800
perche|filet de perche|perche du Nil/perch|nile perch/120
tilapia/tilapia/120
panga/pangasius|basa/150
esturgeon/sturgeon
omble chevalier/arctic char/250
corégone|lavaret|féra/whitefish
grenadier/grenadier fish
requin/shark
poisson pané|bâtonnet de poisson/fish finger|fish sticks/30
surimi|bâtonnet de surimi|bâtonnets de crabe/surimi|crab sticks|imitation crab/16
œufs de lompe|œufs de lump/lumpfish roe
œufs de saumon/salmon roe|ikura
œufs de truite/trout roe
œufs de poisson|tobiko|masago/fish roe|tobiko|masago
caviar/caviar
tarama/taramasalata
foie de morue/cod liver
rillettes de saumon|rillettes de thon|rillettes de maquereau|rillettes de poisson/fish rillettes
soupe de poisson/fish soup
#fruits de mer
gambas/king prawns|tiger prawns|jumbo shrimp/25
crevette rose/pink shrimp
crevette grise/brown shrimp
langoustine/langoustine|scampi/50
langouste/spiny lobster|rock lobster/800
homard/lobster/600
crabe|tourteau|chair de crabe|miettes de crabe/crab|crab meat
araignée de mer/spider crab/1000
écrevisse/crayfish|crawfish/40
huître/oyster/80/s:9-4
pétoncle/bay scallops|queen scallops
palourde|clam/clam/15
coques/cockle
bulot/whelk/25
bigorneau/winkle|periwinkles
couteau de mer/razor clam/30
ormeau/abalone/100
oursin/sea urchin/80
poulpe|pieuvre/octopus/1000
seiche|blanc de seiche/cuttlefish/250
supions|chipirons/baby squid
escargot/snail/10
fruits de mer|cocktail de fruits de mer/seafood|seafood mix
`,
  ep: `
#pâtes
pâtes|pâte/pasta
spaghetti|spaghettis/spaghetti
tagliatelle|tagliatelles/tagliatelle
penne/penne
fusilli/fusilli
coquillettes/macaroni
lasagne|lasagnes|feuille de lasagne|feuilles de lasagne/lasagna|lasagne|lasagna sheets/20
orzo|orzos|pâtes orzo/orzo
nouilles/noodles
nouilles de riz|vermicelles de riz/rice noodles|rice vermicelli
nouilles udon|udon/udon
ramen|nouilles ramen/ramen noodles
#riz
riz/rice
riz basmati/basmati rice
riz thaï/jasmine rice
riz rond/short grain rice
riz à risotto|riz arborio/arborio rice|risotto rice
#céréale
semoule/couscous|semolina
quinoa/quinoa
boulgour/bulgur
lentilles|lentille/lentils
lentilles corail/red lentils
pois chiche|pois chiches/chickpeas|chickpea
haricot rouge|haricots rouges/kidney beans
haricot blanc|haricots blancs/white beans|cannellini beans
flocons d'avoine/oats|rolled oats|oat flakes
#épicerie
farine|farine de blé/flour|all-purpose flour|plain flour
maïzena|fécule de maïs|fécule/cornstarch|cornflour
stévia/stevia
sucre|sucre en poudre|sucre blanc/sugar|white sugar|caster sugar
sucre roux|cassonade/brown sugar
sucre glace/icing sugar|powdered sugar
sucre vanillé/vanilla sugar
levure chimique/baking powder
levure boulangère/yeast|dry yeast
bicarbonate/baking soda
miel/honey
sirop d'érable/maple syrup
sirop d'agave/agave syrup
confiture/jam
pâte à tartiner/chocolate spread
chocolat|chocolat noir|chocolat pâtissier/chocolate|dark chocolate
chocolat au lait/milk chocolate
chocolat blanc/white chocolate
pépites de chocolat/chocolate chips
cacao|cacao en poudre/cocoa|cocoa powder
vanille|extrait de vanille|gousse de vanille/vanilla|vanilla extract
amande|amandes|poudre d'amande/almond|almonds|almond flour|ground almonds
noisette|noisettes/hazelnut|hazelnuts
noix/walnut|walnuts
noix de cajou/cashew|cashews
cacahuète|cacahuètes/peanut|peanuts
beurre de cacahuète/peanut butter
pistache|pistaches/pistachio|pistachios
graines de sésame|sésame/sesame seeds|sesame
graines de chia/chia seeds
pignons de pin/pine nuts
raisins secs/raisins
spéculoos|speculoos|biscuit spéculoos/speculoos|biscoff/8
biscuit|biscuits/biscuits|cookies/10
pain/bread
baguette/baguette/250
pain de mie/sandwich bread|white bread
muffin anglais|english muffin|english muffins/english muffin/60
pain burger/burger bun|burger buns/60
pita|pain pita/pita|pita bread/60
tortilla|wrap|wraps/tortilla|wrap/40
galette de riz|feuilles de riz/rice paper
chapelure/breadcrumbs|panko
huile|huile neutre|huile de tournesol|huile végétale/oil|vegetable oil|sunflower oil/b
huile d'olive/olive oil|extra virgin olive oil/b
huile de sésame/sesame oil
vinaigre|vinaigre de vin/vinegar|wine vinegar
vinaigre balsamique/balsamic vinegar
vinaigre de riz/rice vinegar
sel|sel fin|gros sel|fleur de sel/salt|sea salt/b
poivre|poivre noir/pepper|black pepper/b
eau|eau chaude|eau froide|eau du robinet/water|hot water/b
eau pétillante/sparkling water|soda water
eau de fleur d'oranger/orange blossom water
glaçons/ice|ice cubes/b
moutarde|moutarde de Dijon/mustard|dijon mustard
moutarde à l'ancienne/wholegrain mustard
ketchup/ketchup
mayonnaise/mayonnaise|mayo
sauce soja|sauce soja salée/soy sauce|soya sauce
sauce soja sucrée/sweet soy sauce|kecap manis
sauce huître|sauce d'huître/oyster sauce
nuoc-mâm|nuoc mam|sauce poisson/fish sauce
sauce sriracha|sriracha/sriracha
mirin/mirin
pâte de curry/curry paste|red curry paste|green curry paste
lait de coco/coconut milk
crème de coco/coconut cream
sauce tomate|coulis de tomate|passata/tomato sauce|passata
concentré de tomate/tomato paste|tomato puree
tomates concassées|tomates pelées/canned tomatoes|chopped tomatoes|diced tomatoes
pesto/pesto
sauce aigre-douce|sauce aigre douce/sweet and sour sauce
sauce à la truffe|huile de truffe/truffle sauce|truffle oil
tahini|tahin/tahini
bouillon|cube de bouillon|bouillon cube|cube bouillon|bouillon de volaille|bouillon de légumes|cube de bouillon de poulet|cube bouillon de poulet|cube de bouillon de volaille/stock|broth|chicken stock|vegetable stock|stock cube/10
vin blanc/white wine
vin rouge/red wine
armagnac|cognac|rhum/brandy|rum
spiritueux sans alcool/non-alcoholic spirit
olive|olives/olive|olives
câpre|câpres/capers
cornichon|cornichons/gherkins|pickles
#épice
curry|curry en poudre/curry powder
paprika|paprika fumé/paprika|smoked paprika
cumin/cumin
curcuma/turmeric
cannelle/cinnamon
muscade/nutmeg
piment d'Espelette/espelette pepper
piment en poudre|chili en poudre/chili powder|chilli flakes
herbes de Provence/herbes de provence
origan/oregano
ras el hanout/ras el hanout
gingembre en poudre/ground ginger
cinq-épices/five spice
épices/spices
#pâtes
pâtes complètes/whole wheat pasta|wholemeal pasta
pâtes sans gluten/gluten-free pasta
linguine/linguine
farfalle/farfalle|bow tie pasta
rigatoni/rigatoni
macaroni/elbow macaroni
conchiglie|conchiglioni/conchiglie|pasta shells|jumbo pasta shells
capellini|cheveux d'ange/capellini|angel hair pasta
pappardelle/pappardelle
fettuccine|fettuccini/fettuccine
bucatini/bucatini
orecchiette/orecchiette
casarecce/casarecce
paccheri/paccheri
ziti/ziti
cannelloni/cannelloni|manicotti/15
torsades|torti/rotini
vermicelles|pâtes à potage|pâtes alphabet/soup pasta|vermicelli
crozets/crozets
spaetzle|spätzle/spaetzle|spatzle
nouilles soba|soba/soba|soba noodles
nouilles chinoises|nouilles aux œufs/egg noodles|chinese noodles
nouilles sautées/fried noodles
vermicelles de soja/glass noodles|cellophane noodles
#riz
riz blanc|riz long|riz long grain/white rice|long grain rice
riz complet|riz brun/brown rice
riz semi-complet/semi-brown rice
riz sauvage/wild rice
riz rouge/red rice
riz noir/black rice
riz gluant/glutinous rice|sticky rice
riz à sushi/sushi rice
riz au jasmin|riz jasmin/jasmine white rice
riz étuvé/parboiled rice
riz de Camargue/camargue rice
riz carnaroli/carnaroli rice
riz à paella|riz bomba/paella rice|bomba rice
galette de riz soufflé|galette de maïs/rice cake/8
#céréale
semoule fine|semoule de blé/fine semolina
semoule complète/whole wheat couscous
graine de couscous/couscous grain
couscous perlé|pâtes perlées|fregola/pearl couscous|israeli couscous
polenta|semoule de maïs/polenta|cornmeal
blé|blé précuit|ebly/wheat berries|pre-cooked wheat
épeautre|petit épeautre/spelt|einkorn
orge|orge perlé|orge mondé/barley|pearl barley
avoine/oat groats
millet|millet décortiqué/millet
sarrasin|graines de sarrasin|kasha/buckwheat|buckwheat groats
seigle/rye
amarante/amaranth
teff/teff
sorgho/sorghum
fonio/fonio
freekeh|frik/freekeh
kamut|blé khorasan/kamut
son d'avoine/oat bran
son de blé/wheat bran
germe de blé/wheat germ
lentilles vertes|lentilles du Puy/green lentils|puy lentils
lentilles blondes|lentilles brunes/brown lentils
lentilles beluga|lentilles noires/beluga lentils|black lentils
pois cassés/split peas
haricots noirs/black beans
haricots mungo/mung beans
haricots azuki|azuki/adzuki beans|azuki beans
haricots cornille|cornille/black-eyed peas
haricots de Lima/lima beans|butter beans
haricots coco/navy beans
haricots tarbais/tarbais beans
flageolets/flageolet beans
haricots pinto/pinto beans
lupins/lupin beans
graines de soja|soja/soybeans|soya beans
pois d'Angole/pigeon peas
légumes secs|légumineuses/pulses|legumes
corn flakes|pétales de maïs/corn flakes
céréales|céréales du petit déjeuner/breakfast cereal|cereal
muesli/muesli
granola/granola
riz soufflé/puffed rice|rice krispies
pop-corn|maïs à pop-corn/popcorn
#épicerie
farine T45|farine fluide/cake flour|pastry flour
farine T55/bread flour t55
farine T65/bread flour
farine T80|farine semi-complète/semi-whole flour
farine complète|farine intégrale|farine T110|farine T150/whole wheat flour|wholemeal flour
farine à gâteau|farine avec levure/self-raising flour|self-rising flour
farine de sarrasin/buckwheat flour
farine de seigle/rye flour
farine d'épeautre/spelt flour
farine de riz/rice flour
farine de riz gluant/glutinous rice flour|mochiko
farine de maïs/corn flour|masa harina
farine de pois chiche/chickpea flour|gram flour
farine de châtaigne/chestnut flour
farine de coco/coconut flour
farine d'avoine/oat flour
farine de soja/soy flour
farine de lentilles/lentil flour
farine de manioc/cassava flour
farine de millet|farine d'orge/millet flour|barley flour
fécule de pomme de terre/potato starch
fécule de tapioca|tapioca|perles de tapioca|perles du Japon/tapioca|tapioca starch|tapioca pearls
fécule d'arrow-root|arrow-root/arrowroot
gluten de blé/vital wheat gluten
psyllium/psyllium husk
gélatine|feuille de gélatine/gelatin|gelatine|gelatin sheets/2
agar-agar|agar/agar agar|agar
pectine/pectin
gomme de guar|gomme xanthane/xanthan gum|guar gum
levure fraîche|levure de boulanger|levure fraîche de boulanger/fresh yeast
levain/sourdough starter
levure de bière|levure maltée|levure nutritionnelle/nutritional yeast|brewer's yeast
crème de tartre/cream of tartar
sucre en morceaux|morceau de sucre/sugar cube/5
sucre de canne/cane sugar
sucre muscovado|muscovado|sucre complet|rapadura/muscovado sugar
sucre vergeoise|vergeoise/vergeoise sugar
sucre de coco/coconut sugar
sucre gélifiant|sucre à confiture/jam sugar
sucre perlé/pearl sugar
fructose/fructose
édulcorant|aspartame/sweetener
xylitol|érythritol/xylitol|erythritol
mélasse/molasses|treacle
sirop de glucose|glucose/glucose syrup|corn syrup
sirop de riz/rice syrup
sirop de dattes/date syrup
sirop de grenadine|grenadine/grenadine
sirop|sirop de menthe|sirop à l'eau/cordial
caramel|caramel liquide/caramel|caramel sauce
caramel au beurre salé/salted caramel
confiture de lait|dulce de leche/dulce de leche
confiture d'abricot/apricot jam
confiture de fraise/strawberry jam
confiture de framboise/raspberry jam
confiture de figue/fig jam
confiture de myrtille/blueberry jam
confiture de cerise/cherry jam
gelée de groseille/redcurrant jelly
marmelade|marmelade d'orange/marmalade|orange marmalade
crème de marrons|crème de châtaigne/chestnut cream|chestnut spread
purée de marrons/chestnut puree
marrons glacés/candied chestnuts/20
compote|compote de pommes/applesauce|apple sauce/100
lait concentré sucré/condensed milk|sweetened condensed milk
lait concentré|lait concentré non sucré/evaporated milk
lait en poudre/powdered milk|milk powder
chocolat en poudre/hot chocolate powder|drinking chocolate
chocolat blond|dulcey/blond chocolate
chocolat pralinoise|pralinoise/praline chocolate
beurre de cacao/cocoa butter
fèves de cacao|grué de cacao/cocoa nibs|cacao nibs
praliné|pâte de praliné/praline paste
pralines roses/pralines
pralin/crushed praline
gavottes|crêpes dentelle|feuilletine/feuilletine/5
pâte d'amande/marzipan|almond paste
pâte de pistache/pistachio paste
pâte à sucre/fondant icing
vermicelles multicolores|vermicelles en chocolat/sprinkles
colorant alimentaire|colorant/food coloring|food colouring
arôme vanille|vanille en poudre|vanille liquide/vanilla powder|vanilla essence
arôme amande amère|extrait d'amande amère/almond extract
eau de rose/rose water
fruits confits|orange confite|écorces d'orange confites|cédrat confit/candied fruit|candied orange peel
gingembre confit/candied ginger|crystallized ginger
citron confit/preserved lemon/50
guimauve|marshmallow|chamallow/marshmallow/7
nougat/nougat
bonbon/candy|sweets
réglisse/licorice|liquorice
amandes effilées/flaked almonds|sliced almonds|slivered almonds
amandes entières/whole almonds
poudre de noisette|noisettes en poudre/hazelnut flour|ground hazelnuts
noix de pécan|pécan|pacane/pecan/3
noix de macadamia|macadamia/macadamia nuts|macadamia
noix du Brésil/brazil nut/5
noix de coco râpée|coco râpée/shredded coconut|desiccated coconut
purée d'amande|beurre d'amande/almond butter
purée de noisette/hazelnut butter
purée de cajou/cashew butter
graines de tournesol/sunflower seeds
graines de courge|pépins de courge/pumpkin seeds|pepitas
graines de lin|lin/flaxseed|flax seeds|linseed
graines de pavot|pavot/poppy seeds
graines de chanvre|chanvre/hemp seeds
graines de nigelle|nigelle/nigella seeds|black cumin
sésame noir/black sesame|black sesame seeds
gomasio/gomasio
mélange de graines/mixed seeds
fruits secs|mélange de fruits secs/dried fruit|mixed nuts
abricots secs/dried apricots/8
pruneaux/dried plums/10
figues sèches/dried figs/20
cranberries séchées|canneberges séchées/dried cranberries
baies de goji|goji/goji berries
bananes séchées|chips de banane/banana chips
tomates séchées/sun-dried tomatoes|sun dried tomatoes/5
fruits au sirop|cocktail de fruits/fruit cocktail
ananas en boîte|ananas au sirop/canned pineapple
pêches au sirop/canned peaches
poires au sirop/canned pears
maïs en boîte/canned corn|tinned corn
petits pois en boîte/canned peas
pain complet/whole wheat bread|wholemeal bread
pain de campagne/country bread
pain au levain/sourdough|sourdough bread
pain de seigle/rye bread
pain aux céréales/multigrain bread
pain sans gluten/gluten-free bread
pain rassis/stale bread
pain brioché/brioche bread
pain à hot-dog|pain hot-dog/hot dog bun/60
pain bagnat/pan bagnat bun/90
pain bao|bao/bao bun/50
pain suédois|pain polaire/polar bread|swedish flatbread/40
pain azyme|matzo/matzo
pain au lait/milk roll/35
pain d'épices/gingerbread
petit pain/bread roll/50
bagel/bagel/90
ciabatta/ciabatta/250
focaccia/focaccia/400
naan|cheese naan/naan|naan bread/100
chapati/chapati|roti/50
pain libanais|pain lavash|lavash/lebanese bread|lavash/60
tortilla de maïs/corn tortilla/25
tacos|coquilles à tacos/taco shell/13
galette de sarrasin|galette bretonne/buckwheat crepe|buckwheat galette/70
crêpe/crepe/50
blini/blini/15
gaufre/waffle/50
pancake/pancake/40
brioche/brioche/400
croissant/croissant/60
biscotte/rusk|melba toast/9
cracotte|pain craquant|wasa/crispbread/10
gressin/breadstick/6
bretzel/pretzel
croûtons/croutons
cracker|tuc/cracker/4
biscuits à la cuillère|boudoir/ladyfinger|savoiardi/7
petit-beurre|petits-beurre|petits beurre/petit beurre|butter biscuits/8
sablé|palets bretons/shortbread|butter cookies/12
biscuits digestifs|digestive/digestive biscuits|graham crackers/15
oreo/oreo/11
cookie|cookies au chocolat/chocolate chip cookies/20
macaron/macaron/15
meringue/meringue/15
madeleine/madeleine/25
amaretti/amaretti/6
génoise/sponge cake
gaufrette/wafer/6
cornet de glace/ice cream cone/8
chips|chips de pommes de terre/potato chips|crisps
tortilla chips|chips de maïs|nachos/tortilla chips|nachos
chips de crevette/prawn crackers
huile de colza/rapeseed oil|canola oil/b
huile d'arachide/peanut oil|groundnut oil/b
huile de pépins de raisin/grapeseed oil/b
huile de friture|huile pour friture/frying oil/b
huile de maïs/corn oil/b
huile de coco/coconut oil
huile de noix/walnut oil
huile de noisette/hazelnut oil
huile d'avocat/avocado oil
huile de lin/linseed oil|flaxseed oil
huile de palme/palm oil
huile pimentée|huile piquante/chili oil|chilli oil
vinaigre de cidre/apple cider vinegar|cider vinegar
vinaigre blanc|vinaigre d'alcool/distilled vinegar
vinaigre de vin blanc/white wine vinegar
vinaigre de vin rouge/red wine vinegar
vinaigre de Xérès/sherry vinegar
vinaigre de framboise/raspberry vinegar
vinaigre noir/black vinegar|chinkiang vinegar
crème de balsamique|crème balsamique/balsamic glaze
verjus/verjuice
sauce tamari|tamari/tamari
sauce teriyaki|teriyaki/teriyaki sauce
sauce ponzu|ponzu/ponzu
sauce hoisin|hoisin/hoisin sauce
sauce worcestershire|sauce worcester|worcestershire/worcestershire sauce
sauce barbecue|sauce BBQ/barbecue sauce|bbq sauce
sauce piquante|tabasco/hot sauce|tabasco
sauce chili douce|sauce sweet chili|sauce pour nems/sweet chili sauce
sauce burger/burger sauce
sauce algérienne|sauce samouraï|sauce andalouse/algerian sauce
sauce tartare/tartar sauce|tartare sauce
sauce cocktail/cocktail sauce
sauce césar|sauce caesar/caesar dressing
sauce béarnaise/bearnaise sauce
sauce hollandaise/hollandaise sauce
sauce béchamel|béchamel/bechamel|white sauce
sauce bolognaise|bolognaise/bolognese sauce
sauce arrabbiata|arrabbiata/arrabbiata sauce
sauce carbonara/carbonara sauce
sauce au poivre/peppercorn sauce
sauce curry/curry sauce
sauce tikka masala|sauce tandoori/tikka masala sauce
sauce satay|sauce cacahuète|saté/satay sauce|peanut sauce
sauce salsa|salsa/salsa
sauce pizza/pizza sauce
sauce enchilada/enchilada sauce
vinaigrette|sauce salade/vinaigrette|salad dressing
aïoli/aioli
rouille/rouille
harissa/harissa
sambal oelek|sambal/sambal oelek|sambal
gochujang/gochujang
gochugaru/gochugaru
kimchi/kimchi
choucroute|choucroute crue/sauerkraut
miso|pâte miso|miso blanc/miso|miso paste|white miso
wasabi/wasabi
sauce au chocolat|nappage chocolat/chocolate sauce
coulis de fruits rouges|coulis de framboise/berry coulis|raspberry coulis
pesto rosso|pesto rouge/red pesto|sun-dried tomato pesto
tapenade/olive tapenade|tapenade
caviar de tomates/tomato dip
ajvar/ajvar
chutney|chutney de mangue|chutney de figue/chutney|mango chutney
oignons au vinaigre|petits oignons blancs au vinaigre/pickled onions
piments au vinaigre/pickled chilies
poivrons grillés|poivrons marinés/roasted peppers|roasted red peppers
olives noires/black olives|kalamata olives
olives vertes/green olives
moutarde au miel/honey mustard
moutarde en poudre/mustard powder
crème de soja|crème soja/soy cream
crème d'avoine|crème végétale/oat cream|plant cream
lait d'amande|boisson à l'amande/almond milk
lait de riz|boisson au riz/rice milk
lait de noisette/hazelnut milk
eau de coco/coconut water
bouillon de bœuf|cube de bouillon de bœuf/beef broth|beef stock/10
bouillon de poisson|court-bouillon/fish broth|court bouillon
fumet de poisson|fumet de crustacés/fish stock
dashi/dashi
fond de volaille/chicken demi-glace
soupe à l'oignon déshydratée/onion soup mix
concentré de bouillon|extrait de levure|viandox|maggi|arôme maggi/yeast extract|maggi seasoning
#algue
algue nori|feuille de nori|nori/nori|nori sheets/3
algue wakamé|wakamé/wakame
algue kombu|kombu/kombu
algues|dulse|laitue de mer|spaghetti de mer/seaweed|dulse
spiruline/spirulina
#viande
fond de veau/veal stock
#boisson
jus de pomme/apple cider drink
jus de tomate/tomato juice drink
jus de raisin/grape juice drink
jus de cranberry/cranberry drink
jus multifruits|jus de fruits/fruit juice
sirop de fleur de sureau/elderflower cordial
limonade/lemonade
coca|coca-cola|cola/coke|cola
tonic|eau tonique|schweppes/tonic water
ginger beer|ginger ale/ginger beer|ginger ale
kombucha/kombucha
café|café moulu|café en grains|café soluble|expresso/coffee|espresso|instant coffee
thé|thé vert|thé noir|sachet de thé/tea|green tea|black tea/2
matcha|thé matcha/matcha
tisane|infusion|verveine séchée/herbal tea
chicorée soluble|chicorée liquide/chicory coffee
eau minérale|eau plate|bouteille d'eau/mineral water
#alcool
vin/wine
vin rosé/rose wine
vin doux|muscat|sauternes/sweet wine
vin jaune/vin jaune
champagne/champagne
crémant|mousseux|vin mousseux|vin pétillant/sparkling wine
prosecco/prosecco
bière|bière blonde/beer|lager
bière brune/stout|dark beer
bière blanche/wheat beer
bière sans alcool/non-alcoholic beer
cidre|cidre brut|cidre doux/hard cider
porto/port wine
madère/madeira wine
marsala/marsala
xérès/sherry
vermouth|martini/vermouth
vodka/vodka
gin/gin
whisky|bourbon/whiskey|whisky|bourbon
tequila/tequila
rhum ambré|rhum blanc|rhum brun/dark rum|white rum
calvados/calvados
kirsch/kirsch
eau-de-vie|eau de vie/eau de vie
liqueur|liqueur d'orange|grand marnier|cointreau|triple sec/orange liqueur|liqueur
amaretto/amaretto
limoncello/limoncello
baileys|liqueur de café|kahlua/coffee liqueur|irish cream
crème de cassis/blackcurrant liqueur
pastis|ricard/pastis
saké/sake
vin de cuisine|vin de riz|vin de shaoxing|vin de riz chinois/rice wine|shaoxing wine|cooking wine
aperol|campari/aperol|campari
#épice
poivre blanc/white pepper/b
poivre du moulin|poivre en grains|baies roses et poivre|mélange 5 baies/peppercorns|freshly ground black pepper|ground black pepper/b
poivre vert/green peppercorns
baies roses/pink peppercorns
poivre de Sichuan|poivre du Sichuan/sichuan pepper|szechuan peppercorns
poivre de Cayenne|piment de Cayenne|cayenne/cayenne|cayenne pepper
sel au céleri/celery salt
sel nitrité/curing salt
sel de Guérande/guerande salt/b
gingembre moulu/powdered ginger
ail en poudre|ail semoule|ail séché|poudre d'ail/garlic powder|granulated garlic
oignon en poudre|oignon semoule|poudre d'oignon/onion powder
oignons frits/crispy fried onions|fried onions
paprika doux|paprika fort/sweet paprika|hot paprika
cumin en poudre|cumin en grains|graines de cumin/ground cumin|cumin seeds
coriandre en poudre|graines de coriandre|coriandre moulue|coriandre en grains/ground coriander|coriander seeds
curry de Madras|curry madras/madras curry powder
colombo|poudre de colombo/colombo powder
garam masala/garam masala
tandoori|épices tandoori/tandoori masala|tandoori spice
zaatar|za'atar/zaatar|za'atar
sumac/sumac
baharat/baharat
quatre-épices|quatre épices|4 épices/four spice|quatre epices
épices à couscous|épices couscous/couscous spice mix
épices à tacos|épices mexicaines|épices fajitas/taco seasoning|fajita seasoning
épices cajun|cajun/cajun seasoning|cajun spice
épices à pain d'épices/gingerbread spice|pumpkin spice
épices barbecue/bbq rub
piment de la Jamaïque|piment de Jamaïque/allspice
piment chipotle|chipotle/chipotle|chipotle powder
flocons de piment|piment en flocons/red pepper flakes|chili flakes
clou de girofle|girofle/clove
cardamome|cardamome verte/cardamom|cardamom pods
anis étoilé|badiane/star anise/1
anis vert|graines d'anis|anis/aniseed|anise seeds
graines de fenouil/fennel seeds
graines de moutarde/mustard seeds
graines de céleri/celery seeds
fenugrec/fenugreek
carvi|graines de carvi/caraway|caraway seeds
macis/mace
safran|pistil de safran/saffron
rocou|roucou/annatto
genièvre|baies de genièvre/juniper berries
bâton de cannelle|cannelle en bâton/cinnamon stick/4
fève tonka/tonka bean/1
herbes séchées|herbes italiennes/dried herbs|italian seasoning
laurier séché/dried bay leaves
`,
  su: `
#surgelé
petits pois surgelés/frozen peas
épinards surgelés/frozen spinach
frites/fries|french fries
glace/ice cream
#surgelé
haricots verts surgelés/frozen green beans
légumes surgelés|poêlée de légumes surgelée/frozen vegetables
fruits rouges surgelés|framboises surgelées|myrtilles surgelées/frozen berries|frozen raspberries
mangue surgelée/frozen mango
maïs surgelé/frozen corn
herbes surgelées|persil surgelé/frozen herbs
oignons surgelés/frozen onions
poisson surgelé/frozen fish
crevettes surgelées/frozen shrimp
pizza|pizza surgelée/pizza|frozen pizza/400
potatoes surgelées|wedges|quartiers de pommes de terre/potato wedges
pommes noisettes/potato puffs|tater tots
pommes dauphine/pommes dauphine/10
galette de pomme de terre|rösti|hash brown/hash brown|rosti/80
nem|rouleau impérial/fried spring roll|nem/60
rouleau de printemps/fresh spring roll|summer roll/100
samoussa|samosa/samosa/40
gyoza|ravioli chinois/gyoza|dumpling|potstickers/20
glace à la vanille|glace vanille/vanilla ice cream
glace au chocolat|glace chocolat/chocolate ice cream
sorbet/sorbet|sherbet
glace à l'eau|bâtonnet glacé/popsicle|ice pop/60
`,
};

// Plats et produits tout prêts (Table Ciqual 2025, Anses, Licence Ouverte 2.0), une ligne par rayon. Reconnus seulement au
// nom exact : « gâteau » ne doit pas décider du rayon de « levure à gâteau ».
const PRETS = `
ep:eau de vie de fruits|apéritif anisé sans alcool|marsala aux œufs|sangria|kir|kir royal|alcool de riz|jus d'ananas|cocktail|nectar multifruit|jus de grenade|jus de pruneau|nectar de fraise|jus de mangue|jus de fruit de la passion|maracudja|jus de cerise des antilles|nectar d'abricot|nectar de papaye|nectar de poire|nectar|jus de légumes|nectar de pomme|nectar de fruit de la passion|maracuja|nectar de banane|nectar de goyave|nectar de mangue|nectar de pêche|nectar d'ananas|nectar d'orange|jus de canneberge|smoothie|lait 1er âge|lait 2e âge|chips de pommes de terre nature|flocons de pomme de terre|purée de pomme de terre|bière forte|panaché|bière spéciale|cidre traditionnel|cidre bouché demi-sec|cidre aromatisé aux fruits|pétillant de fruits|vin blanc mousseux|vin blanc mousseux aromatisé|vin blanc sec|vin cuisiné|alcool fort|pain de tradition française|pain bis|pain complet au seigle|pain aux graines sans gluten|pain de mie complet|pain au son|pain de mie blanc sans gluten|pain de mie blanc|pain de seigle et froment|pain panini|pain de mie brioché|muffin anglais complet|pain bagel|pain pour burger|hot dog|biscotte classique|biscotte briochée|biscotte au germe de blé|biscotte aux céréales|biscotte au blé complet|galette de riz complet soufflé|galette de céréales soufflées|galette de maïs soufflé|toast|pain grillé brioché aux raisins secs|pain grillé au froment|pain grillé au blé complet|pain grillé brioché|tartine craquante|pain grillé aux céréales|croûton nature|viennoiserie|croissant ordinaire|croissant pur beurre|croissant aux amandes|pain au lait aux pépites de chocolat|panettone|pain aux raisins|pain au chocolat|brioche fourrée aux fruits|brioche fourrée crème pâtissière|brioche nature|couronne des rois|brioche pur beurre|tortilla souple|blé de khorasan|blé dur complet|blé dur|riz blanc étuvé|maïs éclaté|orge complète|orge perlée|mil complet|sorgho complet|sarrasin complet|seigle complet|farine de blé tendre|froment t110|froment t150|froment t65|froment t55|froment avec levure incorporée|froment t45|froment t80|farine de seigle t170|farine de seigle t85|farine de seigle t130|semoule de blé dur|mélange de céréales et légumes secs|son de maïs|son de riz|graine de couscous complète|boulgour de blé|nouilles asiatiques sèches|vermicelles de riz sèches|vermicelles de soja sèches|levure de bière en paillettes|levure de boulanger fraîche|levure de boulanger déshydratée|ketchup allégé en sucres|mayonnaise allégée|herbes aromatiques fraîches|sauce tomate aux oignons|sauce vinaigrette à l'huile d'olive|sauce vinaigrette allégée en matière grasse|sauce vinaigrette|sauce armoricaine|sauce tomate à la viande|sauce au poivre vert|sauce bourguignonne|sauce madère|sauce à l'échalote à la crème|sauce chasseur|sauce au curry|sauce au beurre blanc|sauce béchamel au beurre|sauce moutarde|sauce au beurre|sauce à la crème|sauce aux champignons|sauce à la crème aux épices|sauce à la crème aux herbes|sauce au vin rouge|sauce au yaourt|sauce américaine|sauce aïoli|sauce basquaise|sauce aux poivrons|court-bouillon pour poissons|gelée au madère|sauce tomate aux champignons|sauce tomate aux olives|sauce pesto|sauce crudités|sauce au fromage pour risotto|sauce au roquefort|sauce aux champignons et à la crème|sauce nuoc mâm|sauce au poisson|sauce grand veneur|tikka masala|sauce kebab|sauce rouille|sauce tomate aux petits légumes|sauce tomate au fromage|sauce pesto rosso|ktipiti|sauce pommes frites|crème de pruneaux|sauce à l'oseille|édulcorant à l'aspartame|dessert de fruits|purée de fruits|petit pot fruit avec banane pour bébé|petit pot fruit sans banane pour bébé|purée de pommes|compote de pêche|compote d'abricot|compote de rhubarbe|chips d'abricot pays|jus de carambole|jus de citron punch|jus de corossol|jus de mandarine commune|jus de mandarine macaque|jus de prune de cythère verte géante|jus de prune de cythère verte naine|abricot au sirop|abricot au sirop léger|ananas au jus d'ananas|ananas au sirop léger|poire au sirop léger|noix d'amazonie|confiture de châtaigne|noisette grillée|cacahuète caramélisée|chènevis|fruits à coques et cacahuète|pâte d'arachide|purée de sésame|graisse de coco|beurre de karité|graisse de palmiste|graisse de poulet|graisse de dinde|matière grasse tartinable|huile de noyaux d'abricot|huile d'amande|huile de germe de blé|huile de coton|huile de pavot|huile de son de riz|huile de soja|huile de foie de morue|huile de sardine|huile de saumon|huile de hareng|huile de cameline|huile de chanvre|huile d'argan|boisson gazeuse aromatisée|boisson à l'eau minérale|boisson au thé|sirop à diluer|boisson gazeuse aux fruits|boisson plate aux fruits|boisson rafraîchissante sans alcool|diabolo|boisson concentrée à diluer|café décaféiné|café expresso|poudre cacaotée|chocolat chaud|boisson végétale|boisson au soja|chicorée et café|café au lait|chicorée|cappuccino|cappuccino au chocolat|boisson à l'aloe vera|kéfir d'eau et de fruits|boisson énergisante|boisson gazeuse à la pomme|boisson à la sève de bouleau|boisson pour le sport|eau de source gazeuse|boisson à l'avoine|boisson à la châtaigne|boisson à la noix de coco|lait de croissance infantile|boisson lactée aromatisée à la vanille|boisson lactée aromatisée au café|boisson lactée aromatisée au chocolat|boisson lactée aromatisée|boisson lactée aromatisée à la fraise|baba au rhum|petit pot légumes|plat légumes|soupe pour bébé légumes et pomme de terre|soupe pour bébé légumes|chips de chair de giraumon|farine de pulpe de patate douce|farine de soja complète|criste marine|kombu royal|maërl|lithothamne|kombu japonais|kombu breton|haricot de mer|gracilaire|ogonori|fucus vésiculeux|ao-nori|lichen de mer|pioca|goémon rouge|chlorelle|ascophylle noueux|goémon noir|wakamé atlantique|gâteau|cheesecake|gâteau paris-brest|forêt noire|gâteau mousse de fruits sur génoise|fraisier|framboisier|canelé|kouign amann|macaron moelleux fourré à la confiture|macaron sec|bûche de noël pâtissière|brownie au chocolat et aux fruits à coques|brownie au chocolat|rocher coco|biscuit de savoie|quatre-quarts|barre pâtissière|gâteau moelleux au citron|gâteau breton fourré à la crème de pruneaux|far breton aux pruneaux|pain d'épices fourré aux fruits|nonnette|baklava|baklawa|corne de gazelle|pâte à pizza fine|chou à la crème|chou à la crème chantilly|chou à la crème pâtissière|chouquette|éclair|tarte aux fruits et crème pâtissière|chausson aux pommes|tarte normande aux pommes|tarte au citron|tarte|tartelette aux pommes|tarte aux fraises|crumble aux pommes|tarte aux abricots|tarte aux fruits rouges|tarte tatin aux pommes|tarte au chocolat|tartelette aux fruits|flan pâtissier aux œufs|charlotte aux fruits|gâteau moka|gâteau au café|gâteau au chocolat|cake au yaourt|galette des rois feuilletée|gâteau basque à la crème pâtissière|gâteau basque aux cerises|crêpe fourrée au sucre|crêpe fourrée à la confiture|crêpe fourrée au chocolat|crêpe fourrée fraise|gaufre fine fourrée au miel|gaufre bruxelloise|gaufre moelleuse|gaufre croustillante|beignet|donut rond moelleux|donut fourré aux fruits|donut fourré|pâtisserie|cake aux fruits|gâteau marbré au chocolat|gâteau moelleux nature|gâteau moelleux aux fruits|gâteau moelleux aux fruits à coque|gâteau moelleux fourré au chocolat|mini-cake fourré|gâteau moelleux aux pépites de chocolat|muffin|florentin|sablé pâtissier|biscuit au chocolat fourré|gaufrette fourrée|crêpe dentelle nature|madeleine au chocolat|madeleine ordinaire|galette à l'avoine|cookie aux cranberries et au chocolat blanc|tarte aux poires amandine|mille-feuille|gâteau moelleux sans gluten|cookie au chocolat et aux fruits à coque|cornet classique|cookie aux pépites de chocolat et à la noix de coco|biscuit pour bébé|gnocchi à la pomme de terre|sauce tomate cuisinée pour pizza|soupe aux lentilles|soupe à la volaille et aux légumes|soupe aux légumes variés|soupe aux poireaux et pommes de terre|soupe à la volaille et aux vermicelles|soupe à l'oignon|soupe aux champignons|soupe à la carotte|soupe à la tomate|soupe chorba frik|soupe minestrone|soupe au pistou|soupe asiatique|soupe marocaine|soupe aux asperges|soupe à la tomate et aux vermicelles|soupe aux céréales et aux légumes|soupe au potiron|soupe au cresson|soupe aux légumes avec fromage|soupe aux légumes verts|soupe aux pois cassés|gazpacho|soupe miso|soupe aux légumes et aux vermicelles|soupe au bœuf et aux vermicelles|gnocchi à la semoule|boisson au soja et jus de fruits concentrés|gelée|confiture d'autres agrumes|mélange d'agrumes|confiture d'orange|confiture de mûre|gelée de mûre|confiture de rhubarbe|confiture de pêche|gelée de framboise|barre à la noix de coco|chewing-gum|chocolat au lait aux céréales croustillantes|confiserie chocolatée au lait|pâte de fruits|chocolat au lait aux fruits secs|chocolat blanc aux fruits secs|pâte à tartiner chocolat et noisette|dragée amande|nappage caramel|confiture de prune|bonbon dur et sucette|édulcorant à la saccharine|rocher chocolat fourré praliné|mélasse de canne|chocolat noir aux fruits|chocolat noir aux fruits secs|barre chocolatée aux fruits secs|chocolat noir fourré praliné|bonbon tendre|chocolat au lait fourré au praliné|bonbon dur|barre chocolat au lait avec nougat|barre céréalière équilibre aux fruits|barre céréalière équilibre au chocolat|barre céréalière diététique hypocalorique|barre céréalière au chocolat|gelée royale|pollen|barre céréalière aux fruits|barre céréalière aux amandes|barre céréalière au chocolat et aux fruits|pastille rafraîchissante|nougat tendre|grains de blé soufflés au miel|pétales de maïs nature|riz soufflé nature|riz soufflé chocolaté|pétales de céréales au chocolat|pétales de céréales aux fruits|pétales de céréales aux fruits à coque|pétales de céréales|mélange de flocons de céréales|pétales de maïs glacés au sucre|muesli croustillant aux fruits|muesli croustillant au chocolat|boules de maïs soufflées au miel|blé khorasan complet soufflé|base de pizza|cracker apéritif|biscuit apéritif|crème glacée|lécithine de soja|poudre cacaotée pour bébé|gari|eau abatilles|eau aix-les-bains|eau aizac|eau amanda|eau arcens|eau ardesy|eau celtic|eau chambon|eau chantemerle|eau chateauneuf|eau chateldon|eau clos de l'abbaye|eau contrex|eau dax|eau didier|eau evian|eau hépar|eau hydroxydase|eau vernière|eau luchon|eau mont-roucous|eau orée du bois|eau orezza|eau parot|eau plancoet|eau propiac|eau puits st-georges|eau quézac|eau reine des basaltes|eau rozana|eau sail-les-bains|eau salvetat|eau st-amand|eau st-antonin|eau st-diéry|eau ste-marguerite|eau st-yorre|eau thonon|eau vals-vivaraise|eau ventadour|eau vernet|eau vichy célestins|eau vittel|eau volvic|eau volvic active|eau wattwiller|eau perrier|eau badoit|eau avra|eau beckerich|eau chaudfontaine|eau christinen brunnen|eau courmayeur|eau levissima|eau luso|eau néro|eau penacova|eau san bernardo|eau san pellegrino|eau spa-reine|eau valvert|eau appollinaris|eau biovive|eau la cairolle|eau cilaos|eau la française|eau montcalm|eau montclar|eau nessel|eau ogeu|eau prince noir|eau st-alban|eau st-géron|eau st-michel-de-mourcairol|eau treignac|eau vals|eau vauban|eau mont-blanc|eau eden|eau velleminfroy|amidon de riz
po:fines tranches végétales|bœuf braisé|viande blanche|viande rouge|rillettes traditionnelles de porc|rillettes pur porc|rillettes supérieures de porc|rillettes de tours|rillettes du mans|rillettes pur oie|rillettes de crabe|confit de foie de porc|confit de foie de volaille|pâté au poivre vert|pâté au jambon|pâté breton|terrine de canard|pâté de lapin|terrine de lapin|pâté de gibier|terrine aux champignons|terrine de poisson|terrine de fruits de mer|pâté de foie de porc|mousse de foie de porc supérieure|crème de foie|mousse de foie de porc|mousse de canard|pâté de foie de volaille|pâté de foie d'oie|galantine|roulade de porc pistachée|œuf au jambon en gelée|jambon en croûte|jambon persillé en gelée|museau de bœuf|andouillette de troyes|boudin blanc truffé|quenelle de veau en sauce|quenelle de volaille|quenelle de volaille en sauce|quenelle de poisson en sauce|quenelle de poisson|buccin|beignet de crevette|moule de méditerranée|crevette bouquet|huître creuse|huître plate|escargot en sauce au beurre persillé|pecten d'amérique|peigne du canada|peigne du pérou|crevette blanche|crevette tropicale|moules à la sauce catalane|escabèche|crevette sauvage|gibier à poil|saucisse végétale au tofu|quenelle au tofu|saucisse végétale au blé|accra de poisson|carpaccio de saumon avec marinade|bar rayé|bar d'amérique|flétan de l'atlantique|hareng mariné|pilchard|œufs de cabillaud|rascasse de profondeur|thon listao|bonite à ventre rayé|loup de l'atlantique|thon blanc|cardine franche|rouget-barbet de roche|truite de mer|daurade grise|bonite à dos rayé|maquereau espagnol|maquereau blanc|capelan|dorade rose|daurade rose|pageot rose|saupe|chinchard|morue du pacifique|tacaud|sabre|flétan du groënland|flétan noir|carangue|coulirou|lompe|brème|loup tacheté|corégone lavaret|thon à l'huile de tournesol|lingue bleue|sole tropicale|sole-langue|baudroie rousse|sébaste du nord|grand sébaste|hoki|hoki de nouvelle-zélande|grondin perlon|griset|saumon argenté du pacifique|merlu blanc du cap|chinchard maigre|chinchard gras|hareng maigre|hareng gras|joëls|empereur|thon à la tomate|œufs de saumon du pacifique|perche européenne|truite fario|truite arc en ciel|esturgeon d’europe occidentale|lotte de rivière|oreille de porc demi-sel|pied de porc demi-sel|poitrine de porc demi-sel|jambon de porc à cuire|filet de bacon|jambon cru fumé|jambon sec de parme|jambon sec serrano|poitrine roulée sèche|jambon à l'os braisé|haché de volaille|jambon de poulet|blanc de poulet en tranche|blanc de dinde en tranche|saucisse fumée à cuire|saucisse alsacienne fumée|gendarme|saucisse de volaille façon charcutière|saucisse de foie|saucisson sec pur porc|saucisson sec de lyon pur porc|pavé au poivre|saucisson sec allégé en matière grasse|chorizo supérieur|salami pur porc|cervelas obernois|cervelas à l'ail|saucisse de jambon pur porc|saucisse de bière|saucisse de langue à la pistache|mortadelle pistachée pur porc|charcuterie|poulet blanc|gibier à plumes
su:croquette panée de poulet|pomme de terre noisette|pomme de terre vapeur|pomme de terre poêlée|pomme de terre dauphine|potatoes|quartiers de pommes de terre épicés|frites de pommes de terre|pomme de terre duchesse|croquette de pomme de terre|poêlée de pommes de terre à la sarladaise|fromage de chèvre pané à dorer|profiterole avec glace vanille et sauce chocolat|escalope panée|croquette panée de blé|croquette panée de soja et blé|pizza au fromage|pizza margherita|quiche lorraine|galette béchamel et jambon|galette béchamel|galette béchamel et champignon|tarte aux légumes|pizza jambon fromage|tarte au fromage|tarte à la provençale|pizza à la viande|burritos au bœuf|fajita au poulet|pizza au chorizo|pizza aux fruits de mer|pizza au saumon|pizza au chèvre et lardons|pizza aux légumes|pizza 4 saisons|pizza champignons fromage|pizza aux fromages|croquette panée de volaille|pissaladière|tarte à l'oignon|fromage pané au jambon|pizza jambon fromage champignons|pizza royale|galette béchamel et fromage|flammenkueche|tarte flambée aux lardons|tourte aux poireaux|tarte au saumon|tourte au riesling|tarte à la tomate|galette complète|tarte aux noix de saint-jacques|pastilla au poulet|pizza aux lardons|galette aux noix de saint-jacques|quiche salée|tarte au maroilles|flamiche au maroilles|galette au poisson et fruits de mer|galette chèvre|pizza au chèvre|croquette panée de poisson|ficelle picarde|tarte épinard chèvre|tielle sétoise|pizza au thon|pizza kebab|pizza au poulet|pizza au speck|barre glacée chocolatée|pêche melba|vacherin|dessert glacé feuilleté|glace au yaourt|omelette norvégienne|poire belle hélène|nougat glacé|citron givré|orange givrée|chocolat liégeois|bûche glacée|coupe glacée parfum pêche melba|poire belle-hélène
autre:aligot|fougasse|cake salé|mousse de légumes|flan de légumes aux œufs|salade de museau de porc|salade de cervelas|tripes à la mode de caen|tripes à la tomate|nouilles asiatiques cuisinées|moules marinières|moules farcies|haricots blancs à la sauce tomate|piperade basquaise|poêlée de légumes assaisonnés sans champignon|poêlée de légumes assaisonnés à l'asiatiques|wok de légumes|poêlée de légumes assaisonnés grillée|poêlée de légumes assaisonnés aux champignons|pavé au soja|poisson blanc en sauce|cassoulet|choucroute garnie|hachis parmentier à la viande|petit salé|saucisse aux lentilles|pot-au-feu|ratatouille cuisinée|ravioli au bœuf|soufflé au fromage|épinard à la crème|couscous au mouton|paëlla|sauté d'agneau au curry|cassolette de poisson et fruits de mer|couscous à la viande|gratin d'aubergine|gratin dauphinois|poêlée de pommes de terre préfrites|canard en sauce|lapin à la moutarde|bœuf aux carottes|potée auvergnate|endive au jambon|saumon sauce à l'oseille|canellonis à la viande|pâtes à la bolognaise|poisson blanc à la bordelaise|riz cantonais|cordon bleu de volaille|cassoulet au porc|cassoulet au canard|gratin de chou-fleur|tomate farcie|chou farci|couscous au poisson|samossa|brick garni|ravioli chinois à la vapeur à la crevette|chili con carne|coq au vin|gratin de pâtes au jambon|moussaka|navarin d'agneau aux légumes|paupiette de volaille|couscous royal|poisson blanc à la provençale|cannellonis aux légumes|pâtes à la carbonara|tartiflette|couscous au poulet|cannellonis au poisson|poisson blanc à la florentine|poisson blanc à la marinière|poisson blanc à la sauce moutarde|poisson blanc à la parisienne|poisson blanc à l'estragon|poisson blanc sauce oseille|pâtes fraîches farcies|couscous de légumes|feuilleté|gratin de poisson et purée|brandade aux pommes de terre|parmentier de poisson|tajine de mouton|gratin de légumes|boulettes au bœuf|osso buco de veau à la milanaise|viande en sauce|poulet au curry et au lait de coco|meloukhia|nouilles aux crevettes|boulettes au porc et au bœuf|risotto|poulet basquaise|ravioli aux légumes|boulettes au bœuf et à l'agneau|parmentier de canard|riste d'aubergines|pâtes en sauce aux fromages|galette de légumes|palette à la diable|langue de bœuf sauce madère|tajine de poulet|chop suey|porc au caramel|saumon farci|feuille de vigne farcie au riz|dolmas|cannellonis aux légumes et au fromage de chèvre|choucroute cuisinée aux lardons|émincé végétal au soja et blé|émincé au soja et blé|ravioli au tofu|galette de céréales au fromage|galette de céréales aux légumes|nouilles asiatiques instantanées|friand jambon fromage|friand au fromage|friand aux escargots|croque-monsieur|friand à la viande|hot-dog|bouchée à la reine|hamburger|cheeseburger|double cheeseburger|burger au poisson|croissant au jambon fromage|sandwich grec|kebab|sandwich baguette|sandwich panini|gougère|sushi|maki aux produits de la mer|burger au poulet|brochette de volaille|brochette mixte de viande|légumes farcis|pan bagnat|canapés salés|tomate à la provençale|brochette de poisson|brochette de crevettes|brochette d'agneau|croque-madame|beignet de viande|beignet de légumes|brick à l'œuf|brick au bœuf|brick à la pomme de terre|yakitori|brochette de porc|falafel|sandwich pain de mie complet|friand salé|pâté impérial|pavé aux lentilles|pavé au blé|pavé au blé et soja|pavé au soja et fromage|pavé au soja et légumes|salade de céleri rémoulade|salade de thon et légumes|salade composée avec viande|champignons à la grecque|salade de pommes de terre|taboulé|salade de semoule aux légumes|salade de pomme de terre à la piémontaise|salade de museau de bœuf|salade de riz|salade de pâtes au fromage et légumes|salade de pâtes aux légumes et poisson|macédoine de légumes en salade|salade césar au poulet|cannellonis au fromage et aux épinards|salade de céleri et carotte rémoulade|wrap végétarien fromage crudités|wrap poulet crudités|wrap jambon crudités|sandwich pain viennois|sandwich pain polaire|salade de pomme de terre au thon|salade de pomme de terre à la saucisse|salade de carottes râpées|salade de betterave|salade de chou et carotte|coleslaw|salade de lentilles et saucisse fumée|salade grecque|salade de riz au thon et légumes|salade de semoule au poulet|salade de pâtes au surimi|salade alaska au surimi|salade de pâtes au poulet|salade de pâtes aux poulet|salade de chou rouge|salade de pâtes au poulet et crudités
cr:camembert au lait pasteurisé|pont l'évêque|vacherin du haut-doubs|fromage pour tartiflette|brucciu corse|emmental de savoie|emmenthal de savoie|gruyère igp france|crème de camembert|fromage bleu au lait de vache|fromage bleu d'auvergne|fromage bleu des causses|fromage bleu du haut-jura|bleu de septmoncel|mimolette jeune|mimolette demi-vieille|mimolette vieille|mimolette extra-vieille|tome de vache|mélange de fromages râpés|raclette de savoie|fromage de chèvre demi-sec|fromage de chèvre bûche|fromage de chèvre sec|fromage de chèvre à tartiner|pouligny saint-pierre|chevrot|huile de beurre|beurre concentré|lait de jument|lait de bufflesse|lait fermenté à boire|yaourt à la grecque nature|yaourt à la grecque sur lit de fruits|mozzarella au lait de vache|mozzarella au lait de bufflonne|faisselle au coulis de fruits|fromage blanc et crème fouettée|mousse de fromage blanc sur lit de fruits|flan aux œufs|œufs au lait|panna cotta|dessert au soja|tiramisu au café|tiramisu aux fruits|mousse à la crème de marrons|yaourt à la grecque aromatisé|dessert végétal sans soja|œuf de dinde|omelette nature|œuf brouillé|omelette au fromage|omelette aux lardons|omelette aux champignons|omelette à la ciboulette|tortilla espagnole aux oignons|omelette|profiteroles|gâteau de semoule aux raisins et caramel|gâteau de riz au caramel|milkshake|crème dessert au chocolat|mousse au chocolat|crème caramel|mousse au chocolat traditionnelle|crème aux œufs|riz au lait vanille|crème brûlée|crème dessert à la vanille|île flottante|clafoutis aux fruits|semoule au lait|liégeois aux fruits|fondant au chocolat noir et crème anglaise|mousse liégeoise|pain perdu|crème dessert au café|crème dessert au caramel|mousse au chocolat végétale|mousse aux fruits|riz au lait|lait de poule|crème pâtissière instantanée
fl:melon cantaloup|prune mirabelle|prune reine-claude|mûre noire|rambutan|salade de fruits|mangue josé|papaye colombo|abricot pays|caïmite|chadèque|mandarine commune|mango bassignac|mangue moussache|mangue julie|pomme cajou|pomme d'eau|pomme malaca|pomme liane|datte du désert|kaki de brousse|longan|nèfle du japon|prune violette|pamplemousse chinois|raisin noir muscat|melon honeydew|fruit séché|graine germée de luzerne|graine germée de radis|cresson de fontaine|graine germée de haricot mungo|radis rouge|champignon de couche|courge hokkaïdo|fondue de poireau|courge melonnette|tétragone cornue|chicorée verte|chou chinois pé-tsaï|bambou|tomate côtelée|salsifis noir|cresson alénois|légumes pour ratatouille|jardinière de légumes|tomate ronde|brocoli à pomme|salade sucrine|brèdes chou de chine|oignon frais|chou chinois pak choï|tomate marmande|haricot flageolet|fève à écosser|graine germée de lentille|pois d'angole vert|pois savon|pois du cap|pois souche|banane jaune|chou dur|chou caraïbe|macabo|chouchou à peau blanche|chouchou à peau verte|igname cousse-couche|igname jaune|igname saint martin|kamanioc|massissi|ti nain
`;

const INDEX = new Map<string, InfoAliment>();
const ANGLAIS = new Map<string, string>(); // nom anglais (norm) → bon nom français
const FRANCAIS = new Set<string>(); // noms français (norm) : jamais « traduits »
const NOMS: string[] = []; // noms français avec leurs accents
let ordre = 0;
for (const [rayon, lignes] of Object.entries(DICO) as [Rayon, string][]) {
  let famille = '';
  for (const ligne of lignes.trim().split('\n')) {
    if (ligne.startsWith('#')) { famille = ligne.slice(1); continue; }
    const [noms, en = '', ...reste] = ligne.split('/');
    const tous = noms.split('|');
    NOMS.push(...tous);
    const poids = Number(reste.find((x) => /^\d+$/.test(x))) || 0;
    const s = reste.find((x) => x.startsWith('s:'))?.slice(2).split('-').map(Number);
    const info: InfoAliment = { nom: tous[0], rayon, compte: poids > 0, poids, basique: reste.includes('b'), ordre: ordre++, famille, saison: s ? [s[0], s[1]] : null };
    for (const n of tous) {
      FRANCAIS.add(norm(n));
      if (!INDEX.has(norm(n))) INDEX.set(norm(n), info);
    }
    for (const n of en.split('|').filter(Boolean)) {
      if (!ANGLAIS.has(norm(n))) ANGLAIS.set(norm(n), tous[0]);
      if (!INDEX.has(norm(n))) INDEX.set(norm(n), info);
    }
  }
}

// Toutes les suites de mots d'un texte, jusqu'à la longueur du plus long nom connu : bien plus rapide que d'essayer chaque nom.
const MOTS_MAX = Math.max(...[...INDEX.keys()].map((k) => k.split(' ').length));
function* suites(t: string) {
  const m = t.split(' ');
  for (let i = 0; i < m.length; i++) for (let j = i + 1; j <= Math.min(m.length, i + MOTS_MAX); j++) yield m.slice(i, j).join(' ');
}
// Mots qui veulent dire autre chose à l'intérieur d'un nom (« cuillère à café », « œuf à la coque ») : reconnus seuls seulement.
const SEULS = new Set(['café', 'thé', 'coque', 'coques', 'plie'].map(norm));
// Cherche l'aliment exact, puis le plus long nom connu contenu dans le texte (« 2 blancs de poulet fermier » → poulet).
export function infoAliment(nom: string): InfoAliment | undefined {
  const n = norm(nom.replace(/\//g, ' ')); // « Sel/poivre »
  const exact = INDEX.get(n) ?? TOUT_PRETS.get(n);
  if (exact) return exact;
  let best: InfoAliment | undefined;
  let long = 0;
  for (const key of suites(n)) {
    const info = SEULS.has(key) ? undefined : INDEX.get(key);
    if (info && (key.length > long || (key.length === long && info.ordre < best!.ordre))) [best, long] = [info, key.length];
  }
  return best;
}

const TOUT_PRETS = new Map<string, InfoAliment>();
for (const ligne of PRETS.trim().split('\n')) {
  const [rayon, noms] = ligne.split(':') as [Rayon, string];
  for (const nom of noms.split('|')) {
    const proche = infoAliment(nom); // « brochette de porc » reste de la viande
    TOUT_PRETS.set(norm(nom), { nom, rayon: rayon === 'autre' ? proche?.rayon ?? rayon : rayon, compte: true, poids: 0, basique: false, ordre: ordre++, famille: proche?.famille ?? '', saison: null, pret: true });
  }
}
// Leurs mots, pour ne pas les souligner en orange.
export const motsPlats = PRETS.match(/\p{L}+/gu)!;

export function rayonDe(nom: string): Rayon {
  return infoAliment(nom)?.rayon ?? 'autre';
}

// Nom tout entier connu (« oignons jaunes », « Patate ») → le bon nom (« oignon », « pomme de terre ») ; sinon rien.
export function nomExact(nom: string): string | undefined {
  return (INDEX.get(norm(nom)) ?? TOUT_PRETS.get(norm(nom)))?.nom;
}

// De saison ce mois-ci (1 = janvier) ? Les aliments de toute l'année (oignon, carotte…) n'ont pas de saison.
export function deSaison(nom: string, mois: number): boolean {
  const s = infoAliment(nom)?.saison;
  if (!s) return false;
  const [a, b] = s;
  return a <= b ? mois >= a && mois <= b : mois >= a || mois <= b;
}

// Aliments cités dans un texte (les étapes), le nom le plus long d'abord : « huile d'olive » plutôt que « olive ».
// Mots trop ambigus dans une phrase de cuisine écartés : « la pâte », « au lieu de », « une noix de beurre ».
const AMBIGUS = new Set(['pâte', 'pâtes', 'lieu', 'bar', 'loup', 'noix', 'glace', 'côte', 'crème', 'fromage', 'sauce', 'eau', 'moule', 'noisette', // « le moule », « beurre noisette »
  // Ce qu'on prépare soi-même dans la recette, ou un geste (« plie la pâte », « dans une terrine »).
  'viande', 'volaille', 'café', 'thé', 'coque', 'plie', 'sole', 'raie', 'perche', 'rouille', 'palette', 'terrine', 'hampe', 'bavette', 'onglet', 'brick', 'sirop', 'caramel', 'praliné',
  'béchamel', 'vinaigrette', 'salsa', 'compote', 'crudités', 'boulettes de viande', 'carpaccio', 'pizza', 'pâte à crêpes', 'pâte à pain', 'crêpe', 'gaufre', 'pancake', 'blini',
  'cookie', 'sablé', 'madeleine', 'macaron', 'meringue', 'génoise', 'brioche', 'petit pain', 'sorbet', 'crème anglaise', 'chantilly', 'crème chantilly', 'infusion', 'céréales',
  'croûtons', 'nem', 'samoussa', 'gyoza', 'tacos', 'houmous', 'guacamole', 'tzatziki', 'chutney', 'fumet de poisson', 'fines herbes', 'golden', 'gala', 'frisée', 'couteau de mer', 'légumes secs'].map(norm));
const CLES_FR = new Map([...FRANCAIS].filter((k) => !AMBIGUS.has(k)).sort((a, b) => b.length - a.length).map((k, i) => [k, i]));
export function alimentsDans(texte: string): InfoAliment[] {
  let t = ` ${norm(texte)} `;
  const vus = new Map<string, InfoAliment>();
  const cites = [...new Set(suites(norm(texte)))].filter((k) => CLES_FR.has(k)).sort((a, b) => CLES_FR.get(a)! - CLES_FR.get(b)!);
  for (const k of cites) {
    if (!t.includes(` ${k} `)) continue;
    const info = INDEX.get(k)!;
    vus.set(info.nom, info);
    t = t.split(` ${k} `).join('  '); // retiré : « olive » ne compte plus une 2e fois dans « huile d'olive »
  }
  return [...vus.values()];
}

// Mots anglais qui entourent l'aliment sans le changer (« 2 large ripe avocados »).
const REMPLISSAGE = /\b(fresh|freshly|chopped|finely|roughly|minced|diced|sliced|grated|shredded|crushed|ground|large|small|medium|ripe|whole|handful|of|a|some|optional|to taste|for serving|for garnish|peeled|cooked|raw|dried|frozen|canned|boneless|skinless|extra)\b/gi;
// « maple syrup » → « sirop d'érable », « fresh lime juice » → « jus de citron vert ». Rien si ce n'est pas de l'anglais connu.
export function traduire(nom: string): string | undefined {
  const sans = nom.replace(/\(.*?\)/g, '').replace(REMPLISSAGE, ' ').replace(/\s+/g, ' ').trim();
  if (!sans || FRANCAIS.has(norm(sans))) return undefined;
  const direct = ANGLAIS.get(norm(sans));
  if (direct) return norm(direct) === norm(sans) ? undefined : direct; // « mozzarella » : même mot, rien à traduire
  const jus = sans.match(/^(.+?)\s+juice$/i);
  const fruit = jus && ANGLAIS.get(norm(jus[1]));
  if (fruit) return `jus de ${fruit}`;
  const zeste = sans.match(/^(.+?)\s+(zest|peel)$/i);
  const agrume = zeste && ANGLAIS.get(norm(zeste[1]));
  return agrume ? `zeste de ${agrume}` : undefined;
}

// Accents : chaque mot français du dictionnaire, plus le vocabulaire de cuisine, donne sa bonne orthographe.
// Un mot sans accent qui peut s'écrire de deux façons (pate : pâte ou pâté) n'est pas corrigé.
const VOCABULAIRE = `haché hachée hachés hachées émincé émincée émincés émincées râpé râpée râpés râpées pelé pelée pelées
coupé coupée coupés coupées égoutté égouttée égouttés égouttées fondu fondue fondus fondues ramolli ramollie mixé mixée
cuit cuite cuits cuites séché séchée séchés séchées fumé fumée fumés fumées salé salée salés salées sucré sucrée sucrés sucrées
écrémé écrémée concassé concassée concassées pressé pressée frais fraîche fraîches entier entière entières mûr mûre mûres
gratiné gratinée poêlé poêlée rôti rôtie caramélisé caramélisée caramélisés caramélisées glacé glacée dénoyauté dénoyautées
épépiné épépinées zeste zestes émietté émiettée décortiqué décortiquées pâte pâtes légume légumes épice épices purée
crème crèmes côte côtes côtelette côtelettes filet filets tranche tranches gousse gousses pincée pincées cuillère cuillères
café thé bière cidre rhum kirsch fécule levure râpé pâtissier pâtissière végétal végétale végétaux éclats noisettes
émulsion vinaigrette béchamel pâton génoise crêpe crêpes gaufre gaufres brioche brioché feuilleté feuilletée brisée sablée
noix crème entière demi-écrémé sec sèche sèches tiède tièdes vanille fraîchement épaisse liquide prêt prête étoilé rôties grillé grillée grillés grillées`;
const ACCENTS = new Map<string, string | null>();
const sansAccent = (w: string) => w.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
// Tous les mots connus (anglais compris), et les seuls mots français : ceux qu'on propose pour une faute (fautes.ts).
export const motsFrancais = `${NOMS.join(' ')} ${VOCABULAIRE}`.match(/\p{L}+/gu)!;
export const mots = [...Object.values(DICO).join(' ').split(/[^\p{L}œ'-]+/u), ...VOCABULAIRE.split(/\s+/)];
// Vrais mots sans accent : « mais » n'est pas maïs, « the » (anglais) thé, « tout le monde » mondé, « poche à douille » poché.
export const SANS_ACCENT = ['mais', 'the', ...['monde', 'poche', 'souffle', 'saute', 'perle', 'sable', 'grue', 'pane', 'frise', 'casse', 'marine', 'ambre', 'glace', 'fera', 'praline', 'fermente'].flatMap((w) => [w, w + 's'])];
for (const w of SANS_ACCENT) ACCENTS.set(w, null);
const sansRien = new Set<string>(); // mots qui s'écrivent déjà sans accent (« vanille » : pas « vanillé »)
for (const w of mots) {
  const m = w.toLowerCase();
  if (m.length < 3) continue; // « a », « ou » : « m'a » ne devient pas « m'à »
  if (m === 'pâté') continue; // « pates » sans accent : presque toujours des pâtes
  for (const f of [m, m + 's']) {
    const cle = sansAccent(f);
    if (cle === f) sansRien.add(f);
    else if (ACCENTS.has(cle) && ACCENTS.get(cle) !== f) ACCENTS.set(cle, null);
    else ACCENTS.set(cle, f);
  }
}
// Un mot seulement anglais (« crepe ») ne bloque pas le mot français (« crêpe »).
const enFrancais = new Set(motsFrancais.flatMap((w) => [w.toLowerCase(), w.toLowerCase() + 's']));
for (const w of sansRien) if (ACCENTS.has(w) && enFrancais.has(w)) ACCENTS.set(w, null);
// Le mot sans accents, s'il n'a qu'une bonne orthographe connue (« echalote » → « échalote »).
export function accentue(mot: string): string | undefined {
  return ACCENTS.get(sansAccent(mot)) ?? undefined;
}

// Pour les courses : le bon nom d'un synonyme connu, sinon le nom tel quel avec une minuscule en tête
// (« Le jus… » → « le jus… »), sauf un nom propre (Boursin, Saint-Agur) qu'on ne connaît pas.
export function nomPropre(nom: string): string {
  const exact = nomExact(nom);
  if (exact && norm(exact) !== norm(nom)) return exact; // vrai synonyme (« patates » → « pomme de terre ») ; sinon on garde « crevettes »
  const premier = nom.split(/[\s'’]/)[0];
  const commun = /^(le|la|les|l|du|de|des|un|une)$/i.test(premier) || INDEX.has(norm(premier)) || ACCENTS.has(sansAccent(premier));
  return commun && premier.slice(1) === premier.slice(1).toLowerCase() ? nom[0].toLowerCase() + nom.slice(1) : nom;
}
