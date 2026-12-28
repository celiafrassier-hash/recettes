import { infoAliment } from './aliments.ts';
import { parseIngredients, type Ingredient } from './ingredients.ts';

// Légende d'un post Insta → ingrédients et étapes, avec de simples règles (pas d'IA) : rien n'est inventé,
// chaque ligne de la légende est recopiée telle quelle, au pire dans la mauvaise case.

const ENTITES: Record<string, string> = {
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', deg: '°', rsquo: '’', lsquo: '‘', hellip: '…', laquo: '«', raquo: '»',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç', icirc: 'î', iuml: 'ï',
  ocirc: 'ô', ucirc: 'û', ugrave: 'ù', oelig: 'œ', Eacute: 'É', Agrave: 'À', OElig: 'Œ',
};

export function decoderHtml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, c: string) => {
    if (c[0] === '#') return String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10));
    return ENTITES[c] ?? ENTITES[c.toLowerCase()] ?? tout;
  });
}

// Balise « description » d'Insta : « 1,835 likes, 10 comments - compte on March 3, 2026: "LA LÉGENDE" ».
export function legendeDe(description: string): string {
  const s = decoderHtml(description).trim();
  const debut = s.match(/^[^"\n]{0,200}?:\s*"/);
  return debut ? s.slice(debut[0].length).replace(/"\s*\.?\s*$/, '').trim() : s;
}

// « Ingrédients », aussi « Les ingrédients pour 4 personnes : ».
// Page « intégrer » d'un post Insta : la couverture sans le bouton play incrusté (l'og:image l'a).
// On prend la version ~1080 px non recadrée du srcset, sinon l'image principale.
export function couvertureEmbed(html: string): string | null {
  const balise = html.match(/<img[^>]*class="EmbeddedMediaImage"[^>]*>/)?.[0];
  if (!balise) return null;
  const srcset = decoderHtml(balise.match(/srcset="([^"]*)"/)?.[1] ?? '').split(',').map((s) => s.trim().split(/\s+/));
  const grande = srcset.find(([u, w]) => w === '1080w' && !/[?&]stp=c\d/.test(u))?.[0];
  const src = balise.match(/\ssrc="([^"]*)"/)?.[1];
  return grande ?? (src ? decoderHtml(src) : null);
}

const TITRE_ING = /^((les|mes)\s+)?ingr[ée]dients?\b/i;
// Avec un article, seulement la ligne entière (« La préparation : »), pas « La recette parfaite pour cet hiver ».
const TITRE_ETAPES = /^(recette|pr[ée]paration|[ée]tapes?|instructions?|m[ée]thode|cuisson|r[ée]alisation)\b|^(la|les|ma)\s+(recette|pr[ée]paration|[ée]tapes?)\s*:?\s*$/i;
const sansPuce = (l: string) => l.replace(/^[^\p{L}\p{N}½¼¾]+/u, '').trim();
// Ce qui suit « Titre (pour 2) : », s'il y a quelque chose sur la même ligne.
const apresTitre = (l: string) => l.replace(/^[^:]*:?/, '').trim();
// Une vraie phrase (≥ 6 mots, finit par . ! ?) n'est pas un ingrédient : on passe aux étapes.
// Les émojis de fin (« sans exploser le budget ! 😍💸 ») ne comptent pas.
const sansEmojiFin = (l: string) => l.replace(/[\s\p{Extended_Pictographic}\u200d\ufe0f]+$/u, '');
const phrase = (l: string) => /[.!?…]$/.test(sansEmojiFin(l)) && l.split(/\s+/).length >= 6;
// Ligne faite seulement de #mots-clés ou de @comptes.
const tags = (l: string) => /^([#@]\S+\s*)+$/.test(l);

// Sans titre « Ingrédients » : une ligne qui commence par une quantité (« 200 g de farine », « ½ citron »),
// mais pas une étape numérotée (« 1. Couper ») ni une durée (« 10 min au four »).
const quantite = (l: string) =>
  /^(\d|½|¼|¾)/.test(l) && !/^\d+\s*[.)/-]\s*\p{L}/u.test(l) && !/^\d+\s*(min|minutes?|h|heures?|secondes?|°)(?![\p{L}])/iu.test(l) && !phrase(l);
// Une fois dans la liste : aussi « Ciboulette », « Sel, poivre » (aliment connu, ligne courte).
const ingredientSeul = (l: string) => quantite(l) || (!phrase(l) && l.split(/\s+/).length <= 5 && !!infoAliment(l.split(',')[0]));
const POUR = /^pour\s+(\d+)\s*(pers|part|portion)/i;

// Blabla de la légende (« Bienvenue dans l'épisode 1 », « Recette de @untel », « Qui va se lancer ? ») :
// une vraie étape a un verbe de cuisine, une durée, une température ou une quantité. Sans rien de tout ça, la ligne part.
// « faire » seul ne compte pas (« j'ai testé de faire mon propre… »), « faire revenir » compte grâce à « revenir ».
// Débuts de mots choisis pour ne pas attraper un nom : « dore » (pas dorade), « poivre » (pas poivron), pas « pour » (anglais).
const VERBES = ('ajout add assaison arros badigeon bake batt blanch blend bouill brul caramelis chauff cisel '
  + 'combin cook coup couvr decoup deglac demoul depos dispos dore dress ecras effeuill egoutt emball emiett emince enfourn enrob etal '
  + 'farc fige filtr fond forme fouett frir garn glis gratin grill hach heat incorpor infus lav laiss marin melang '
  + 'met mett mix mijot monte napp parsem pele petr plac plie poel poivre poivrez pose preche press rape rajout refroid remu '
  + 'repos reserv revenir rissol roul roti salez saler saupoudr saut serv shake stir strain tamis torref tranch tremp '
  + 'verse whisk cuir cuis cuit piqu retir repet realis termin sers desoss enlev pass malax remett repart effiloch accompagn '
  + 'partag decor demarr depos detach dilu disso etir fair-revenir ferm fris-revenir gonfl imbib laqu lisse mouill ouvr plong prepar presse '
  + 'ranger recouvr reduir remplir remplis retourn rinc secou separ sort tartin touill vid').split(' ');
const DUREE = /\d\s*(min|h\b|heure|sec|s\b|°|ºc|degr)|\b(four|airfryer|micro-?ondes|frigo|congel)/i;
const QUANTITE_ETAPE = /\d+\s*(g|kg|ml|cl|l|càs|càc|cas|cac|c\.)\b/i;
// « Ajoute ce post à tes favoris », « mets un commentaire » : le verbe ne parle pas de cuisine, on ne le compte pas.
// Entre le verbe et la fin, seulement ces petits mots : « Ajoute le fromage et dis-moi en commentaire » garde son étape.
const SOCIAL = new RegExp('\\b(ajout|enregistr|sauvegard|gard|met|laiss|lach|pose|partag|env|ecri|dis|dit|repond)[a-z]*'
  + '( (moi|nous|me|le|la|les|l|ce|cet|cette|ca|un|une|des|ton|ta|tes|vos|votre|mes|a|au|aux|en|dans|avec|sur|post|recette|video|reel|petit|gentil|meilleure|meilleures|question|questions|toutes|avis|retour|retours))*'
  + ' (favoris?|enregistrements|commentaires?|likes?|story|stories|abonnee?s|amie?s?|copines?)\\b|\\bcode promo\\b[^.!?]*|\\blien (en|dans la|dans ma) bio\\b[^.!?]*', 'g');
// « Mon mari a adoré, mangé en 5 minutes » : la durée ne suffit pas à en faire une étape.
const AVIS = /\b(ador(e|ee|es|ees|ent)|kiffe[a-z]*|regal[a-z]*|devore[a-z]*|trop bon(ne)?s?|une tuerie)\b/;
const CUISSON = /°|ºc|degr|\b(four|airfryer|micro ?ondes|frigo|congel)/;
export function estBlabla(ligne: string): boolean {
  const t = ligne.trim();
  if (!t) return true;
  if (/:$/.test(t)) return false; // sous-titre (« Pour la sauce : »)
  if (/^(\d+\s*[.)/-]?|\d\uFE0F?\u20E3)\s*\S/.test(t) && t.length < 40) return false; // titre de partie (« 1️⃣ Les gnocchis »)
  if (/^(option|astuce|conseil|variante|info)\b/i.test(t)) return false;
  const net = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’\s-]+/g, ' ').replace(SOCIAL, ' ');
  const verbe = net.split(/[^a-z]+/).some((m) => m.length >= 3 && VERBES.some((v) => m.startsWith(v)));
  if (QUANTITE_ETAPE.test(t)) return false;
  if (DUREE.test(t) && (verbe || CUISSON.test(net) || !AVIS.test(net))) return false;
  if (/quantit|portions?\b|personnes\b|\bparts\b/i.test(t)) return false; // « Avec ces quantités, tu fais 4 tartines »
  return !verbe;
}

