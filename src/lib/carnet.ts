import { afficherQty } from './courses';
import { parseIngredients, parseLine, type Ingredient } from './ingredients';
import { alimentsDans, deSaison, infoAliment, nomExact } from './aliments';
import { norm } from './texte';

// Formes des lignes Supabase (voir supabase/schema.sql).
export type Membre = { id: string; prenom: string; initiale: string; couleur?: string | null };
export const TEINTES: [string, string][] = [['#8e1b1e', 'Rouge'], ['#2f6b4f', 'Vert'], ['#2b5a8a', 'Bleu'], ['#7a4b8c', 'Violet'], ['#9a5a12', 'Ocre']];
// Ce qu'on montre des membres : deux lettres si deux prénoms commencent pareil (Celia, Clara), et une couleur libre
// pour qui n'en a pas choisi.
export function habiller<M extends Membre>(membres: M[]): M[] {
  const prises = new Set(membres.map((m) => m.couleur).filter(Boolean));
  return membres.map((m, i) => {
    const meme = membres.some((x) => x !== m && x.initiale[0] === m.initiale[0]);
    const couleur = m.couleur || (TEINTES.find(([c]) => !prises.has(c)) ?? TEINTES[i % TEINTES.length])[0];
    prises.add(couleur);
    return { ...m, couleur, initiale: meme ? m.prenom.slice(0, 2) : m.initiale };
  });
}
export type Recette = {
  id: string;
  type: 'insta' | 'web' | 'main';
  nom: string;
  mots_cles: string;
  lien: string | null;
  cle_lien: string | null;
  portions: number;
  ingredients: Ingredient[];
  etapes: string;
  couleur: string | null;
  photo: string | null; // adresse publique de la photo du plat
  categories: string[];
  ajoutee_par: string | null;
  creee_le: string;
};
export type Statut = { recette: string; membre: string; valeur: 'a_tester' | 'deja_faite' };

export const CATEGORIES = ['Poulet', 'Viande rouge', 'Poisson', 'Légumes', 'Pâtes & riz', 'Végé', 'Salade', 'Asiatique', 'Soupe', 'Dessert', 'Petit-déj'];
// Pas de beige (#F6E7C8) : il est réservé aux plats écrits à la main et à « Plaisir ».
const COULEURS = ['#CFE3D4', '#BFDCEB', '#F4E1A6', '#F2C6D6', '#F6C9B8', '#DCD3EE', '#C8EBE2', '#D6E6B5', '#C9D3EE', '#E8D0E8', '#FFF1E6'];

