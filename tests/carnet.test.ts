import { describe, expect, it } from 'vitest';
import { aCompleter, chercher, couleurDe, couleursSemaine, categoriesProposees, deSaisonDans, lignesEffacees, oubliesDans, sansNumero, ressemblantes, deplacerVers, depuisTexte, resume, toutesCategories, versTexte, type Recette } from '../src/lib/carnet';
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

describe('dictionnaire dans le carnet', () => {
  const ing = (...n: string[]) => n.map((name) => ({ name, qty: 0, unit: '' }));
  const r = (nom: string, ingredients: ReturnType<typeof ing>, etapes = '') => ({ id: nom, nom, mots_cles: '', ingredients, etapes, categories: [] }) as unknown as Recette;
  const rs = [r('Gratin', ing('patates', 'crème')), r('Dorade au four', ing('dorade', 'citron')), r('Wok', ing('blancs de poulet', 'nouilles'))];
  it('recherche : synonymes et familles', () => {
    expect(chercher(rs, 'pomme de terre').map((x) => x.nom)).toEqual(['Gratin']);
    expect(chercher(rs, 'pdt').map((x) => x.nom)).toEqual(['Gratin']);
    expect(chercher(rs, 'poisson').map((x) => x.nom)).toEqual(['Dorade au four']);
    expect(chercher(rs, 'viande').map((x) => x.nom)).toEqual(['Wok']);
  });
  it('catégories par famille', () => {
    expect(categoriesProposees({ nom: 'Au four', ingredients: ing('dorade', 'citron') })).toContain('Poisson');
    expect(categoriesProposees({ nom: 'Poêlée', ingredients: ing('courgette', 'aubergine', 'oignon') })).toEqual(['Légumes', 'Végé']);
    expect(categoriesProposees({ nom: 'Tarte', ingredients: ing('tomate', 'oignon', 'pâte brisée') })).not.toContain('Légumes');
  });
  it('saison par aliment', () => {
    expect(deSaisonDans({ ingredients: ing('poireaux', 'fraises', 'oignon') }, 12)).toEqual(['poireau']);
    expect(deSaisonDans({ ingredients: ing('poireaux', 'fraises') }, 6)).toEqual(['fraise']);
  });
  it('les étapes parlent aussi de…', () => {
    expect(oubliesDans({ nom: 'Gnocchis maison', ingredients: ing('farine'), etapes: 'Former les gnocchis, puis les cuire.' })).toEqual([]);
    const x = { nom: 'Pâtes au poulet', ingredients: ing('pâtes', 'crème liquide', 'blancs de poulet'), etapes: "Faire revenir l'ail dans le beurre et l'huile d'olive. Ajouter le poulet, puis la crème. Saler, poivrer, servir avec une noix de beurre." };
    expect(oubliesDans(x)).toEqual(['beurre', 'ail']);
  });
});

describe('sansNumero', () => {
  it('retire le numéro écrit par l’autrice', () => {
    expect(sansNumero('1/ découpez les légumes')).toBe('découpez les légumes');
    expect(sansNumero('2. Ajoutez la crème')).toBe('Ajoutez la crème');
    expect(sansNumero('Étape 3 : cuire')).toBe('cuire');
    expect(sansNumero('4) servir')).toBe('servir');
  });
  it('garde ce qui n’est pas un numéro', () => {
    expect(sansNumero('1/2 oignon émincé')).toBe('1/2 oignon émincé');
    expect(sansNumero('200 g de farine')).toBe('200 g de farine');
    expect(sansNumero('2 œufs battus')).toBe('2 œufs battus');
  });
});

describe('lignesEffacees', () => {
  it('garde les lignes effacées, pas celles corrigées', () => {
    const avant = 'Bienvenue dans mon épisode 1 !\nFaire revenir les oignons dans le beurre\nAjouter la crème';
    const apres = 'Faire revenir les oignons dans du beurre\nAjouter la crème';
    expect(lignesEffacees(avant, apres)).toEqual(['Bienvenue dans mon épisode 1 !']);
  });
});

describe('depuisTexte : ingrédients corrigés à la main', () => {
  const ing = parseIngredients('3 œufs\n1 oignon\n1240 g de farine\n2-3 carottes', 4);
  const total = (l: typeof ing, n: number) => l.map((i) => Math.round(i.qty * n * 100) / 100);
  it('rien changé : quantités exactes, quel que soit le nombre de personnes', () => {
    for (const p of [1, 2, 3, 4]) expect(total(depuisTexte(versTexte(ing, p), p, ing, p), 4)).toEqual([3, 1, 1240, 2.5]);
  });
  it('« ces quantités sont pour 2 » : même total, pour 2', () => expect(total(depuisTexte(versTexte(ing, 4), 2, ing, 4), 2)).toEqual([3, 1, 1240, 2.5]));
  it('une ligne changée, une ajoutée, une enlevée', () => {
    const l = depuisTexte('2 œufs\n1 oignon\n10 g sel, 2 citrons', 4, ing, 4);
    expect(l.map((i) => i.name)).toEqual(['œufs', 'oignon', 'sel', 'citrons']);
    expect(total(l, 4)).toEqual([2, 1, 10, 2]);
  });
  it('virgule dans le nom (site web) : reste un seul ingrédient', () => {
    const web = [{ name: 'farine, tamisée', qty: 50, unit: 'g' }];
    expect(depuisTexte('200 g farine, tamisée', 4, web, 4)).toEqual(web);
    expect(depuisTexte('400 g farine, tamisée', 4, web, 4)).toEqual([{ name: 'farine, tamisée', qty: 100, unit: 'g' }]);
  });
});
