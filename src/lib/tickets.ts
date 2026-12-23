import { cleSemaine } from './semaines';

// Ligne Supabase (supabase/maj-tickets.sql). `jour` au format AAAA-MM-JJ, `photo` = chemin dans le dossier privé « tickets ».
export type Ticket = { id: string; magasin: string; total: number; jour: string; photo: string };

export const euros = (n: number) => n.toLocaleString('fr-FR', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

// « 42,50 », « 42.5 € » → 42.5 ; null si ce n'est pas un montant.
export function lireMontant(texte: string): number | null {
  const t = texte.replace(/[\s€]/g, '').replace(',', '.');
  const n = /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : 0;
  return n > 0 && n < 10000 ? n : null;
}

// En centimes : sinon 0,10 + 0,20 ne fait pas 0,30.
export const somme = (tickets: Ticket[]) => tickets.reduce((s, t) => s + Math.round(t.total * 100), 0) / 100;

export function dansSemaine(tickets: Ticket[], lundi: Date): Ticket[] {
  const fin = new Date(lundi);
  fin.setDate(fin.getDate() + 7);
  return tickets.filter((t) => t.jour >= cleSemaine(lundi) && t.jour < cleSemaine(fin));
}

// Les tickets par mois, le plus récent d'abord.
export function parMois(tickets: Ticket[]): { mois: string; tickets: Ticket[] }[] {
  const tries = [...tickets].sort((a, b) => b.jour.localeCompare(a.jour));
  return [...new Set(tries.map((t) => t.jour.slice(0, 7)))].map((mois) => ({ mois, tickets: tries.filter((t) => t.jour.startsWith(mois)) }));
}
