import { describe, expect, it } from 'vitest';
import { contient, GOUTS_VIDES, reconnu, signaler, type Gouts, type Regime } from '../src/lib/gouts';
import { habiller } from '../src/lib/carnet';

const rec = (...noms: string[]) => ({ nom: 'Plat', ingredients: noms.map((name) => ({ name, qty: 1, unit: '' })) });
const reg = (id: Regime, ...noms: string[]) => signaler(rec(...noms), { ...GOUTS_VIDES, regimes: [id] }).regime;

describe('régimes', () => {
  it('végétarien', () => expect(reg('vegetarien', 'lardons', 'crevettes', 'œufs', 'crème', 'lardons végétaux', 'steak de soja', 'bouillon de volaille', 'bouillon de légumes', 'gélatine')).toEqual(['lardons', 'crevettes', 'bouillon de volaille', 'gélatine']));
  it('pescétarien', () => expect(reg('pescetarien', 'saumon', 'poulet', 'anchois')).toEqual(['poulet']));
  it('végan', () => expect(reg('vegan', 'œufs', 'beurre', 'lait de coco', "lait d'avoine", 'miel', 'parmesan', 'tomate', 'beurre de cacahuète')).toEqual(['œufs', 'beurre', 'miel', 'parmesan']));
  it('sans porc', () => expect(reg('sans-porc', 'jambon', 'jambon de dinde', 'chorizo', 'steak haché', 'pancetta', 'saindoux', 'chipolatas')).toEqual(['jambon', 'chorizo', 'pancetta', 'saindoux', 'chipolatas']));
  it('sans ingrédients : lit le nom', () => expect(signaler({ nom: 'Curry de porc', ingredients: [] }, { ...GOUTS_VIDES, regimes: ['sans-porc'] }).regime).toEqual(['Curry de porc']));
  it('sans réglage : rien', () => expect(signaler(rec('porc', 'œufs'), GOUTS_VIDES)).toEqual({ regime: [], evite: [] }));
});

describe('aliments écrits à la main', () => {
  it.each([['vin blanc sec', 'vin'], ['tomates cerises', 'tomate'], ['concentré de tomate', 'tomates'], ['blancs de poulet', 'poulet'], ['Épinards frais', 'epinard'], ['courgettes', 'legumes'], ['rhum', 'alcool'], ['bière blonde', 'bière'], ['mozzarella', 'produits laitiers'], ['kombuchette', 'kombuchette'], ['olives noires', 'olive']])('%s contient %s', (t, a) => expect(contient(t, a)).toBe(true));
  it.each([['pommes de terre', 'pomme'], ['vinaigre de vin', 'vin'], ["huile d'olive", 'olives'], ['noix de cajou', 'noix'], ['ail', 'aillet'], ['vinaigre de vin', 'alcool'], ['lait de coco', 'lait']])('%s ne contient pas %s', (t, a) => expect(contient(t, a)).toBe(false));
  it('régime et goûts séparés', () => {
    const g: Gouts = { ...GOUTS_VIDES, autre: { nom: 'Sans légumes', aliments: ['legumes'] }, evite: ['coriandre'] };
    expect(signaler(rec('carottes', 'coriandre fraîche', 'riz'), g)).toEqual({ regime: ['carottes'], evite: ['coriandre fraîche'] });
  });
  it('dit ce qu’elle reconnaît', () => {
    expect(reconnu('epinard')).toBe('Reconnu');
    expect(reconnu('legumes')).toContain('tous les légumes');
    expect(reconnu('patate')).toBe('Reconnu : pomme de terre');
    expect(reconnu('kombuchette')).toBe('');
  });
});

describe('membres', () => {
  it('deux initiales pareilles : deux lettres ; couleurs différentes', () => {
    const m = habiller([{ id: 'a', prenom: 'Celia', initiale: 'C' }, { id: 'b', prenom: 'Clara', initiale: 'C', couleur: '#8e1b1e' }, { id: 'c', prenom: 'Alice', initiale: 'A' }]);
    expect(m.map((x) => x.initiale)).toEqual(['Ce', 'Cl', 'A']);
    expect(new Set(m.map((x) => x.couleur)).size).toBe(3);
  });
});
