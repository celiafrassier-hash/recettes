import { describe, expect, it } from 'vitest';
import { aVerifier, parseIngredients, parseLine } from '../src/lib/ingredients';

describe('découpage des ingrédients', () => {
  it('virgule décimale et kg', () => {
    expect(parseLine('1,5 kg patates')).toEqual({ name: 'patates', qty: 1500, unit: 'g' });
  });
  it('sépare sur virgule mais pas dans « 1,5 »', () => {
    expect(parseIngredients('1,5 kg patates, 20 cl crème, gruyère').map((i) => i.name)).toEqual(['patates', 'crème', 'gruyère']);
  });
  it('fractions et fourchettes', () => {
    expect(parseLine('½ citron')?.qty).toBe(0.5);
    expect(parseLine('1/2 citron')?.qty).toBe(0.5);
    expect(parseLine('2-3 tomates')?.qty).toBe(2.5);
  });
  it('cuillères, pincée, gousse', () => {
    expect(parseLine("2 c. à soupe d'huile")).toEqual({ name: 'huile', qty: 2, unit: 'càs' });
    expect(parseLine('1 c. à café de curry')).toEqual({ name: 'curry', qty: 1, unit: 'càc' });
    expect(parseLine('1 pincée de sel')).toEqual({ name: 'sel', qty: 1, unit: 'pincée' });
    expect(parseLine("2 gousses d'ail")).toEqual({ name: 'ail', qty: 2, unit: 'gousse' });
  });
  it('sans quantité', () => {
    expect(parseLine('sel')).toEqual({ name: 'sel', qty: 0, unit: '' });
  });
  it('marque gardée dans le nom', () => {
    expect(parseLine('10 cl lait de coco Aroy-D')).toEqual({ name: 'lait de coco Aroy-D', qty: 10, unit: 'cl' });
  });
  it('copié-collé : « de », sans espace, puces', () => {
    expect(parseLine('20 cl de crème')).toEqual({ name: 'crème', qty: 20, unit: 'cl' });
    expect(parseLine('200g farine')).toEqual({ name: 'farine', qty: 200, unit: 'g' });
    expect(parseLine('- 2 œufs')).toEqual({ name: 'œufs', qty: 2, unit: 'pièce' });
    expect(parseLine('• sel')).toEqual({ name: 'sel', qty: 0, unit: '' });
  });
  it("une unité n'avale pas le début d'un mot (« 2 grosses tomates »)", () => {
    expect(parseLine('2 grosses tomates')).toEqual({ name: 'grosses tomates', qty: 2, unit: 'pièce' });
  });
  it('ramène à 1 personne', () => {
    expect(parseIngredients('400 g crevettes', 4)[0].qty).toBe(100);
  });
  it('alerte orange : nombre sans unité sur un aliment qui ne se compte pas', () => {
    expect(aVerifier(parseLine('1,5 farine')!)).toBe(true);
    expect(aVerifier(parseLine('2 œufs')!)).toBe(false);
    expect(aVerifier(parseLine('1,5 kg patates')!)).toBe(false);
  });
});

describe('dictionnaire à l’import', () => {
  it('traduit l’anglais, garde le français', () => {
    expect(parseLine('2 tbsp maple syrup')).toEqual({ name: "sirop d'érable", qty: 2, unit: 'càs' });
    expect(parseLine('1 cup of flour')).toEqual({ name: 'farine', qty: 125, unit: 'g' });
    expect(parseLine('8 oz chicken')).toMatchObject({ qty: 224, unit: 'g' });
    expect(parseLine('2 fl oz milk')).toMatchObject({ qty: 6, unit: 'cl' });
    expect(parseLine('1 cup milk')).toMatchObject({ qty: 24, unit: 'cl' });
    expect(parseLine('juice of 1 lime')?.name).toBe('juice of 1 lime'); // forme non reconnue : laissée telle quelle
    expect(parseLine('1 oz fresh lime juice')?.name).toBe('jus de citron vert');
    expect(parseLine('2 large ripe avocados')).toEqual({ name: 'avocat', qty: 2, unit: 'pièce' });
    expect(parseLine('125 g mozzarella')?.name).toBe('mozzarella');
  });
  it('accents du dictionnaire, sans abîmer les mots déjà justes', () => {
    expect(parseLine('1 sachet de sucre vanille')?.name).toBe('sucre vanille');
    expect(parseLine('200 g de champignons emincés')?.name).toBe('champignons émincés');
    expect(parseLine('1 peche')?.name).toBe('pêche');
  });
  it('quantité bizarre en orange', () => {
    expect(aVerifier(parseLine('500 càs sel')!)).toBe(true);
    expect(aVerifier(parseLine('1 càc sel')!)).toBe(false);
  });
});

describe('unités du quotidien', () => {
  it('poignée, noisette, grosse cuillère ; « 2 noisettes » reste l’aliment', () => {
    expect(parseLine('1 poignée d’épinards frais')).toEqual({ name: 'épinards frais', qty: 1, unit: 'poignée' });
    expect(parseLine('1 noisette de beurre')).toEqual({ name: 'beurre', qty: 1, unit: 'noisette' });
    expect(parseLine('1 grosse cuillère à soupe de crème fraîche')).toEqual({ name: 'crème fraîche', qty: 1, unit: 'càs' });
    expect(parseLine('2 noisettes')).toEqual({ name: 'noisettes', qty: 2, unit: 'pièce' });
    expect(parseLine("stracciatella ou 1 burrata (la mienne m’a coûté 2 €)")?.name).toContain('m’a coûté');
    expect(parseLine('1 càs sésame')?.name).toBe('sésame');
  });
});
