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
export type InfoAliment = { nom: string; rayon: Rayon; compte: boolean; poids: number; basique: boolean; ordre: number; famille: string; saison: [number, number] | null };

// Dictionnaire, dans l'ordre des allées. Une ligne : « bon nom|synonymes / noms anglais / poids d'une pièce en g ».
// Le poids manque = ne se compte pas. « b » : basique. « s:10-3 » : de saison d'octobre à mars (calendrier France).
// « #légume » : famille des lignes qui suivent (pour la recherche : « poisson » trouve le cabillaud).
// shortcut: ~400 aliments courants écrits à la main ; en ajouter quand un aliment fréquent tombe dans « Autre ».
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
eau|eau chaude|eau froide/water|hot water/b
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
`,
  su: `
#surgelé
petits pois surgelés/frozen peas
épinards surgelés/frozen spinach
frites/fries|french fries
glace/ice cream
`,
};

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

// Cherche l'aliment exact, puis le plus long nom connu contenu dans le texte (« 2 blancs de poulet fermier » → poulet).
export function infoAliment(nom: string): InfoAliment | undefined {
  const n = norm(nom.replace(/\//g, ' ')); // « Sel/poivre »
  const exact = INDEX.get(n);
  if (exact) return exact;
  let best: string | undefined;
  for (const key of INDEX.keys()) {
    if ((' ' + n + ' ').includes(' ' + key + ' ') && (!best || key.length > best.length)) best = key;
  }
  return best ? INDEX.get(best) : undefined;
}

export function rayonDe(nom: string): Rayon {
  return infoAliment(nom)?.rayon ?? 'autre';
}

// Nom tout entier connu (« oignons jaunes », « Patate ») → le bon nom (« oignon », « pomme de terre ») ; sinon rien.
export function nomExact(nom: string): string | undefined {
  return INDEX.get(norm(nom))?.nom;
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
const AMBIGUS = new Set(['pâte', 'pâtes', 'lieu', 'bar', 'loup', 'noix', 'glace', 'côte', 'crème', 'fromage', 'sauce', 'eau', 'moule', 'noisette'].map(norm)); // « le moule », « beurre noisette »
const CLES_FR = [...FRANCAIS].filter((k) => !AMBIGUS.has(k)).sort((a, b) => b.length - a.length);
export function alimentsDans(texte: string): InfoAliment[] {
  let t = ` ${norm(texte)} `;
  const vus = new Map<string, InfoAliment>();
  for (const k of CLES_FR) {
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
for (const w of ['mais', 'the']) ACCENTS.set(w, null); // « mais », « the » (anglais) : ne pas en faire maïs, thé
const sansRien = new Set<string>(); // mots qui s'écrivent déjà sans accent (« vanille » : pas « vanillé »)
for (const w of mots) {
  const m = w.toLowerCase();
  if (m.length < 3) continue; // « a », « ou » : « m'a » ne devient pas « m'à »
  for (const f of [m, m + 's']) {
    const cle = sansAccent(f);
    if (cle === f) sansRien.add(f);
    else if (ACCENTS.has(cle) && ACCENTS.get(cle) !== f) ACCENTS.set(cle, null);
    else ACCENTS.set(cle, f);
  }
}
for (const w of sansRien) if (ACCENTS.has(w)) ACCENTS.set(w, null);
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
