import { accentue, infoAliment, traduire } from './aliments.ts';

// Quantité ramenée à 1 personne, dans une unité de base (g, cl, càs, càc, pièce…). qty 0 = « sel » sans quantité.
export type Ingredient = { name: string; qty: number; unit: string };

const UNITS: Record<string, [string, number]> = {
  kg: ['g', 1000], g: ['g', 1], gr: ['g', 1], gramme: ['g', 1],
  l: ['cl', 100], litre: ['cl', 100], dl: ['cl', 10], cl: ['cl', 1], ml: ['cl', 0.1], 'fl oz': ['cl', 3], oz: ['g', 28],
  'c. à soupe': ['càs', 1], 'c à soupe': ['càs', 1], 'cuillère à soupe': ['càs', 1], 'cuillere a soupe': ['càs', 1], càs: ['càs', 1], cas: ['càs', 1], cs: ['càs', 1], 'cuillères à soupe': ['càs', 1], 'c à s': ['càs', 1], 'c. à s.': ['càs', 1],
  'c. à café': ['càc', 1], 'c à café': ['càc', 1], 'cuillère à café': ['càc', 1], 'cuillere a cafe': ['càc', 1], càc: ['càc', 1], cac: ['càc', 1], cc: ['càc', 1], 'cuillères à café': ['càc', 1], 'c à c': ['càc', 1], 'c. à c.': ['càc', 1],
  pincée: ['pincée', 1], pincee: ['pincée', 1], paquet: ['paquet', 1], sachet: ['sachet', 1], boîte: ['boîte', 1], boite: ['boîte', 1],
  gousse: ['gousse', 1], tranche: ['tranche', 1], botte: ['botte', 1], pot: ['pot', 1], verre: ['verre', 1], brin: ['brin', 1],
  // Recettes en anglais.
  tbsp: ['càs', 1], tablespoon: ['càs', 1], tsp: ['càc', 1], teaspoon: ['càc', 1], cup: ['cl', 24], lb: ['g', 454], pound: ['g', 454],
  poignée: ['poignée', 1], noisette: ['noisette', 1], bouquet: ['bouquet', 1], brique: ['brique', 1], morceau: ['morceau', 1], feuille: ['feuille', 1],
  pinch: ['pincée', 1], clove: ['gousse', 1], slice: ['tranche', 1], can: ['boîte', 1], bunch: ['botte', 1],
};
// « oz » est un poids (225 g de poulet), sauf pour un liquide ; « cup » est un volume, plus parlant en grammes pour ces aliments secs.
const LIQUIDE = /\b(jus|sirop|lait|crème|eau|huile|sauce|vin|vinaigre|bouillon|rhum|vodka|gin|tequila|bière|café|thé)(?![\p{L}])/iu;
const G_PAR_CUP: [RegExp, number][] = [[/^farine/i, 125], [/^sucre glace/i, 120], [/^sucre/i, 200], [/^riz/i, 185], [/^beurre(?! de)/i, 225], [/^flocons? d.avoine/i, 90], [/^(parmesan|cheddar|mozzarella|emmental|gruyère)/i, 110], [/^pépites de chocolat/i, 170]];
const esc = (u: string) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT_RE = new RegExp(
  '^(' + Object.keys(UNITS).sort((a, b) => b.length - a.length).map(esc).join('|') + ')(s|x)?(?![\\p{L}])\\.?\\s*',
  'iu',
);
const NUM_RE = /^(\d+\/\d+|\d+(?:[.,]\d+)?|½|¼|¾)(?:\s*(?:-|à)\s*(\d+(?:[.,]\d+)?))?\s*/;
const FRAC: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

function toNum(s: string): number {
  if (FRAC[s] !== undefined) return FRAC[s];
  if (s.includes('/')) {
    const [a, b] = s.split('/').map(Number);
    return b ? a / b : 0;
  }
  return parseFloat(s.replace(',', '.'));
}

