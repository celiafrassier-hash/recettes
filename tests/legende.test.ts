import { describe, expect, it } from 'vitest';
import { decouper, estBlabla, legendeDe } from '../src/lib/legende';
import { parseLine } from '../src/lib/ingredients';

// Légendes inventées, au même format que de vrais posts Insta.
const AVEC_PUCES = `TARTINES AU SAUMON
Ingrédients :
\t•\t1 pavé de saumon (environ 150 g)
\t•\t1/2 avocat
\t•\tCiboulette
\t•\tPain de campagne

👉 Avec ces quantités, tu fais environ 4 tartines.

Cuisson : au four 10 minutes à 180°.

Servir avec un filet de citron.
#recette #facile`;

const SANS_PUCES = `PORRIDGE pomme cannelle 🍎
Publicité - avec @marque

INGRÉDIENTS (pour 2 portions) :
Base : 80 g Flocons d’avoine @marque , 2càs Graines de chia, 300ml Lait

Compotée : 1 pomme, 1càc cannelle

RECETTE :
Mélanger les flocons avec le lait et la chia.
Laisser reposer une nuit au frigo.
#porridge #mealprep`;

describe('legendeDe', () => {
  it('retire « likes, comments - compte on date: " » et décode le HTML', () => {
    const d = '1,835 likes, 10 comments - quelquun on March 3, 2026: &quot;BRICK AU THON\nIngr&#xe9;dients :\n\t&#x2022;\t1 bo&#xee;te de thon&quot;.';
    expect(legendeDe(d)).toBe('BRICK AU THON\nIngrédients :\n\t•\t1 boîte de thon');
  });
  it('laisse un texte sans en-tête tel quel', () => {
    expect(legendeDe('Juste une légende')).toBe('Juste une légende');
  });
});

describe('decouper', () => {
  it('liste à puces + « Cuisson : » sans titre « Étapes »', () => {
    const r = decouper(AVEC_PUCES);
    expect(r.portions).toBe(4);
    expect(r.ingredients.map((i) => i.name)).toEqual(['pavé de saumon (environ 150 g)', 'avocat', 'Ciboulette', 'Pain de campagne']);
    expect(r.ingredients[1]).toEqual({ name: 'avocat', qty: 0.5 / 4, unit: 'pièce' });
    // La phrase « Avec ces quantités… » n'est pas un ingrédient : elle part dans les étapes, comme le reste. Les #tags sont retirés.
    expect(r.etapes).toBe('Avec ces quantités, tu fais environ 4 tartines.\nau four 10 minutes à 180°.\nServir avec un filet de citron.');
  });

  it('titres en majuscules, sous-titres « Base : », portions, @comptes retirés, intro ignorée', () => {
    const r = decouper(SANS_PUCES);
    expect(r.portions).toBe(2);
    expect(r.ingredients).toEqual([
      { name: 'Flocons d’avoine', qty: 40, unit: 'g' },
      { name: 'Graines de chia', qty: 1, unit: 'càs' },
      { name: 'Lait', qty: 15, unit: 'cl' },
      { name: 'pomme', qty: 0.5, unit: 'pièce' },
      { name: 'cannelle', qty: 0.5, unit: 'càc' },
    ]);
    expect(r.etapes).toBe('Mélanger les flocons avec le lait et la chia.\nLaisser reposer une nuit au frigo.');
  });

  it('sans aucun titre : la légende va dans les étapes, sans le blabla', () => {
    const r = decouper('Mon plat préféré\nFaire revenir les oignons');
    expect(r.ingredients).toEqual([]);
    expect(r.etapes).toBe('Faire revenir les oignons');
  });

  it('blabla retiré, vraies étapes gardées', () => {
    const blabla = ['Du foie gras vegan pour Noël 🎄', 'Bienvenue dans l’épisode 1 de ma série de recettes pour les fêtes ✨',
      'Cette année, j’ai testé pour la première fois de faire mon propre foie gras grâce à la recette de @untel !', 'Alors, qui va se lancer cette année ? 🧑‍🎄',
      'Vous validez cette recette de truffade auvergnate ? ❤️‍🔥', 'Bon appétit !', 'Abonne-toi pour plus de recettes simples ! 💪', 'Je suis TROP FIÈRE du résultat 😍'];
    const etapes = ['La veille, faites tremper les noix dans un bol d’eau.', 'Faire revenir l’oignon et l’ail.', '1️⃣ Égoutter les sardines.',
      'Saumon : environ 17 minutes au airfryer à 200ºC.', 'Prépa : 5 min | Cuisson : 15 min', 'CONSERVATION : On emballe, on met au congélateur.',
      'Pour la sauce :', 'Avec ces quantités, tu fais environ 4 tartines.', 'blend 1/3 cup blueberries with water', 'Servir bien frais.', 'Piquer les morceaux sur des brochettes.', 'Retirer le poulet', '1️⃣ Les gnocchis croustillants',
      'Option : un peu de stracciatella.', 'C’est prêt ! Je le sers avec du riz', 'Lorsque les gnocchi remontent à la surface, ils sont cuits'];
    for (const l of blabla) expect(estBlabla(l), l).toBe(true);
    for (const l of etapes) expect(estBlabla(l), l).toBe(false);
  });

  it('phrases d’Insta et avis retirés même avec un verbe de cuisine ou une durée, étapes gardées', () => {
    const blabla = ['Ajoute ce post à tes favoris', 'N’hésite pas à me mettre un commentaire si tu la fais', 'Mets un like ❤️', 'Laissez-moi vos avis en commentaire !',
      'Partage la recette avec tes copines', 'Partage à ta meilleure amie', 'Mon mari a adoré, on l’a mangé en 5 minutes', 'Une recette prête en 10 min, trop bonne', 'Code promo MARIE10 sur les poêles', 'Pose-moi tes questions en commentaire'];
    const etapes = ['Ajoute le fromage et dis-moi en commentaire si tu aimes', 'Ajoute les cœurs d’artichaut', 'Mettre un peu de sel', 'Laisse reposer 10 min', 'Enfourne 20 min, tu vas adorer',
      '10 min au four et tu te régales', 'Prêt en 10 min', 'Trop bon avec 50 g de feta', 'Mélange tout. Ajoute ce post à tes favoris !', 'Partager la pâte en 4', 'Repos : 1 h, les enfants adorent patienter au frigo'];
    for (const l of blabla) expect(estBlabla(l), l).toBe(true);
    for (const l of etapes) expect(estBlabla(l), l).toBe(false);
  });

  it('« Recette … » avant « Ingrédients » est un titre, pas des étapes', () => {
    const r = decouper('Recette rapide du soir\nIngrédients :\n- 2 oeufs\nPréparation :\nBattre les oeufs');
    expect(r.ingredients).toEqual([{ name: 'œufs', qty: 0.5, unit: 'pièce' }]);
    expect(r.etapes).toBe('Battre les oeufs');
  });
});

