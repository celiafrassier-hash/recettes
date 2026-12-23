import { mots, motsFrancais, motsPlats, SANS_ACCENT } from './aliments.ts';

// Fautes de frappe dans les ingrédients et les étapes (« tomtae » → « tomate »). Un mot inconnu qui ne ressemble à rien
// (Boursin, Skyr) n'est pas une faute : sans correction à proposer, on ne souligne pas.
export type Faute = { debut: number; mot: string; bon: string };

// Mots justes que le dictionnaire d'aliments n'a pas : unités et mots de tous les jours.
// shortcut: liste à la main ; y ajouter un mot juste qui se fait souligner à tort.
const COURANTS = `compotée compotées autrice validez émoji juice blend mais marche marches cote cotes gramme litre soupe café cuillère cuillères paquet sachet boîte boite gousse tranche botte verre brin poignée noisette
bouquet brique morceau morceaux feuille tablespoon teaspoon pound pinch clove slice bunch avec sans pour dans plus moins environ selon goût
grand grande petit petite gros grosse grosses belle beau beaux bonne quelques bien votre choix option facultatif cuisson servir reste demi demie
jeune blanc blanche noir noire rouge vert verte jaune brun brune doux douce type nature maison moulu moulue poudre dés rondelle lamelle cube
chaud chaude froid froide personne sauce viande poisson comme compte coûte coûté ferme perle langue bouillir plastique chinoise
boule cuire couper fondre saladier faites puits poche griller cuise carré place verse sableuse après trancher égoutter poivrer épaissir
caraméliser mixer démouler baie goutte boisson crémeuse pousser roule bouchée franchement dresse peler émincer pression mouillez mange`.match(/\p{L}+/gu)!;

