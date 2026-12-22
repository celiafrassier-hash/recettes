import { afficherQty } from './courses';
import type { Ingredient } from './ingredients';
import { norm } from './texte';

// Formes des lignes Supabase (voir supabase/schema.sql).
export type Membre = { id: string; prenom: string; initiale: string };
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
export function couleursSemaine(recettes: Pick<Recette, 'id' | 'couleur'>[]): Map<string, string> {
  const res = new Map<string, string>();
  const prises = new Set<string>();
  for (const r of recettes) {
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
export function categoriesProposees(r: Pick<Recette, 'nom' | 'ingredients'>): string[] {
  const nom = ` ${norm(r.nom)} `;
  const ing = ` ${r.ingredients.map((i) => norm(i.name)).join(' | ')} `;
  const contient = (texte: string, mots: string) => !!mots && mots.split('|').some((m) => texte.includes(` ${norm(m)} `) || texte.includes(` ${norm(m)}`));
  // « pâtes » seulement au pluriel : « pâte feuilletée » n'est pas un plat de pâtes.
  const pates = /\bp[âa]tes\b/i.test([r.nom, ...r.ingredients.map((i) => i.name)].join(' '));
  const res = INDICES.filter(([c, i, n]) => contient(ing, i) || contient(nom, n) || (c === 'Pâtes & riz' && pates)).map(([c]) => c);
  if (r.ingredients.length && !VIANDE_POISSON.test(ing) && !VIANDE_POISSON.test(nom) && !res.includes('Dessert') && !res.includes('Petit-déj')) res.push('Végé');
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
export function chercher(recettes: Recette[], q: string, categorie = ''): Recette[] {
  const mots = norm(q).split(' ').filter(Boolean);
  return recettes.filter((r) => {
    if (categorie && !r.categories.includes(categorie)) return false;
    const texte = norm([r.nom, r.mots_cles, ...r.ingredients.map((i) => i.name)].join(' '));
    return mots.every((m) => texte.includes(m));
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
