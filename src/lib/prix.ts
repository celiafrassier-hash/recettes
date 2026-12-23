import { infoAliment, nomExact } from './aliments';
import type { Ligne } from './courses';
import type { Ingredient } from './ingredients';
import { ESTIMES, RELEVES } from './prix-liste';
import { norm } from './texte';
import type { Ticket } from './tickets';

type Prix = { kilo: number; paquet: number };
const lire = (texte: string): [string, Prix][] => texte.split(/[;\n]/).map((l) => {
  const [nom, kilo, paquet] = l.split('|');
  return [norm(nom), { kilo: Number(kilo), paquet: Number(paquet ?? 0) }];
});
export const PRIX = new Map([...lire(ESTIMES), ...lire(RELEVES)]);

// Plat tout prêt : le prix de la famille de son aliment principal, estimé à la main.
const FAMILLES = new Map(lire('légume|3.5;salade|8;herbe|50|25;fruit|4;viande|17;volaille|13;poisson|22;fruits de mer|20;laitier|5|250;fromage|15|200;pâtes|4|500;riz|4.4|500;céréale|4|500;surgelé|5|600;végétal|9|200;pâte à tarte|6|230;alcool|9|750;boisson|2|1000;épice|44|42'));

const prixDe = (nom: string): Prix | undefined => {
  const info = infoAliment(nom);
  return PRIX.get(norm(nom)) ?? PRIX.get(norm(info?.nom ?? '')) ?? FAMILLES.get(norm(info?.famille ?? ''));
};

// Poids (g) d'une unité qui n'est pas déjà un poids.
const GRAMMES: Record<string, number> = { cl: 10, càs: 15, càc: 5, pincée: 0, gousse: 5, tranche: 30, boîte: 400, brique: 200, pot: 150, paquet: 250, sachet: 100, verre: 200, botte: 100, bouquet: 50, brin: 1, feuille: 1, poignée: 30, noisette: 10, morceau: 30 };
const CONTENANTS = ['boîte', 'brique', 'pot', 'paquet', 'sachet', 'botte', 'bouquet'];
function grammes(nom: string, qty: number, unit: string, paquet = 0): number {
  if (unit === 'g') return qty;
  if (unit === 'pièce') return qty * (infoAliment(nom)?.poids || paquet || 100);
  return qty * (CONTENANTS.includes(unit) && paquet ? paquet : GRAMMES[unit] ?? 0);
}

// Ce que coûte à peu près une personne, en ne comptant que ce qui est utilisé ; null = pas d'ingrédients, on ne sait pas.
export function prixParPersonne(ing: Ingredient[]): number | null {
  if (!ing.length) return null;
  return ing.reduce((somme, i) => {
    if (infoAliment(i.name)?.basique) return somme;
    const prix = prixDe(i.name) ?? { kilo: 8, paquet: 0 };
    return somme + (grammes(i.name, i.qty, i.unit, prix.paquet) * prix.kilo) / 1000;
  }, 0);
}

export const niveauPrix = (p: number) => (p < 2 ? '€' : p < 4 ? '€€' : '€€€');

// Prix de la liste, en comptant ce qu'on achète : le pot de crème entier, une seule fois si deux plats se le partagent.
export function estimer(lignes: Pick<Ligne, 'name' | 'qty' | 'unit'>[]): { total: number; sansPrix: string[] } {
  const achats = new Map<string, { prix: Prix; g: number }>();
  const sansPrix = new Set<string>();
  for (const l of lignes) {
    const prix = prixDe(l.name);
    if (!prix) { sansPrix.add(l.name); continue; }
    const cle = norm(nomExact(l.name) ?? l.name);
    const g = l.qty ? grammes(l.name, l.qty, l.unit, prix.paquet) : prix.paquet || infoAliment(l.name)?.poids || 200; // ajouté sans quantité
    achats.set(cle, { prix, g: (achats.get(cle)?.g ?? 0) + g });
  }
  let total = 0;
  for (const { prix, g } of achats.values()) {
    // 210 g pour un pot de 200 : un pot suffit.
    const achete = prix.paquet ? Math.max(1, Math.ceil(g / prix.paquet - 0.1)) * prix.paquet : g;
    total += (achete * prix.kilo) / 1000;
  }
  return { total, sansPrix: [...sansPrix] };
}

// « 55 à 75 € » : l'écart habituel entre l'estimation et le vrai prix est d'environ 15 %.
export function fourchette(total: number): [number, number] {
  const pas = total < 20 ? 1 : 5;
  const bas = Math.floor((total * 0.85) / pas) * pas;
  return [bas, Math.max(bas + pas, Math.ceil((total * 1.15) / pas) * pas)];
}

// Magasin habituel, d'après les tickets « toute ma liste » : ce qu'on y paie par rapport à l'estimation.
// Deux tickets fictifs « pile l'estimation » dans la moyenne : un seul ticket bizarre ne change pas tout.
export function reglageMagasin(tickets: Ticket[]): { magasin: string; coef: number; nombre: number } | null {
  const utiles = tickets.filter((t) => t.estime).sort((a, b) => b.jour.localeCompare(a.jour));
  const par = new Map<string, Ticket[]>();
  for (const t of utiles) par.set(norm(t.magasin), [...(par.get(norm(t.magasin)) ?? []), t]);
  const siens = [...par.values()].sort((a, b) => b.length - a.length)[0]; // à égalité, le plus récent
  if (!siens) return null;
  const rapports = siens.map((t) => Math.min(2, Math.max(0.5, t.total / t.estime!)));
  return { magasin: siens[0].magasin, nombre: siens.length, coef: (rapports.reduce((a, b) => a + b, 0) + 2) / (siens.length + 2) };
}