// Les étapes : mots de tous les jours, puis verbes de cuisine (toutes leurs formes courantes).
const PHRASES = `alors ainsi afin aussi autour avant arrière avoir assez assiette aucun aucune bord bords bout casserole poêle cocotte couvercle
couteau fourchette fouet spatule passoire planche plaque plat four fours feu feux micro ondes minute minutes heure heures seconde secondes jour
jours nuit veille lendemain degré degrés température ambiante thermostat celui celle ceux cela cette chaque chose comment complètement contre
couche couches couleur côté côtés dedans dehors delà depuis dernier dernière dessus dessous deux trois quatre cinq sept huit neuf douze quinze
vingt trente quarante cinquante soixante cent devant doit doivent donc doucement elle elles encore enfin ensemble ensuite entre environ étape
étapes éventuellement façon facile facilement fait faire fois fond forme formes généreusement haut hauteur homogène intérieur extérieur jusque
jusqu juste lisse leur leurs légèrement lorsque lors long longueur main mains maintenant manière mélange même mêmes mieux milieu moitié moule
moyen moyenne nombre notre nous nouveau obtenir obtention onctueux onctueuse croustillant croustillante croquant fondant fondante moelleux
moelleuse papier sulfurisé cuisine film alimentaire parfois parfait parfaitement partie parties peau pendant peut peuvent peux pouvez pouvoir
plusieurs plutôt possible première premier presque préférence prochaine puis quand quantité quart rapidement recette recettes récipient bol
réfrigérateur frigo frais congélateur régulièrement reste restant restante robot mixeur sauf seul seule seulement simplement sinon soit soin
sont sorte sortie souvent suffit suffisamment suite sera seront suivant surface surtout table tandis temps toujours tous tout toute toutes
travail très trop utiliser vapeur voilà voir vous dorée dorées doré dorés bouillante bouillant frémissant ébullition vive fort forte jus
astuce attention bain marie base bouche centre cercle conserver consistance cuillerée dessert dîner déjeuner emporte pièce épais épaisseur
équivalent extrémité face fermeté garniture gélatine idéal idéalement inutile invités liquide manger matière mousse mousseux odeur ouvert
ouverte palet paume pâton plein pleine pliage pointe propre quelque rapide roulé rouleau saveur second serré simple solide souple soupe tasse
texture tour travers type verrine viennent vraiment croûte cuisiner cuisinier écumoire essuie extra garde grosseur louche lèchefrite mandoline maryse
faut veux veut voulez envie sachant attendre attendez attendant mettre mets mettez mettant remettre remettez permet permettre prendre prenez prend reprendre
étendre étendez fondez fondant battre battez battant rendre rend rendez descendre répandre recouvrir recouvrez recouvert couvrir couvrez couvert couverte
ouvrir ouvrez servez servi remplir remplissez garnir garnissez garni saisir saisissez saisi ramollir réduire réduisez réduit rôtir rôtissez
refroidir refroidissez refroidi tiédir blanchir blanchissez blanchi blondir roussir dorer durcir épaississez aplatir aplatissez finir finissez
choisir choisissez cuisez cuisent cuisant bouillez bouilli frire faisant faites refaire défaire tenir tenez devenir devient obtenez obtient
sortir sortez sort dissoudre dissous inclure ajout étaler étalez gratin terrine spéculos quiche tourte lasagne lasagnes risotto curry cake burger wrap bowl salade soupe velouté tarte tartelette
cookie muffin brownie pancake crumble fondue raclette tartiflette blanquette bourguignon ragoût tajine couscous paella pizza calzone focaccia
bruschetta croque sandwich panini taco tacos burrito fajitas quesadilla enchilada nachos chili samoussa nems gyoza ramen udon soba maki sushi
poke bibimbap wok teriyaki satay tikka masala korma naan houmous falafel kebab kefta chakchouka moussaka ratatouille poêlée brochette boulette
galette beignet croquette gnocchi carbonara bolognaise pesto tiramisu flan clafoutis financier madeleine éclair chou choux macaron meringue
pavlova cheesecake panna cotta compote confiture sorbet smoothie apéro brunch goûter entrée entrées accompagnement végé végétarien végétarienne
asiatique italien italienne mexicain mexicaine indien indienne japonais japonaise coréen coréenne thaï libanais grec grecque français
française américain healthy léger légère express batch cooking maman mamie papa saison avais pancakes baguette pain sac poubelle éponge
lessive savon dentifrice shampoing mouchoir serviette essuie sopalin croquettes litière coton piles ampoule sacs papier toilette
clair claire clair claire étaler étalez tartinade revenir revenez reviennent paraît paraissent
mouvement crumble vidéo panier dressage touche parfum divin divine puissant puissante puissent basse bas complet complète matin midi soir semaine
monde copine enfant idée besoin chance exemple conseil résultat goûteux gourmand gourmande délicieux délicieuse parfaite rapport raison histoire
simplicité version variante base bonheur plaisir régal merci bisous bonjour coucou photo lien commentaire abonne partager gaufrier appareil
étaient était avait aurez aurait serait pourrez pourra devrait voyez savoir sait connaît trouve trouver trouvez penser pense mieux quel quelle
lesquels laquelle lequel auquel sinon ceci dont jamais rien aussitôt délicatement grossièrement finement soigneusement immédiatement
progressivement successivement directement uniformément séparément`.match(/\p{L}+/gu)!;
const VERBES = `ajout mélang coup vers incorpor chauff réchauff préchauff mijot laiss repos rest égoutt épluch lav rinc rinç sal poivr
assaisonn parsem napp dress décor dispos dépos plac pos étal roul déroul pli repli form façonn pétri enfourn démoul moul beurr farin huil graiss
grill dor caramélis mix fouett bat remu tourn retourn réserv congel décongel surgel arros tremp marin tamis pass press écras râp cisel hach
éminc détaill tranch taill pel vid creus farc tartin tapiss couvr décoll enlev retir ôt gard conserv goût ajust rectifi vérifi surveill baiss
augment mont redescend port amen déglac flamb brais poch saut rissol toast sépar divis partag répart répet répèt recommenc continu termin
commenc prépar cass mesur pes vers revers transvas filtr dilu délay émiett effil équeut dénoyaut épépin zest prélev sucr aromatis parfum
infus dégust présent accompagn combl termin ferm soud coll piqu perc badigeonn mouill sécher sèch essuy éponge épong concass broy pil mouli
cuisin rajout utilis remplac évit pouss lev gonfl frémi stopp arrêt allum éteign programm régl mang aim ador fourr garni enrob pan empil
altern superpos align espac écart appuy tass lisse liss quadrill incis entaill désoss découp réalis recommand régal dépens cherch pens trouv ralent accroch renvers gratt gratin tapot soulev réhydrat hydrat décortiqu
effeuill équeut décongel pel flott malax emball déball chemis barr strie color colori`.match(/\p{L}+/gu)!
  .flatMap((r) => ['er', 'ez', 'e', 'é', 'ée', 'ant', 'ent', 'era', 'ons', 'erez'].map((f) => r.replace(/g$/, /^[ao]/.test(f) ? 'ge' : 'g') + f));