export type Decoupe = { ingredients: Ingredient[]; etapes: string; portions: number };

export function decouper(legende: string, portionsParDefaut = 4): Decoupe {
  const lignes = legende.split(/\r?\n/).filter((l) => !tags(l.trim())).map(sansPuce).filter(Boolean);
  const aDesTitres = lignes.some((l) => TITRE_ING.test(l) || TITRE_ETAPES.test(l));
  // Avant « Ingrédients », un « Recette … » est souvent le titre du post, pas le début des étapes.
  const aDesIng = lignes.some((l) => TITRE_ING.test(l));
  // Pas de titre « Ingrédients » mais au moins 2 lignes avec une quantité : on repère la liste toute seule.
  // La 1re ligne est le titre du post (« 3 idées de bowls »), jamais un ingrédient.
  const devine = !aDesIng && lignes.slice(1).filter(quantite).length >= 2;
  // … sauf si la légende commence directement par la liste (« 220 ml d’eau tiède », puis « 1 sachet de levure »).
  const listeDesLeDebut = devine && quantite(lignes[0]) && quantite(lignes[1] ?? '');
  let etat: 'avant' | 'ing' | 'etapes' = aDesTitres || devine ? 'avant' : 'etapes';
  const ing: string[] = [];
  const etapes: string[] = [];
  const intro: string[] = [];
  let portions = portionsParDefaut;

  for (const [i, l] of lignes.entries()) {
    if (etat !== 'etapes' && POUR.test(l)) {
      portions = Number(l.match(POUR)![1]) || portions;
    } else if (etat === 'ing' && /:$/.test(l) && !TITRE_ETAPES.test(l)) {
      // sous-titre seul (« Pour la sauce : ») : ce n'est pas un ingrédient
    } else if (devine && etat === 'avant' && (i > 0 || listeDesLeDebut) && quantite(l)) {
      etat = 'ing';
      ing.push(l);
    } else if (devine && etat === 'ing' && !TITRE_ETAPES.test(l)) {
      if (ingredientSeul(l)) ing.push(l);
      else {
        etat = 'etapes';
        etapes.push(l);
      }
    } else if (devine && etat === 'avant' && !aDesTitres) {
      intro.push(l); // intro du post : gardée seulement s'il n'y a pas d'étapes après la liste
    } else if (TITRE_ING.test(l) && etat !== 'ing') {
      etat = 'ing';
      const pour = l.match(/pour\s+(\d+)/i);
      if (pour && Number(pour[1]) > 0) portions = Number(pour[1]);
      const reste = l.includes(':') ? apresTitre(l) : '';
      if (reste) ing.push(reste);
    } else if (TITRE_ETAPES.test(l) && (etat !== 'avant' || !aDesIng)) {
      etat = 'etapes';
      const reste = l.includes(':') ? apresTitre(l) : '';
      if (reste) etapes.push(reste);
    } else if (etat === 'ing' && (phrase(l) || (/[.!?…]$/.test(sansEmojiFin(l)) && !ingredientSeul(l)))) {
      // « Préchauffer le four à 180°C. » : phrase courte, mais ni quantité ni aliment → étapes.
      etat = 'etapes';
      etapes.push(l);
    } else if (etat === 'ing') {
      ing.push(l);
    } else if (etat === 'etapes') {
      etapes.push(l);
    }
  }

  // « Tartinade : framboises, 1 càs chia » → on garde ce qui suit le sous-titre ; les @comptes sont retirés.
  const texteIng = ing
    .map((l) => (/^[^:\d]{1,40}:\s*\S/.test(l) ? apresTitre(l) : l).replace(/@[\w.]+/g, '').replace(/\s+([,;])/g, '$1').trim())
    .join('\n');
  const vraies = (etapes.length ? etapes : intro).filter((l) => !estBlabla(l));
  return { ingredients: parseIngredients(texteIng, portions), etapes: vraies.join('\n'), portions };
}