describe('decouper sans titre « Ingrédients »', () => {
  it('repère la liste grâce aux quantités, le reste va dans les étapes, sans l’intro du post', () => {
    const r = decouper(`CURRY DE POIS CHICHES 🍛
Pour 2 personnes
1 oignon
200 g de pois chiches
20 cl de lait de coco
Pour la sauce :
1 càs de curry
Sel, poivre
Faire revenir l'oignon dans un peu d'huile.
Ajouter le reste et laisser mijoter 10 min.
#curry`);
    expect(r.portions).toBe(2);
    expect(r.ingredients.map((i) => i.name)).toEqual(['oignon', 'pois chiches', 'lait de coco', 'curry', 'Sel', 'poivre']);
    expect(r.ingredients[1]).toEqual({ name: 'pois chiches', qty: 100, unit: 'g' });
    expect(r.etapes).toBe("Faire revenir l'oignon dans un peu d'huile.\nAjouter le reste et laisser mijoter 10 min.");
  });

  it('avec « Préparation : » seulement, les ingrédients du dessus ne sont plus perdus', () => {
    const r = decouper('Gâteau yaourt\n- 1 pot de yaourt\n- 3 oeufs\nPréparation :\n1. Mélanger le tout.\n2. Cuire 30 min.');
    expect(r.ingredients.map((i) => i.name)).toEqual(['yaourt', 'œufs']);
    expect(r.etapes).toBe('1. Mélanger le tout.\n2. Cuire 30 min.');
  });

  it('étapes numérotées et durées ne sont pas des ingrédients', () => {
    const r = decouper('Pâtes\n1. Cuire les pâtes\n2. Égoutter\n10 min de cuisson');
    expect(r.ingredients).toEqual([]);
  });

  it('« Les ingrédients pour 4 personnes : » et ses sous-titres ne vont pas dans les étapes', () => {
    const r = decouper(`Crumble pomme poire
Les ingrédients pour 4 personnes :
Les fruits :
2 pommes
2 poires
La pâte à crumble :
100 g de farine
75 g de beurre
Préchauffer le four à 180°C.
Couper les fruits en dés et les mettre dans un plat.`);
    expect(r.portions).toBe(4);
    expect(r.ingredients.map((i) => i.name)).toEqual(['pommes', 'poires', 'farine', 'beurre']);
    expect(r.etapes).toBe('Préchauffer le four à 180°C.\nCouper les fruits en dés et les mettre dans un plat.');
  });
});