// Verbes en -ir : « répartir, répartis, répartissez ».
const VERBES_IR = `réparti pétri blanchi blondi roussi rôti durci épaissi aplati fini choisi garni rempli refroidi tiédi ramolli saisi ralenti adouci
élargi assoupli arrondi jauni bruni raidi enrichi farci réussi`.match(/\p{L}+/gu)!
  .flatMap((r) => ['', 'r', 's', 't', 'e', 'es', 'ssez', 'ssent', 'ssant', 'ssons', 'sse'].map((f) => r + f));

const cle = (w: string) => w.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '');
const pluriels = (w: string) => (/[sxz]$/.test(w) ? [w] : [w, w + 's']);
const CONNUS = new Set([...mots.flatMap((m) => m.match(/\p{L}+/gu) ?? []), ...motsPlats, ...motsFrancais, ...COURANTS, ...PHRASES, ...VERBES, ...VERBES_IR].flatMap(pluriels).map(cle));
const CIBLES = [...new Set([...motsFrancais, ...PHRASES, ...VERBES.filter((v) => /(er|ez|e)$/.test(v)), ...VERBES_IR.filter((v) => /(r|ssez)$/.test(v))].filter((w) => w.length > 3).map((w) => w.toLowerCase()).flatMap(pluriels))].map((bon) => ({ cle: cle(bon), bon }));
const connu = (m: string) => CONNUS.has(m) || CONNUS.has(m.replace(/(?<!s)[sx]$/, ''));
// Accents oubliés (« epinard ») : le mot sans accent, s'il n'existe pas tel quel en français. Deux possibles (émincé, émince) : celui du dictionnaire.
const oe = (w: string) => w.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae'); // « oeuf » n'est pas une faute : pas de œ sur un clavier
const ACCENTS = new Map<string, string | null>();
for (const w of [...motsFrancais, ...COURANTS, ...PHRASES, ...VERBES, ...VERBES_IR].flatMap(pluriels)) {
  const m = w.toLowerCase(), k = cle(w);
  if (k === oe(m)) ACCENTS.set(k, null);
  else if (!ACCENTS.has(k)) ACCENTS.set(k, m);
}
for (const w of SANS_ACCENT) ACCENTS.set(w, null); // « le sable », « elle fera »
// La grande liste de français (Lexique, 59 000 mots) se charge à part, pour ne pas ralentir l'ouverture de l'appli.
// Avant qu'elle arrive, rien n'est souligné. Une ligne par niveau de fréquence ; la dernière : connus, jamais proposés.
const NIVEAUX: Map<string, string>[] = [];
let chargement: Promise<void> | undefined;
export const chargerMots = () => (chargement ??= import('./mots-courants.txt?raw').then(({ default: liste }) => {
  const lignes = liste.trim().split('\n').map((l) => l.split(' '));
  const tous = new Set(lignes.flat());
  lignes.forEach((l, n) => {
    const niveau = new Map<string, string>();
    for (const w of l) {
      const k = cle(w);
      CONNUS.add(k);
      if (!niveau.has(k) && n < lignes.length - 1) niveau.set(k, w);
      if (k !== oe(w) && !tous.has(k) && !ACCENTS.has(k)) ACCENTS.set(k, w);
    }
    if (n < lignes.length - 1) NIVEAUX.push(niveau);
  });
}, () => { chargement = undefined; })); // hors ligne : on réessaiera au prochain champ
export const motsPrets = () => NIVEAUX.length > 0;