// Couleur de la carte : choisie une fois pour toutes à partir de l'identifiant.
export function couleurDe(r: Pick<Recette, 'id' | 'couleur'>): string {
  if (r.couleur) return r.couleur;
  let h = 0;
  for (const c of r.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COULEURS[h % COULEURS.length];
}

// Couleurs d'une semaine de menu : une même recette garde sa couleur, deux recettes différentes n'ont jamais la même
// (tant qu'il y en a moins que de couleurs). Chacune garde sa couleur du carnet si elle est libre.
// Triées par identifiant, pas par jour : déplacer un repas ne change aucune couleur.
export function couleursSemaine(recettes: Pick<Recette, 'id' | 'couleur'>[]): Map<string, string> {
  const res = new Map<string, string>();
  const prises = new Set<string>();
  for (const r of [...recettes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (res.has(r.id)) continue;
    const propre = couleurDe(r);
    const c = !prises.has(propre) ? propre : COULEURS.find((x) => !prises.has(x)) ?? propre;
    res.set(r.id, c);
    prises.add(c);
  }
  return res;
}

// Catégories proposées en lisant le nom et les ingrédients (rien n'est ajouté sans qu'on touche).
// [catégorie, mots dans les ingrédients, mots dans le nom] — comparés sans accents ni pluriel (norm).
const INDICES: [string, string, string][] = [
  ['Poulet', 'poulet|dinde|volaille', 'poulet'],
  ['Viande rouge', 'boeuf|steak|viande hachee|veau|agneau', 'boeuf|steak|burger|bolognaise'],
  ['Poisson', 'saumon|thon|cabillaud|colin|crevette|poisson|sardine|truite|moule|calamar', 'saumon|thon|poisson|crevette|sardine'],
  ['Pâtes & riz', 'spaghetti|tagliatelle|penne|riz|orzo|nouille|gnocchi|ravioli|raviole|tortellini|coquillette|lasagne', 'riz|orzo|gnocchi|risotto|lasagne|ravioli|nouille'],
  ['Légumes', 'courgette|aubergine|brocoli|poireau|potimarron|butternut|chou|epinard|carotte|patate douce|poivron|champignon', 'legume|courgette|poireau|potimarron|brocoli|gratin'],
  ['Asiatique', 'sauce soja|nuoc mam|lait de coco|pate de curry|sesame|gingembre|nouille|mirin|sriracha', 'ramen|gyoza|nem|pad|curry|wok|thai|asiatique|bo bun|sushi|teriyaki'],
  ['Soupe', '', 'soupe|veloute|bouillon|potage'],
  ['Salade', '', 'salade'],
  ['Dessert', '', 'crumble|cookie|gateau|brownie|tiramisu|dessert|creme catalane|mousse|cake|tarte au pomme|fondant'],
  ['Petit-déj', '', 'overnight|pancake|porridge|granola|petit dej|muffin|crepe'],
];
const VIANDE_POISSON = /\b(poulet|dinde|volaille|boeuf|steak|viande|veau|agneau|porc|jambon|lardon|bacon|saucisse|chorizo|saumon|thon|cabillaud|colin|crevette|poisson|sardine|truite|moule|calamar)\b/;
const AROMATES = new Set(['oignon', 'oignon rouge', 'échalote', 'ail', 'oignon nouveau', 'citron', 'citron vert']);
const ROUGES = new Set(['bœuf', 'steak', 'steak haché', 'viande hachée', 'veau', 'agneau']);
export function categoriesProposees(r: Pick<Recette, 'nom' | 'ingredients'>): string[] {
  const nom = ` ${norm(r.nom)} `;
  const ing = ` ${r.ingredients.map((i) => norm(i.name)).join(' | ')} `;
  const contient = (texte: string, mots: string) => !!mots && mots.split('|').some((m) => texte.includes(` ${norm(m)} `) || texte.includes(` ${norm(m)}`));
  // « pâtes » seulement au pluriel : « pâte feuilletée » n'est pas un plat de pâtes.
  const pates = /\bp[âa]tes\b/i.test([r.nom, ...r.ingredients.map((i) => i.name)].join(' '));
  // Le dictionnaire connaît la famille de chaque aliment : « dorade » → Poisson, « magret » → Poulet (volaille).
  const alim = r.ingredients.map((i) => infoAliment(i.name)).filter((a) => !!a);
  const fam = (...f: string[]) => alim.some((a) => f.includes(a.famille));
  const legumes = new Set(alim.filter((a) => a.famille === 'légume' && !AROMATES.has(a.nom)).map((a) => a.nom));
  const parFamille: Record<string, boolean> = {
    Poulet: fam('volaille'),
    'Viande rouge': alim.some((a) => ROUGES.has(a.nom)),
    Poisson: fam('poisson', 'fruits de mer'),
    'Pâtes & riz': fam('pâtes', 'riz'),
    Légumes: legumes.size >= 2, // un oignon ou une tomate seule ne fait pas un plat de légumes
  };
  const res = INDICES.filter(([c, i, n]) => parFamille[c] || contient(ing, i) || contient(nom, n) || (c === 'Pâtes & riz' && pates)).map(([c]) => c);
  const animal = fam('volaille', 'viande', 'poisson', 'fruits de mer') || VIANDE_POISSON.test(ing) || VIANDE_POISSON.test(nom);
  if (r.ingredients.length && !animal && !res.includes('Dessert') && !res.includes('Petit-déj')) res.push('Végé');
  return res;
}

// Recettes au nom proche (« Gnocchi brocolis » ↔ « Gnocchi brocolis lardons burrata ») : au moins 2 mots en commun,
// ou tous les mots du nom le plus court. Les petits mots (de, au, avec…) ne comptent pas.
const VIDES = new Set(['avec', 'sans', 'pour', 'maison', 'recette', 'facile', 'rapide', 'express', 'leger', 'version']);
const motsDe = (s: string) => new Set(norm(s).split(' ').filter((w) => w.length > 2 && !VIDES.has(w)));
export function ressemblantes<R extends Pick<Recette, 'nom'>>(recettes: R[], nom: string): R[] {
  const a = motsDe(nom);
  if (!a.size) return [];
  return recettes.filter((r) => {
    const b = motsDe(r.nom);
    const communs = [...a].filter((w) => b.has(w)).length;
    return communs >= 2 || (communs > 0 && communs === Math.min(a.size, b.size));
  });
}

// Recherche dans nom, mots-clés et ingrédients ; ignore accents, majuscules, pluriel simple. Tous les mots doivent être trouvés.
// Avec le dictionnaire : « patate » trouve « pomme de terre », « poisson » trouve le cabillaud, « viande » le poulet.
const ENRICHI = new WeakMap<Ingredient[], string>();
function texteDe(r: Recette): string {
  let ing = ENRICHI.get(r.ingredients);
  if (ing === undefined) {
    ing = r.ingredients.map((i) => {
      const a = infoAliment(i.name);
      const plus = a?.famille === 'volaille' ? 'viande' : a?.famille === 'fruits de mer' ? 'poisson' : '';
      return [i.name, a?.nom, a?.famille, plus].join(' ');
    }).join(' ');
    ENRICHI.set(r.ingredients, ing);
  }
  return norm([r.nom, r.mots_cles, ing].join(' '));
}
export function chercher(recettes: Recette[], q: string, categorie = ''): Recette[] {
  const mots = norm(q).split(' ').filter(Boolean);
  const bon = new Map(mots.map((m) => [m, nomExact(m)]));
  return recettes.filter((r) => {
    if (categorie && !r.categories.includes(categorie)) return false;
    const texte = texteDe(r);
    return mots.every((m) => texte.includes(m) || (!!bon.get(m) && texte.includes(norm(bon.get(m)!))));
  });
}

// Recette à compléter à la main (rien trouvé dans la vidéo ou le site) : ce qui manque d'abord, sinon null.
export function aCompleter(r: Pick<Recette, 'ingredients' | 'etapes'>): 'ingredients' | 'etapes' | null {
  if (!r.ingredients.length) return 'ingredients';
  return r.etapes.trim() ? null : 'etapes';
}

export function resume(r: Recette): string {
  const n = r.ingredients.length;
  if (!n) return r.type === 'insta' ? 'Vidéo Insta · ingrédients à ajouter' : r.type === 'web' ? 'Site web · ingrédients à ajouter' : 'Ingrédients à ajouter';
  return `${r.type === 'insta' ? 'Vidéo Insta · ' : r.type === 'web' ? 'Site web · ' : ''}${n} ingrédient${n > 1 ? 's' : ''}`;
}

// Ingrédients (ramenés à 1 personne) → texte modifiable pour `pour` personnes, une ligne chacun.
export function versTexte(ing: Ingredient[], pour: number): string {
  return ing.map((i) => [afficherQty(i.qty * pour, i.unit, i.name), i.name].filter(Boolean).join(' ')).join('\n');
}

// Retour de `versTexte(avant, pourAvant)` corrigé à la main. Une ligne pas touchée garde sa quantité exacte (le texte, lui, est arrondi).
export function depuisTexte(texte: string, pour: number, avant: Ingredient[], pourAvant: number): Ingredient[] {
  const intacts = new Map(avant.map((i) => [versTexte([i], pourAvant), { ...i, qty: (i.qty * pourAvant) / pour }]));
  return texte.split('\n').flatMap((l) => {
    const intact = intacts.get(l.trim());
    if (intact) return [intact];
    // « farine, tamisée » (site web) : la virgule fait partie du nom, on ne coupe pas.
    if (avant.some((i) => i.name.includes(',') && l.trim().endsWith(i.name))) return parseLine(l, pour) ?? [];
    return parseIngredients(l, pour);
  });
}

// Catégories proposées : celles de base, puis celles ajoutées à la main (carnet ou recettes), par ordre alphabétique.
export function toutesCategories(recettes: Recette[], creees: string[] = []): string[] {
  const plus = new Set([...creees, ...recettes.flatMap((r) => r.categories)].filter((c) => !CATEGORIES.includes(c)));
  return [...CATEGORIES, ...[...plus].sort((a, b) => a.localeCompare(b, 'fr'))];
}

// Sort l'élément `de` de la liste et le remet à la place `vers` (glisser une ligne par sa poignée).
export function deplacerVers<T>(l: T[], de: number, vers: number): T[] {
  const copie = [...l];
  copie.splice(vers, 0, ...copie.splice(de, 1));
  return copie;
}

// Fruits et légumes de saison de la recette, ce mois-ci (« poireau, potimarron »).
export function deSaisonDans(r: Pick<Recette, 'ingredients'>, mois = new Date().getMonth() + 1): string[] {
  return [...new Set(r.ingredients.filter((i) => deSaison(i.name, mois)).map((i) => infoAliment(i.name)!.nom))];
}

// « Les étapes parlent aussi de : beurre, ail » : aliments cités dans les étapes, absents des ingrédients.
// Les basiques (sel, huile, eau) ne comptent pas : on en a toujours.
// Le plat lui-même ne compte pas : des « gnocchis » maison n'ont pas de gnocchis dans les ingrédients.
export function oubliesDans(r: Pick<Recette, 'nom' | 'ingredients' | 'etapes'>): string[] {
  if (!r.etapes.trim()) return [];
  const plat = ` ${norm(r.nom)} `;
  const deja = r.ingredients.map((i) => ` ${norm(i.name)} `);
  const noms = new Set(r.ingredients.map((i) => infoAliment(i.name)?.nom));
  // « crème » dans les ingrédients, « crème chantilly » dans les étapes : c'est la même.
  const variante = (nom: string) => [...noms].some((n) => n && norm(nom).startsWith(`${norm(n)} `));
  return alimentsDans(r.etapes)
    .filter((a) => !a.basique && !noms.has(a.nom) && !variante(a.nom) && !plat.includes(` ${norm(a.nom)} `) && !deja.some((d) => d.includes(` ${norm(a.nom)} `)))
    .map((a) => a.nom);
}

// Étape déjà numérotée par l'autrice (« 1/ découpez », « 2. Ajoutez », « Étape 3 : ») : on retire son numéro, l'appli met le sien.
// « 1/2 oignon » n'est pas un numéro (un chiffre suit).
export function sansNumero(etape: string): string {
  return etape.replace(/^\s*(?:[ée]tape\s*)?\d+\s*[/.)\-:–]\s*(?!\d)/i, '');
}

// Lignes d'étapes effacées à la main (pas juste corrigées) : exemples de blabla pour améliorer le filtre.
// Corrigée = une ligne gardée partage au moins la moitié de ses mots.
export function lignesEffacees(avant: string, apres: string): string[] {
  const mots = (l: string) => new Set(norm(l).split(' ').filter((m) => m.length > 2));
  const nouvelles = apres.split('\n').map(mots);
  return avant.split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => {
    const m = mots(l);
    if (!m.size) return false;
    return !nouvelles.some((n) => [...m].filter((x) => n.has(x)).length >= m.size / 2);
  });
}