export function parseLine(raw: string, pour = 1): Ingredient | null {
  let line = raw.trim().replace(/^[-•*·–—]+\s*/, '');
  if (!line) return null;
  // « le jus d'un demi citron » → « 1/2 citron » : on achète le citron, pas le jus.
  const jus = line.match(/^(?:le\s+)?jus\s+(?:d['’]\s*|de\s+)(.+)$/i);
  if (jus) line = jus[1].replace(/^(?:une?\s+)?demie?\b/i, '1/2').replace(/^une?\b/i, '1');
  // « dilué dans 400 ml d'eau » : une consigne, pas un ingrédient à acheter.
  line = line.replace(/\s*,?\s+dilu[ée]e?s?\s+dans\b.*$/i, '');
  let qty = 0;
  let unit = '';
  let mesure = '';
  const m = line.match(NUM_RE);
  if (m) {
    qty = toNum(m[1]);
    if (m[2]) qty = (qty + toNum(m[2])) / 2; // « 2-3 » → 2,5
    line = line.slice(m[0].length);
    // « 1 ½ » ou « 1 1/2 » : on ajoute la fraction.
    const f = !m[2] && /^\d+$/.test(m[1]) && line.match(/^(½|¼|¾|\d\/\d)\s*/);
    if (f) {
      qty += toNum(f[1]);
      line = line.slice(f[0].length);
    }
    // « c-à-c », « c.à.s », « c. à soupe » → càc / càs.
    line = line.replace(/^c[\s.\-]*[àa][\s.\-]*(s(?:oupe)?|c(?:af[ée])?)(?![\p{L}])\.?/iu, (_, x: string) => (x[0].toLowerCase() === 's' ? 'càs' : 'càc'));
    // « 1 grosse cuillère à soupe » : l'adjectif saute devant une unité, pas devant l'aliment (« 2 grosses tomates »).
    const sansAdj = line.replace(/^(?:grosses?|petites?|bonnes?|belles?)\s+/i, '');
    if (sansAdj !== line && UNIT_RE.test(sansAdj)) line = sansAdj;
    let u = line.match(UNIT_RE);
    // « 2 noisettes » : sans rien derrière, c'est l'aliment, pas l'unité.
    if (u && !line.slice(u[0].length).replace(/^(?:de|des|d['’])\s*/i, '').trim()) u = null;
    if (u) {
      mesure = u[1].toLowerCase();
      const [base, factor] = UNITS[mesure];
      unit = base;
      qty *= factor;
      line = line.slice(u[0].length);
    } else {
      unit = 'pièce';
    }
  }
  const brut = line.replace(/^(?:(?:de|des)\s+|d['’]\s*)/i, '').trim();
  const name = traduire(brut) ?? orthographe(brut);
  if (!name) return null;
  if (mesure === 'oz' && LIQUIDE.test(name)) [qty, unit] = [(qty / 28) * 3, 'cl'];
  const cup = mesure === 'cup' && G_PAR_CUP.find(([re]) => re.test(name));
  if (cup) [qty, unit] = [(qty / 24) * cup[1], 'g'];
  return { name, qty: qty / (pour || 1), unit };
}

// Accents oubliés dans les légendes (« echalote », « creme fraiche ») : corrigés mot par mot avec le dictionnaire,
// la majuscule gardée. Un mot inconnu ou douteux reste tel quel.
export function orthographe(nom: string): string {
  return nom.replace(/\p{L}+/gu, (w) => {
    const bon = accentue(w);
    if (!bon) return w;
    return w[0] === w[0].toUpperCase() ? bon[0].toUpperCase() + bon.slice(1) : bon;
  });
}

// Sépare sur retour à la ligne ou virgule, SAUF virgule décimale (« 1,5 kg ») et virgule entre parenthèses
// (« viande hachée (porc, bœuf ou poulet) »).
export function parseIngredients(text: string, pour = 1): Ingredient[] {
  return text
    .split(/\n|,(?!\d)(?![^(]*\))/)
    .map((s) => parseLine(s, pour))
    .filter((x): x is Ingredient => x !== null);
}

// Plus que ça par personne, c'est sûrement une faute de frappe (« 500 càs de sel », « 3 kg de poivre »).
const MAX_PAR_PERSONNE: Record<string, number> = { g: 2500, cl: 300, càs: 10, càc: 15, pincée: 5, gousse: 5, tranche: 10 };
const MAX_BASIQUE: Record<string, number> = { g: 30, càs: 3, càc: 5 }; // sel, poivre, huile…

// À vérifier (orange) : quantité bizarre, ou « 1,5 patates » (nombre sans unité sur un aliment qui ne se compte pas).
export function aVerifier(ing: Ingredient, pour = 1): boolean {
  const max = (infoAliment(ing.name)?.basique ? MAX_BASIQUE : MAX_PAR_PERSONNE)[ing.unit] ?? MAX_PAR_PERSONNE[ing.unit];
  if (max && ing.qty > max) return true;
  if (ing.unit !== 'pièce') return false;
  const info = infoAliment(ing.name);
  if (info) return !info.compte;
  return !Number.isInteger(Math.round(ing.qty * pour * 1000) / 1000);
}
