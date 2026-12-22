import { describe, expect, it } from 'vitest';
import { colonnes, momentDe, reunir, toucher, type CaseLigne } from '../src/lib/menu';
import { couleursSemaine } from '../src/lib/carnet';

const c = (o: Partial<CaseLigne>): CaseLigne => ({ semaine: '2026-11-02', jour: 0, moment: 'midi', plat: 0, recette: 'r1', plaisir: false, personnes: 1, ...o });

describe('toucher un repas', () => {
  it('repas vide : premier plat', () => expect(toucher([], { recette: 'r1', personnes: 1 })).toEqual({ action: 'poser', plat: 0 }));
  it('retoucher avec le même choix : rien ne part', () => expect(toucher([c({ plat: 1 })], { recette: 'r1', personnes: 1 })).toEqual({ action: 'deja' }));
  it('autre recette : plat en plus (poulet + purée)', () => expect(toucher([c({})], { recette: 'r2', personnes: 1 })).toEqual({ action: 'poser', plat: 1 }));
  it('le numéro suivant ne réutilise pas un plat pris', () => expect(toucher([c({ plat: 2 })], { recette: 'r2', personnes: 1 })).toEqual({ action: 'poser', plat: 3 }));
  it('même recette pour 4 : remplacer ce plat', () => expect(toucher([c({})], { recette: 'r1', personnes: 4 })).toEqual({ action: 'poser', plat: 0 }));
  it('plaisir déjà là', () => expect(toucher([c({ recette: null, plaisir: true })], { recette: 'plaisir', personnes: 1 })).toEqual({ action: 'deja' }));
});

describe('réunir deux repas', () => {
  it('vers un repas vide : les plats changent juste de place', () =>
    expect(reunir([c({ note: 'sans riz' })], [], 3, 'soir')).toEqual([c({ jour: 3, moment: 'soir', note: 'sans riz' })]));
  it('crêpe glissée sur gyoza : les deux dans le même repas, notes bout à bout', () => {
    const r = reunir([c({ recette: 'crepe', note: '+ sucre' })], [c({ jour: 3, recette: 'gyoza', note: '+ sauce' })], 3, 'midi');
    expect(r.map((x) => [x.recette, x.plat, x.jour, x.note])).toEqual([['gyoza', 0, 3, '+ sauce, + sucre'], ['crepe', 1, 3, '+ sauce, + sucre']]);
  });
  it('la même recette des deux côtés ne se double pas', () => expect(reunir([c({})], [c({ jour: 3 })], 3, 'midi')).toHaveLength(1));
});

describe('repas sans recette', () => {
  it('un autre plat écrit à la main s’ajoute, le même est déjà là', () => {
    const repas = [c({ recette: null, plaisir: true, nom: 'haricots patates' })];
    expect(toucher(repas, { recette: 'plaisir', personnes: 1, nom: 'haricots patates' })).toEqual({ action: 'deja' });
    expect(toucher(repas, { recette: 'plaisir', personnes: 1, nom: 'salade' })).toEqual({ action: 'poser', plat: 1 });
    expect(toucher(repas, { recette: 'plaisir', personnes: 1 })).toEqual({ action: 'poser', plat: 1 });
  });
});

describe('couleurs de la semaine', () => {
  it('déplacer un repas ne change aucune couleur', () => {
    const a = { id: 'a', couleur: '#CFE3D4' }, b = { id: 'b', couleur: '#CFE3D4' }; // même couleur au carnet
    expect([...couleursSemaine([a, b])]).toEqual([...couleursSemaine([b, a])]);
  });
});

describe('colonnes du menu', () => {
  it('midi et soir seulement par défaut', () => expect(colonnes([], [])).toEqual(['midi', 'soir']));
  it('choisies, dans l’ordre de la journée', () => expect(colonnes([], ['gouter', 'matin'])).toEqual(['matin', 'midi', 'gouter', 'soir']));
  it('une colonne à soi va à la fin', () => expect(colonnes([], ['Encas', 'collation'])).toEqual(['collation', 'midi', 'soir', 'Encas']));
  it('un nom déjà connu ne se double pas', () => {
    expect(momentDe(' Gouter ', [])).toBe('gouter');
    expect(momentDe('encas', ['Encas'])).toBe('Encas');
    expect(momentDe('  Brunch  du  dimanche', [])).toBe('Brunch du dimanche');
  });
  it('un repas posé n’est jamais caché', () => expect(colonnes([c({ moment: 'gouter' })], [])).toEqual(['midi', 'gouter', 'soir']));
});
