import { infoAliment } from './aliments';
import type { Ingredient } from './ingredients';
import { norm } from './texte';

// Prix au kilo ou au litre, pour situer un plat (€, €€, €€€), jamais pour annoncer un total.
// 1re liste : prix du milieu relevés en France depuis octobre 2025 (Open Prices, licence ODbL). 2e liste : estimés à la main.
const PRIX: Record<string, number> = Object.fromEntries(Object.entries({
  carotte: 2, oignon: 1.8, 'pomme de terre': 2, tomate: 4.3, courgette: 2.4, poireau: 2.8, brocoli: 4, banane: 2, pomme: 3, citron: 4.5, avocat: 7,
  'blanc de poulet': 16, 'viande hachée': 19, saumon: 30, lardons: 11, jambon: 16.5, œuf: 4, crème: 6.6, 'crème fraîche': 6.6, lait: 2, beurre: 12,
  mozzarella: 9.5, feta: 17, yaourt: 5, pâtes: 4.8, riz: 4.4, lentilles: 4, 'pois chiche': 4, 'tomates concassées': 3.4, 'lait de coco': 4, farine: 1.9, 'thon en boîte': 19,

  poulet: 11, steak: 20, 'saumon fumé': 45, parmesan: 24, sucre: 1.7, pain: 4, bouillon: 15, ail: 8, 'petits pois surgelés': 3.5,
}).map(([nom, p]) => [norm(nom), p]));
// Aliment sans prix à lui : celui de sa famille, estimé à la main.
const FAMILLES: Record<string, number> = Object.fromEntries(Object.entries({
  légume: 3.5, salade: 8, herbe: 20, fruit: 4, viande: 17, volaille: 13, poisson: 22, 'fruits de mer': 20, laitier: 5, fromage: 15, pâtes: 4.8, riz: 4.4,
  céréale: 4, surgelé: 7, végétal: 9, 'pâte à tarte': 6, alcool: 9, boisson: 2, épice: 0,
}).map(([nom, p]) => [norm(nom), p]));
const AUTRE = 8;

// Poids (g) d'une unité qui n'est pas déjà un poids.
const GRAMMES: Record<string, number> = { cl: 10, càs: 15, càc: 5, pincée: 0, gousse: 5, tranche: 30, boîte: 400, brique: 200, pot: 150, paquet: 250, sachet: 100, verre: 200, botte: 100, bouquet: 50, brin: 1, feuille: 1, poignée: 30, noisette: 10, morceau: 30 };

// Ce que coûte à peu près une personne ; null = pas d'ingrédients, on ne sait pas.
export function prixParPersonne(ing: Ingredient[]): number | null {
  if (!ing.length) return null;
  return ing.reduce((somme, i) => {
    const info = infoAliment(i.name);
    if (info?.basique) return somme;
    const g = i.unit === 'g' ? 1 : i.unit === 'pièce' ? info?.poids || 100 : GRAMMES[i.unit] ?? 0;
    const prix = PRIX[norm(info?.nom ?? i.name)] ?? FAMILLES[norm(info?.famille ?? '')] ?? AUTRE;
    return somme + (i.qty * g * prix) / 1000;
  }, 0);
}

// shortcut: repères provisoires ; à recaler avec les tickets quand Popote saura les lire.
export const niveauPrix = (p: number) => (p < 2 ? '€' : p < 4 ? '€€' : '€€€');
