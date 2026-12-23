import { describe, expect, it } from 'vitest';
import { accentue, alimentsDans, infoAliment, rayonDe } from '../src/lib/aliments';

describe('rayons', () => {
  it('jambon cru, lardons : rayon viande, pas crèmerie', () => {
    expect(rayonDe('jambon cru')).toBe('po');
    expect(rayonDe('lardons fumés')).toBe('po');
    expect(rayonDe('crème fraîche')).toBe('cr');
  });
});

describe('grande liste (Ciqual)', () => {
  it('connaît les aliments moins courants, au bon rayon', () => {
    expect(['litchi', 'munster', 'pintade', 'farine de sarrasin', 'nems', 'eau evian'].map(rayonDe)).toEqual(['fl', 'cr', 'po', 'ep', 'su', 'ep']);
  });
  it('« pâtes » reste des pâtes, « al dente » n’est pas un poisson', () => {
    expect(infoAliment('pâtes al dente')?.nom).toBe('pâtes');
  });
  it('un mot piège dans un nom ne change pas l’aliment', () => {
    expect(infoAliment('cuillère à café de sel')?.nom).toBe('sel');
    expect(infoAliment('levure à gâteau')).toBeUndefined();
  });
  it('les gestes des étapes ne sont pas des aliments', () => {
    expect(alimentsDans('Plie la pâte dans une terrine, comme tout le monde.')).toEqual([]);
    expect(accentue('monde')).toBeUndefined();
  });
  it('un plat tout prêt se compte, sans poids inventé', () => {
    expect(infoAliment('cheesecake')).toMatchObject({ compte: true, poids: 0 });
  });
});
