import { useEffect, useRef } from 'react';

// Bouton « retour » du téléphone : il ferme ce qui est ouvert au lieu de quitter Popote.
// Une étape d'historique par feuille ou page ouverte ; `pile` = ce qui est ouvert, le dessus en dernier.
type Ouvert = { fermer: () => unknown };
const pile: Ouvert[] = [];
let etapes: number = history.state?.popote ?? 0;
let recule = false; // retour demandé par Popote (feuille fermée avec sa croix), pas par le téléphone
let prevu: ReturnType<typeof setTimeout>;
history.scrollRestoration = 'manual'; // sinon la page saute quand on enlève une étape

// Après coup : une feuille qui en remplace une autre garde la même étape.
function accorder() {
  clearTimeout(prevu);
  prevu = setTimeout(() => {
    if (recule) return;
    while (etapes < pile.length) history.pushState({ popote: ++etapes }, '');
    if (etapes > pile.length) {
      recule = true;
      history.go(pile.length - etapes);
    }
  });
}

addEventListener('popstate', (e) => {
  const avant = etapes;
  etapes = e.state?.popote ?? 0;
  if (recule) recule = false;
  else if (etapes < avant) {
    const dessus = pile.pop();
    if (dessus?.fermer() === false) pile.push(dessus); // « Continuer à écrire »
  }
  accorder();
});

export const rienOuvert = () => !pile.length;

// `fermer` renvoie false si la feuille reste ouverte.
export function useRetour(fermer: () => unknown, ouvert = true) {
  const f = useRef(fermer);
  f.current = fermer;
  useEffect(() => {
    if (!ouvert) return;
    const moi = { fermer: () => f.current() };
    pile.push(moi);
    accorder();
    return () => {
      const i = pile.indexOf(moi);
      if (i >= 0) pile.splice(i, 1);
      accorder();
    };
  }, [ouvert]);
}

export const abandonner = () => confirm('Fermer sans enregistrer ? Ce que tu as écrit sera perdu.');
