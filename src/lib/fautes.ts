import { mots, motsFrancais } from './aliments.ts';

// Fautes de frappe dans les ingrédients (« tomtae » → « tomate »). Un mot inconnu qui ne ressemble à rien
// (Boursin, Skyr) n'est pas une faute : sans correction à proposer, on ne souligne pas.
export type Faute = { debut: number; mot: string; bon: string };

// Mots justes que le dictionnaire d'aliments n'a pas : unités et mots de tous les jours.
// shortcut: liste à la main ; y ajouter un mot juste qui se fait souligner à tort.
const COURANTS = `gramme litre soupe café cuillère cuillères paquet sachet boîte boite gousse tranche botte verre brin poignée noisette
bouquet brique morceau morceaux feuille tablespoon teaspoon pound pinch clove slice bunch avec sans pour dans plus moins environ selon goût
grand grande petit petite gros grosse grosses belle beau beaux bonne quelques bien votre choix option facultatif cuisson servir reste demi demie
jeune blanc blanche noir noire rouge vert verte jaune brun brune doux douce type nature maison moulu moulue poudre dés rondelle lamelle cube
chaud chaude froid froide personne sauce viande poisson comme compte coûte coûté ferme perle langue bouillir plastique chinoise
boule cuire couper fondre saladier faites puits poche griller cuise carré place verse sableuse après trancher égoutter poivrer épaissir
caraméliser mixer démouler baie goutte boisson crémeuse pousser roule bouchée franchement dresse peler émincer pression mouillez mange`.match(/\p{L}+/gu)!;

const cle = (w: string) => w.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '');
const pluriels = (w: string) => (/[sxz]$/.test(w) ? [w] : [w, w + 's']);
const CONNUS = new Set([...mots.flatMap((m) => m.match(/\p{L}+/gu) ?? []), ...motsFrancais, ...COURANTS].flatMap(pluriels).map(cle));
const CIBLES = [...new Set(motsFrancais.filter((w) => w.length > 3).map((w) => w.toLowerCase()).flatMap(pluriels))].map((bon) => ({ cle: cle(bon), bon }));
// Pluriels et féminins (« poireaux », « surgelées », « pimentée ») : le même mot avec une autre fin.
const racine = (w: string) => w.replace(/e*[sx]?$/, '');
const RACINES = new Set([...CONNUS].map(racine));
const connu = (m: string) => CONNUS.has(m) || CONNUS.has(m + 's') || (racine(m) !== m && RACINES.has(racine(m)));
const IGNORES = new Set<string>(); // « Ignorer » : jusqu'à la fermeture de l'appli

export const ignorer = (mot: string) => void IGNORES.add(cle(mot));

// Nombre de lettres à changer ; deux lettres voisines inversées comptent pour une.
function ecart(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Le bon mot, ou undefined si le mot est connu, trop court (« Kiri » deviendrait « Kiwi ») ou ne ressemble à rien.
export function proposer(mot: string): string | undefined {
  const m = cle(mot);
  if (m.length < 5 || connu(m) || IGNORES.has(m)) return undefined;
  const max = m.length > 7 ? 2 : 1;
  let bon: string | undefined;
  let score = Infinity;
  for (const c of CIBLES) {
    if (Math.abs(c.cle.length - m.length) > max) continue;
    const e = ecart(m, c.cle);
    const s = e + (c.cle[0] === m[0] ? 0 : 0.5); // on se trompe rarement sur la première lettre
    if (e <= max && s < score) { score = s; bon = c.bon; }
  }
  return bon && mot[0] !== mot[0].toLowerCase() ? bon[0].toUpperCase() + bon.slice(1) : bon;
}

export function fautes(texte: string): Faute[] {
  return [...texte.matchAll(/\p{L}+/gu)].flatMap((m) => {
    const bon = proposer(m[0]);
    return bon ? [{ debut: m.index, mot: m[0], bon }] : [];
  });
}
