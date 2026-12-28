import { describe, expect, it } from 'vitest';
import type { Recette } from '../src/lib/carnet';
import { latin, parCategorie, titreCarnet } from '../src/lib/pdf';

const r = (nom: string, ...categories: string[]) => ({ nom, categories }) as Recette;
const noms = (l: Recette[]) => parCategorie(l).map(([c, x]) => [c, x.map((y) => y.nom)]);

describe('sommaire du PDF', () => {
  it('ordre des catégories de l’appli, puis les siennes, puis sans catégorie ; chaque recette une fois', () => {
    expect(noms([r('Tarte', 'Dessert'), r('Pain'), r('Curry', 'Poulet', 'Asiatique'), r('Éclair', 'Dessert'), r('Raclette', 'Hiver')]))
      .toEqual([['Poulet', ['Curry']], ['Dessert', ['Éclair', 'Tarte']], ['Hiver', ['Raclette']], ['Autres', ['Pain']]]);
  });
  it('emoji retiré sans laisser d’espace', () => expect(latin('Verse le curry 🥥. Sers !')).toBe('Verse le curry. Sers !'));
  it('titre selon le carnet choisi', () => {
    const t = (...p: string[]) => titreCarnet(p.map((prenom) => ({ prenom }))).join(' ');
    expect([t('Célia', 'Alice'), t('Célia'), t('Alice'), t('Élodie')]).toEqual(['Notre carnet de recettes', 'Le carnet de Célia', 'Le carnet d’Alice', 'Le carnet d’Élodie']);
  });
  it('aucune catégorie : un seul groupe « Recettes »', () => expect(noms([r('Pain')])).toEqual([['Recettes', ['Pain']]]));
});