describe('import : cas vus dans le vrai carnet (22/12/2026)', () => {
  it('virgule entre parenthèses, « de » collé, « c-à-c », « 1 ½ »', () => {
    const r = decouper(`Pad kra pao
Ingrédients :
200 g de viande hachée (porc, bœuf ou poulet)
20 g de\u00a0burrata
1 c-à-c de cannelle
1 ½ c. à soupe de sauce soja
1/2 c.à.c vanille`, 1);
    expect(r.ingredients).toEqual([
      { name: 'viande hachée (porc, bœuf ou poulet)', qty: 200, unit: 'g' },
      { name: 'burrata', qty: 20, unit: 'g' },
      { name: 'cannelle', qty: 1, unit: 'càc' },
      { name: 'sauce soja', qty: 1.5, unit: 'càs' },
      { name: 'vanille', qty: 0.5, unit: 'càc' },
    ]);
  });

  it('commentaires finis par un émoji et « Et beaucoup de love. » ne sont pas des ingrédients', () => {
    const r = decouper(`Orzo
Ingrédients :
150 g d'orzo
Une recette crémeuse, réconfortante et gourmande, sans exploser le budget ! 😍💸
Et beaucoup de love 💞.`);
    expect(r.ingredients.map((i) => i.name)).toEqual(['orzo']);
  });

  it('liste dès la 1re ligne, puis « La préparation : »', () => {
    const r = decouper(`220 ml d’eau tiède
1 sachet levure boulangère sèche
600 gr de farine
La préparation :
Mélanger le tout.`);
    expect(r.ingredients.map((i) => i.name)).toEqual(['eau tiède', 'levure boulangère sèche', 'farine']);
    expect(r.etapes).toBe('Mélanger le tout.');
  });
});

describe('couvertureEmbed', () => {
  it('prend la version 1080 px non recadrée, sinon l’image principale', async () => {
    const { couvertureEmbed } = await import('../src/lib/legende');
    const img = `<img class="EmbeddedMediaImage" alt="x" src="https://cdn/a.jpg?stp=dst-jpg_e15&amp;oh=1" srcset="https://cdn/a.jpg?stp=dst-jpg_e15&amp;oh=1 1320w,https://cdn/a.jpg?stp=dst-jpg_e35_p1080x1080&amp;oh=2 1080w,https://cdn/a.jpg?stp=c0.513.1320.1320a_dst-jpg_s1080x1080&amp;oh=3 1080w" />`;
    expect(couvertureEmbed(`<div>${img}</div>`)).toBe('https://cdn/a.jpg?stp=dst-jpg_e35_p1080x1080&oh=2');
    expect(couvertureEmbed('<img class="EmbeddedMediaImage" src="https://cdn/b.jpg?x=1&amp;y=2">')).toBe('https://cdn/b.jpg?x=1&y=2');
    expect(couvertureEmbed('<html>rien</html>')).toBeNull();
  });
});

describe('ingrédients : jus et consignes', () => {
  it('jus d’un demi citron → 1/2 citron ; « dilué dans » retiré', () => {
    expect(parseLine("Le jus d'un demi citron")).toEqual({ name: 'citron', qty: 0.5, unit: 'pièce' });
    expect(parseLine('2 oz maple syrup')).toEqual({ name: "sirop d'érable", qty: 6, unit: 'cl' });
    expect(parseLine('le jus de 1 citron vert')).toEqual({ name: 'citron vert', qty: 1, unit: 'pièce' });
    expect(parseLine("1 cube bouillon de poulet dilué dans 400ml d'eau")).toEqual({ name: 'cube bouillon de poulet', qty: 1, unit: 'pièce' });
  });
});

describe('orthographe des aliments', () => {
  it('remet les accents, garde la majuscule', () => {
    expect(parseLine('1 echalote')?.name).toBe('échalote');
    expect(parseLine("2 jaunes d'oeuf")?.name).toBe("jaunes d'œuf");
    expect(parseLine('20 cl de Creme fraiche')?.name).toBe('Crème fraîche');
    expect(parseLine('200 g de pates')?.name).toBe('pâtes');
  });
});