// Lettres doublées au mauvais endroit (« carrote », « corriandre ») : le même mot, une fois chaque double réduite à une lettre.
const simple = (k: string) => k.replace(/(.)\1/g, '$1');
const DOUBLES = new Map(CIBLES.map((c) => [simple(c.cle), c.bon]));

// Tous les mots à une lettre près (en trop, oubliée, changée, ou deux inversées) : bien plus rapide que comparer aux 59 000.
function* voisins(m: string) {
  for (let i = 0; i <= m.length; i++) {
    const a = m.slice(0, i);
    const b = m.slice(i);
    if (b) yield a + b.slice(1);
    if (b.length > 1) yield a + b[1] + b[0] + b.slice(2);
    for (const c of 'abcdefghijklmnopqrstuvwxyz') { yield a + c + b; if (b) yield a + c + b.slice(1); }
  }
}

const IGNORES = new Set<string>(); // « Ignorer » : jusqu'à la fermeture de l'appli

export const ignorer = (mot: string) => void IGNORES.add(cle(mot));

// Nombre de lettres à changer ; deux lettres voisines inversées comptent pour une. S'arrête dès que ça dépasse `max`.
function ecart(a: string, b: string, max: number): number {
  const d = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    d[i] = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      if (d[i][j] < min) min = d[i][j];
    }
    if (min > max) return min;
  }
  return d[a.length][b.length];
}

// Le bon mot, ou undefined si le mot est connu, trop court (« Kiri » deviendrait « Kiwi ») ou ne ressemble à rien.
export function proposer(mot: string): string | undefined {
  const m = cle(mot);
  if (m.length < 4 || IGNORES.has(m) || !motsPrets()) return undefined;
  let bon = m === oe(mot) ? ACCENTS.get(m) : undefined;
  if (!bon && m.length > 4) {
    if (!VUS.has(m)) VUS.set(m, connu(m) ? undefined : plusProche(m) ?? DOUBLES.get(simple(m)));
    bon = VUS.get(m);
    // Une majuscule peut être une marque (Boursin) : on ne la corrige que vers un mot de cuisine.
    if (!bon && mot === mot.toLowerCase() && !connu(m)) bon = courant(m);
  }
  if (!bon) return undefined;
  if (mot === mot.toUpperCase()) return bon.toUpperCase();
  return mot[0] !== mot[0].toLowerCase() ? bon[0].toUpperCase() + bon.slice(1) : bon;
}

const VUS = new Map<string, string | undefined>(); // chaque mot n'est cherché qu'une fois : sinon la saisie rame
function plusProche(m: string): string | undefined {
  const max = m.length > 9 ? 2 : 1;
  let bon: string | undefined;
  let score = Infinity;
  for (const c of CIBLES) {
    if (Math.abs(c.cle.length - m.length) > max) continue;
    const e = ecart(m, c.cle, max);
    const s = e + (c.cle[0] === m[0] ? 0 : 0.5); // on se trompe rarement sur la première lettre
    if (e <= max && s < score) { score = s; bon = c.bon; }
  }
  return bon;
}

const PROCHES = new Map<string, string | undefined>();
function courant(m: string): string | undefined {
  if (!PROCHES.has(m)) {
    const v = [...voisins(m)].sort((a, b) => +(b[0] === m[0]) - +(a[0] === m[0]));
    PROCHES.set(m, NIVEAUX.flatMap((n) => v.filter((w) => n.has(w)).map((w) => n.get(w)!))[0]);
  }
  return PROCHES.get(m);
}

export function fautes(texte: string): Faute[] {
  return [...texte.matchAll(/\p{L}+/gu)].flatMap((m) => {
    const bon = proposer(m[0]);
    return bon ? [{ debut: m.index, mot: m[0], bon }] : [];
  });
}
