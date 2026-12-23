import { describe, expect, it } from 'vitest';
import { parseIngredients } from '../src/lib/ingredients';
import { nomExact } from '../src/lib/aliments';
import { norm } from '../src/lib/texte';
import { estimer, fourchette, niveauPrix, PRIX, prixParPersonne, reglageMagasin } from '../src/lib/prix';
import { lireMontant, parMois, somme, type Ticket } from '../src/lib/tickets';

const t = (jour: string, total: number): Ticket => ({ id: jour + total, magasin: 'Lidl', total, jour, photo: '' });
const niveau = (texte: string, pour: number) => niveauPrix(prixParPersonne(parseIngredients(texte, pour))!);

describe('tickets', () => {
  it('lit un montant écrit à la main', () => {
    expect(['42,50', '42.5 €', '1 042,30', '12'].map(lireMontant)).toEqual([42.5, 42.5, 1042.3, 12]);
    expect(['', '0', 'abc', '-5', '1,2,3', '12,345'].map(lireMontant)).toEqual([null, null, null, null, null, null]);
  });
  it('additionne au centime', () => expect(somme([t('2026-12-21', 0.1), t('2026-12-27', 0.2)])).toBe(0.3));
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

describe('estimation de la liste', () => {
  const prix = (texte: string) => Math.round(estimer(parseIngredients(texte)).total * 100) / 100;
  it('les 1 345 aliments du dictionnaire ont un prix valable (plus deux noms cherchés tels quels)', () => {
    expect(PRIX.size).toBe(1347);
    expect([...PRIX.values()].every((p) => p.kilo > 0 && p.paquet >= 0)).toBe(true);
    // macaroni et cookie : aussi rangés sous « pâtes » et « biscuit » dans le dictionnaire.
    expect([...PRIX.keys()].filter((k) => norm(nomExact(k) ?? '') !== k).sort()).toEqual(['cookie', 'couli de tomate', 'levure', 'macaroni']);
  });
  it('compte le pot entier, et un seul pour deux plats', () => {
    expect(prix('5 cl crème')).toBe(1.72);
    expect(prix('10 cl crème, 100 g crème')).toBe(1.72);
    expect(prix('30 cl crème')).toBe(3.44);
  });
  it('au poids : la quantité ; œufs par 6', () => {
    expect(prix('500 g carottes')).toBe(0.95);
    expect(prix('2 œufs')).toBe(1.39);
  });
  it('article inconnu : signalé, pas compté', () => expect(estimer(parseIngredients('1 éponge, 1 kg carottes'))).toEqual({ total: 1.89, sansPrix: ['éponge'] }));
  it('fourchette', () => {
    expect(fourchette(64)).toEqual([50, 75]);
    expect(fourchette(0.5)).toEqual([0, 1]);
  });
  it('se règle peu à peu sur le magasin habituel', () => {
    const lidl = (jour: string) => ({ ...t(jour, 60), estime: 80 });
    expect(reglageMagasin([t('2026-12-01', 60)])).toBeNull();
    expect(reglageMagasin([lidl('2026-12-01')])!.coef).toBeCloseTo(0.917, 2);
    const r = reglageMagasin([lidl('2026-12-01'), lidl('2026-12-08'), lidl('2026-12-15'), lidl('2026-12-22'), { ...t('2026-12-23', 90), magasin: 'Monoprix', estime: 80 }])!;
    expect([r.magasin, r.nombre, Math.round(r.coef * 100)]).toEqual(['Lidl', 4, 83]);
  });
});
