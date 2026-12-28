import { infoAliment, nomExact, nomPropre, rayonDe, type Rayon } from './aliments';
import { parseIngredients, type Ingredient } from './ingredients';
import { norm } from './texte';

export type RecetteCourses = { id: string; name: string; ing: Ingredient[] };
// Une case de menu : une recette (ou « plaisir ») pour n personnes.
export type CaseMenu = { recette: string | 'plaisir'; personnes: number; note?: string | null };
// Ce que l'utilisatrice a fait sur une ligne ; jamais écrasé quand le menu change.
// `ajoute` + nom/unite : article ajouté à la main (pas issu d'une recette).
export type Ajustement = { coche?: boolean; retire?: boolean; qty?: number | null; ajoute?: boolean; nom?: string | null; unite?: string | null };

// Jamais dans la liste : on en a presque toujours (une phrase le rappelle sous la liste). Le dictionnaire les marque « basique ».
export const BASIQUES = ['sel', 'poivre', 'huile', 'eau', 'glaçons'];
const basique = (name: string) => !!infoAliment(name)?.basique;

// `ordre` : place dans le magasin (ordre du dictionnaire), les inconnus à la fin.
export type Ligne = { cle: string; name: string; qty: number; unit: string; rayon: Rayon; coche: boolean; ordre: number };

// Synonymes regroupés : « patates » et « pomme de terre » font une seule ligne.
export const cleLigne = (name: string, unit: string) => norm(nomExact(name) ?? name) + '|' + unit;
const ordreDe = (name: string) => infoAliment(name)?.ordre ?? 1e6;

// Note d'un repas (« + 200 g haricots verts, sans riz ») : ce qui est ajouté part dans les courses, quantité telle quelle.
// Le reste (« chez maman », « réchauffer 10 min ») est un simple pense-bête : il faut un « + », une quantité ou un aliment connu.
// shortcut: liste de mots à compléter si une autre tournure finit dans les courses.
const PAS_A_ACHETER = /^(sans|pas|restes?|chez|réchauffer|sortir|décongeler|finir|penser)(?!\p{L})|\d\s*(mn|min|minutes?|h|heures?|pers|personnes?|°)(?!\p{L})/iu;
export function ingredientsNote(note: string): Ingredient[] {
  return note.split(/\n|,(?!\d)/).flatMap((m) => {
    const texte = m.replace(/^[\s+]+/, '');
    if (PAS_A_ACHETER.test(texte)) return [];
    return parseIngredients(texte).filter((i) => m.trim().startsWith('+') || i.qty > 0 || infoAliment(i.name));
  });
}

export function portions(cases: CaseMenu[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of cases) {
    if (c.recette === 'plaisir') continue;
    out.set(c.recette, (out.get(c.recette) ?? 0) + c.personnes);
  }
  return out;
}

export function listeCourses(
  cases: CaseMenu[],
  recettes: Map<string, RecetteCourses>,
  ajustements: Record<string, Ajustement> = {},
  seulement?: string, // filtre « toucher un plat »
): { lignes: Ligne[]; sansIngredients: string[] } {
  const par = portions(cases);
  const lignes = new Map<string, Ligne>();
  const sansIngredients: string[] = [];
  const ajouter = (i: Ingredient, n: number) => {
    if (basique(i.name)) return;
    const cle = cleLigne(i.name, i.unit);
    const l = lignes.get(cle) ?? { cle, name: nomPropre(i.name), qty: 0, unit: i.unit, rayon: rayonDe(i.name), coche: false, ordre: ordreDe(i.name) };
    l.qty += i.qty * n;
    lignes.set(cle, l);
  };
  for (const [id, n] of par) {
    if (seulement && id !== seulement) continue;
    const r = recettes.get(id);
    if (!r) continue;
    if (!r.ing.length) sansIngredients.push(id);
    for (const i of r.ing) ajouter(i, n);
  }
  for (const c of cases) {
    if (c.note && (!seulement || c.recette === seulement)) for (const i of ingredientsNote(c.note)) ajouter(i, 1);
  }
  if (!seulement) {
    for (const [cle, a] of Object.entries(ajustements)) {
      if (a.ajoute && a.nom && !lignes.has(cle)) lignes.set(cle, { cle, name: a.nom, qty: 0, unit: a.unite ?? '', rayon: rayonDe(a.nom), coche: false, ordre: ordreDe(a.nom) });
    }
  }
  const out: Ligne[] = [];
  for (const l of lignes.values()) {
    const a = ajustements[l.cle];
    if (a?.retire) continue;
    // « persil » sans quantité, corrigé en « 2 » : l'unité vient de la correction.
    out.push({ ...l, qty: a?.qty ?? l.qty, unit: l.unit || (a?.qty && a.unite) || '', coche: !!a?.coche });
  }
  return { lignes: out, sansIngredients };
}

