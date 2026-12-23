import { describe, expect, it } from 'vitest';
import { parseIngredients } from '../src/lib/ingredients';
import { niveauPrix, prixParPersonne } from '../src/lib/prix';
import { dansSemaine, lireMontant, parMois, somme, type Ticket } from '../src/lib/tickets';

const t = (jour: string, total: number): Ticket => ({ id: jour + total, magasin: 'Lidl', total, jour, photo: '' });
const niveau = (texte: string, pour: number) => niveauPrix(prixParPersonne(parseIngredients(texte, pour))!);

describe('tickets', () => {
  it('lit un montant écrit à la main', () => {
    expect(['42,50', '42.5 €', '1 042,30', '12'].map(lireMontant)).toEqual([42.5, 42.5, 1042.3, 12]);
    expect(['', '0', 'abc', '-5', '1,2,3', '12,345'].map(lireMontant)).toEqual([null, null, null, null, null, null]);
  });
  it('compte la semaine du lundi au dimanche', () => {
    const l = [t('2026-12-20', 1), t('2026-12-21', 0.1), t('2026-12-27', 0.2), t('2026-12-28', 5)];
    expect(somme(dansSemaine(l, new Date(2026, 11, 21, 12)))).toBe(0.3);
  });
  it('range par mois, le plus récent d’abord', () => {
    expect(parMois([t('2026-11-30', 1), t('2026-12-02', 2), t('2026-12-09', 3)]).map((m) => [m.mois, m.tickets.map((x) => x.total)])).toEqual([['2026-12', [3, 2]], ['2026-11', [1]]]);
  });
});

describe('repères €', () => {
  it('du moins cher au plus cher', () => {
    expect(niveau('400 g pâtes, 400 g tomates concassées, 1 oignon', 4)).toBe('€');
    expect(niveau('600 g blanc de poulet, 20 cl crème, 300 g riz', 4)).toBe('€€');
    expect(niveau('600 g saumon, 500 g courgettes, 20 cl crème', 4)).toBe('€€€');
  });
  it('sans ingrédients : on ne sait pas ; sel et poivre ne comptent pas', () => {
    expect(prixParPersonne([])).toBeNull();
    expect(prixParPersonne(parseIngredients('10 g sel'))).toBe(0);
  });
});
