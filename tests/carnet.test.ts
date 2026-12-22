import { describe, expect, it } from 'vitest';
import { aCompleter, chercher, couleurDe, couleursSemaine, categoriesProposees, ressemblantes, deplacerVers, resume, toutesCategories, versTexte, type Recette } from '../src/lib/carnet';
import { parseIngredients } from '../src/lib/ingredients';

const r = (o: Partial<Recette>): Recette => ({
  id: 'x', type: 'main', nom: '', mots_cles: '', lien: null, cle_lien: null, portions: 1,
  ingredients: [], etapes: '', couleur: null, photo: null, categories: [], ajoutee_par: null, creee_le: '', ...o,
});

describe('chercher', () => {
  const carnet = [
    r({ id: '1', type: 'insta', nom: 'Ravioles ricotta', mots_cles: 'ravioles ricotta' }),
    r({ id: '2', nom: 'Gratin', ingredients: parseIngredients('1 kg pommes de terre, 20 cl crème'), categories: ['Légumes'] }),
    r({ id: '3', nom: 'Crêpes', categories: ['Dessert'] }),
  ];
  const ids = (l: Recette[]) => l.map((x) => x.id);

  it('pluriel, accents, majuscules', () => {
    expect(ids(chercher(carnet, 'raviole'))).toEqual(['1']);
    expect(ids(chercher(carnet, 'CREPE'))).toEqual(['3']);
  });
  it('cherche aussi dans les ingrédients', () => expect(ids(chercher(carnet, 'creme'))).toEqual(['2']));
  it('tous les mots doivent être trouvés', () => expect(ids(chercher(carnet, 'gratin crepe'))).toEqual([]));
  it('champ vide : tout', () => expect(chercher(carnet, '  ')).toHaveLength(3));
  it('filtre par catégorie', () => expect(ids(chercher(carnet, '', 'Dessert'))).toEqual(['3']));
});

describe('carte', () => {
  it('couleur stable, ou celle choisie', () => {
    expect(couleurDe({ id: 'abc', couleur: null })).toBe(couleurDe({ id: 'abc', couleur: null }));
    expect(couleurDe({ id: 'abc', couleur: '#000000' })).toBe('#000000');
  });
  it('résumé', () => {
    expect(resume(r({ type: 'insta' }))).toBe('Vidéo Insta · ingrédients à ajouter');
    expect(resume(r({ type: 'web', ingredients: parseIngredients('sel') }))).toBe('Site web · 1 ingrédient');
  });
});

describe('versTexte', () => {
  it('aller-retour pour 4 personnes', () => {
    const ing = parseIngredients('500 g ricotta, 2 œufs, sel', 4);
    const texte = versTexte(ing, 4);
    expect(texte).toBe('500 g ricotta\n2 œufs\nsel');
    expect(parseIngredients(texte, 4)).toEqual(ing);
  });
});

describe('photo', () => {
  it('réduite à 1000 px en gardant les proportions, jamais agrandie', async () => {
    const { taille } = await import('../src/lib/photo');
    expect(taille(4000, 3000)).toEqual({ l: 1000, h: 750 });
    expect(taille(3000, 4000)).toEqual({ l: 750, h: 1000 });
    expect(taille(800, 600)).toEqual({ l: 800, h: 600 });
  });
});

describe('ordre et catégories', () => {
  it('glisser une ligne vers le haut, le bas, sur place', () => {
    expect(deplacerVers(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(deplacerVers(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(deplacerVers(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
  it('catégories ajoutées à la main, après celles de base, sans doublon', () => {
    const l = toutesCategories([r({ categories: ['Apéro', 'Poulet'] }), r({ id: 'x', categories: ['Apéro', 'Batch'] })]);
    expect(l.slice(-2)).toEqual(['Apéro', 'Batch']);
    expect(l.filter((c) => c === 'Poulet')).toHaveLength(1);
    expect(toutesCategories([], ['Apéro', 'Poulet']).filter((c) => c === 'Apéro' || c === 'Poulet')).toEqual(['Poulet', 'Apéro']);
  });
});

describe('aCompleter', () => {
  it('ingrédients d’abord, puis étapes, sinon rien', () => {
    expect(aCompleter({ ingredients: [], etapes: '' })).toBe('ingredients');
    expect(aCompleter({ ingredients: parseIngredients('sel'), etapes: '  ' })).toBe('etapes');
    expect(aCompleter({ ingredients: parseIngredients('sel'), etapes: 'Saler.' })).toBeNull();
  });
});

describe('couleursSemaine', () => {
  it('même recette = même couleur, recettes différentes = couleurs différentes, jamais le beige', () => {
    const rs = Array.from({ length: 11 }, (_, i) => ({ id: `r${i}`, couleur: null }));
    const m = couleursSemaine([...rs, rs[0]]);
    expect(new Set(m.values()).size).toBe(11);
    expect([...m.values()]).not.toContain('#F6E7C8');
  });
});

describe('categoriesProposees', () => {
  const ing = (...n: string[]) => n.map((name) => ({ name, qty: 0, unit: '' }));
  it('lit les ingrédients et le nom', () => {
    expect(categoriesProposees({ nom: 'Poulet moutarde', ingredients: ing('blancs de poulet', 'moutarde', 'riz basmati') })).toEqual(['Poulet', 'Pâtes & riz']);
    expect(categoriesProposees({ nom: 'Gnocchi brocolis express', ingredients: ing('brocoli', 'farine', "jaune d'œuf") })).toEqual(['Pâtes & riz', 'Légumes', 'Végé']);
    expect(categoriesProposees({ nom: 'Crumble pomme/poire', ingredients: ing('pommes', 'beurre', 'farine', 'sucre') })).toEqual(['Dessert']);
    expect(categoriesProposees({ nom: 'Pâte fourrée saumon', ingredients: ing('pâte feuilletée', 'saumon') })).toEqual(['Poisson']);
    expect(categoriesProposees({ nom: 'Ramen', ingredients: [] })).toEqual(['Asiatique']);
  });
});

describe('ressemblantes', () => {
  const rs = [{ nom: 'Gnocchi brocolis lardons burrata' }, { nom: 'Poulet à la moutarde' }, { nom: 'Soupe de gnocchis' }];
  it('trouve les noms proches, pas les autres', () => {
    expect(ressemblantes(rs, 'gnocchi brocoli').map((r) => r.nom)).toEqual(['Gnocchi brocolis lardons burrata']);
    expect(ressemblantes(rs, 'Poulet moutarde miel').map((r) => r.nom)).toEqual(['Poulet à la moutarde']);
    expect(ressemblantes(rs, 'Gratin de patates')).toEqual([]);
  });
});