// Article ajouté à la main : s'il est déjà dans la liste, les quantités s'additionnent, et il est de nouveau à prendre.
// shortcut: le total est alors fixe, il ne suit plus le menu ; garder l'ajout à part si ça gêne.
export function ajoutManuel(i: Ingredient, lignes: Ligne[]): Ajustement {
  const deja = lignes.find((l) => l.cle === cleLigne(i.name, i.unit));
  return { ajoute: true, nom: i.name, unite: deja?.unit ?? i.unit, retire: false, coche: false, ...(deja && !i.qty ? {} : { qty: (deja?.qty ?? 0) + i.qty || null }) };
}

// Quantité corrigée à la main dans la liste (« 300 », « 1 kg », « 2 paquets »). null = pas comprise.
// shortcut: une autre unité (« 2 paquets » pour des grammes) est refusée ; ajouter l'article à la main dans ce cas.
export function correction(l: Ligne, texte: string): Ajustement | null {
  // Un nombre seul garde l'unité affichée : « 300 » sur « 200 g » → 300 g.
  const unite = /^[\d.,/\s½¼¾]+$/.test(texte) ? afficherQty(l.qty, l.unit, l.name).replace(/^[\d.,/\s]+/, '') : '';
  const i = parseIngredients(`${texte} ${unite} ${l.name}`.replace(/,(?!\d)/g, ' '))[0];
  if (!i) return null;
  if (!l.unit) return { qty: i.qty, unite: i.unit };
  return i.unit === l.unit ? { qty: i.qty } : null;
}

// « 110 g d'oignon » → « ≈ 1 » : une aide pour savoir combien en prendre, jamais une quantité changée.
export function environ(q: number, unit: string, name: string): string {
  const poids = unit === 'g' ? infoAliment(name)?.poids : 0;
  if (!poids || !q) return '';
  const n = Math.max(1, Math.round(q / poids));
  return `≈ ${n} pièce${n > 1 ? 's' : ''}`;
}

function nombre(n: number): string {
  const frac: Record<string, string> = { '0.25': '1/4', '0.5': '1/2', '0.75': '3/4' };
  if (frac[String(n)]) return frac[String(n)];
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

// Affichage : g → kg, cl → l, ce qui se compte arrondi au-dessus (pas de « 1,5 œuf »).
export function afficherQty(q: number, unit: string, name = ''): string {
  if (!q) return '';
  if (unit === 'g' && q >= 1000) return nombre(q / 1000) + ' kg';
  if (unit === 'cl' && q >= 100) return nombre(q / 100) + ' l';
  if (unit === 'pièce') return infoAliment(name)?.compte === false ? nombre(q) : String(Math.ceil(q - 1e-9));
  if (unit === 'gousse' || unit === 'tranche') {
    const g = Math.ceil(q - 1e-9);
    return `${g} ${unit}${g > 1 ? 's' : ''}`;
  }
  return nombre(q) + ' ' + unit;
}
