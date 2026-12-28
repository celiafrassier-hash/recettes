import { useState } from 'react';
import { ChampIngredients } from './Ingredients';
import { abandonner, useRetour } from './Retour';
import { ZoneFautes } from './ZoneFautes';
import { categoriesProposees, ressemblantes, type Recette } from './lib/carnet';
import { parseIngredients } from './lib/ingredients';
import { cleLien } from './lib/liens';

export type Nouvelle = Pick<Recette, 'type' | 'nom' | 'mots_cles' | 'lien' | 'cle_lien' | 'portions' | 'ingredients' | 'etapes' | 'categories'>;
// Renvoie un message d'erreur, ou rien si c'est enregistré.
export type Ajouter = (r: Nouvelle) => Promise<string | void>;

type Props = { lienPartage?: string | null; recettes: Recette[]; ouvrir: (id: string) => void; ajouter: Ajouter; fermer: () => void };

export default function Ajout({ lienPartage, recettes, ouvrir, ajouter, fermer }: Props) {
  const [mode, setMode] = useState<'choix' | 'web' | 'main' | 'insta'>(lienPartage !== undefined ? 'insta' : 'choix');
  const [lien, setLien] = useState(lienPartage ?? '');
  const [nom, setNom] = useState('');
  const [ing, setIng] = useState('');
  const [pour, setPour] = useState(1);
  const [etapes, setEtapes] = useState('');
  const [cats, setCats] = useState<string[]>([]);
  // Recettes au nom proche : on prévient une fois, « Ajouter quand même » enregistre.
  const [proches, setProches] = useState<Recette[]>([]);
  const [erreur, setErreur] = useState('');
  const [attente, setAttente] = useState(false);

  const proposees = mode === 'main' ? [...new Set([...cats, ...categoriesProposees({ nom, ingredients: parseIngredients(ing) })])] : [];

  // En touchant à côté ou avec « retour » : on demande avant de perdre ce qui est écrit.
  const quitter = () => {
    if ((nom + ing + etapes + (mode === 'web' ? lien : '')).trim() && !abandonner()) return false;
    fermer();
  };
  useRetour(quitter);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const n = nom.trim();
    let r: Nouvelle;
    if (mode === 'main') {
      if (!n) return setErreur('Donne un nom au plat.');
      r = { type: 'main', nom: n, mots_cles: '', lien: null, cle_lien: null, portions: pour, ingredients: parseIngredients(ing, pour), etapes: etapes.trim(), categories: cats };
    } else {
      const l = lien.trim() && (/^https?:\/\//i.test(lien.trim()) ? lien.trim() : 'https://' + lien.trim());
      const cle = l ? cleLien(l) : null;
      if (!l || !cle || !/\.[a-z]{2,}/i.test(new URL(l).hostname)) return setErreur(mode === 'insta' ? 'Aucun lien trouvé dans le partage.' : 'Ce lien ne marche pas. Colle l’adresse de la page de la recette.');
      if (!n) return setErreur(mode === 'insta' ? 'Écris 2-3 mots pour la retrouver.' : 'Donne un nom au plat.');
      r = { type: mode === 'insta' ? 'insta' : 'web', nom: n, mots_cles: mode === 'insta' ? n : '', lien: l, cle_lien: cle, portions: 4, ingredients: [], etapes: '', categories: [] };
    }
    const p = ressemblantes(recettes, n);
    if (p.length && !proches.length) return setProches(p.slice(0, 3));
    setAttente(true);
    const msg = await ajouter(r);
    setAttente(false);
    if (msg) setErreur(msg);
  }

  const champ = (label: string, valeur: string, set: (v: string) => void, place: string, type = 'text') => (
    <label className="champ">
      <span>{label}</span>
      {type === 'url'
        ? <input type="url" inputMode="url" autoCapitalize="none" value={valeur} onChange={(e) => { set(e.target.value); setErreur(''); setProches([]); }} placeholder={place} autoFocus={mode === 'web'} />
        : <ZoneFautes texte={valeur} setTexte={(t) => { set(t); setErreur(''); setProches([]); }} aria-label={label} placeholder={place} autoFocus={mode !== 'web'} />}
    </label>
  );

  return (
    <div className="voile" onClick={quitter}>
      <div role="dialog" aria-label="Ajouter une recette" className="feuille" onClick={(e) => e.stopPropagation()}>
        <div className="poignee" />
        {mode === 'choix' ? (
          <>
            <h2>Ajouter une recette</h2>
            <button className="choix" onClick={() => setMode('web')}>
              <span className="icone" style={{ background: '#BFDCEB' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" /></svg></span>
              <span><strong>Recette d'un site web</strong><span className="petit">Coller le lien + le nom du plat</span></span>
            </button>
            <button className="choix" onClick={() => { setMode('main'); setPour(1); }}>
              <span className="icone" style={{ background: '#CFE3D4' }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></svg></span>
              <span><strong>Recette à la main</strong><span className="petit">Nom, ingrédients, étapes</span></span>
            </button>
            <p className="petit">Les vidéos Instagram s'ajoutent depuis Instagram : Partager, puis Popote.</p>
            <button className="lien-bouton" onClick={fermer}>Annuler</button>
          </>
        ) : (
          <form onSubmit={enregistrer} noValidate>
            <span className="etiquette">{{ insta: 'Partagé depuis Instagram', web: "Recette d'un site web", main: 'Recette à la main' }[mode]}</span>
            {mode === 'insta' && <div className="lien">{lien || 'Aucun lien trouvé dans le partage'}</div>}
            {mode === 'web' && champ('Lien de la recette', lien, setLien, 'marmiton.org/crepes', 'url')}
            {champ(mode === 'insta' ? '2-3 mots pour la retrouver' : 'Nom du plat', nom, setNom, mode === 'insta' ? 'ravioles ricotta' : 'Gratin de patates')}
            {mode === 'main' && (
              <>
                <ChampIngredients texte={ing} setTexte={setIng} pour={pour} setPour={setPour} />
                {proposees.length > 0 && (
                  <div className="categories enveloppe">
                    <span className="petit propose-titre">Popote propose :</span>
                    {proposees.map((c) => (
                      <button key={c} type="button" className={cats.includes(c) ? undefined : 'proposee'} aria-pressed={cats.includes(c)} onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}>
                        {cats.includes(c) ? `✓ ${c}` : `+ ${c}`}
                      </button>
                    ))}
                  </div>
                )}
                <div className="champ">
                  <span>Étapes <em className="petit">(facultatif)</em></span>
                  <ZoneFautes rows={4} texte={etapes} setTexte={setEtapes} aria-label="Étapes (facultatif)" placeholder="Une ligne par étape" />
                </div>
              </>
            )}
            {erreur && <div className="alerte" role="alert">{erreur}</div>}
            {proches.length > 0 && (
              <div className="proches" role="alert">
                <strong>Tu as déjà des recettes proches</strong>
                {proches.map((x) => <button key={x.id} type="button" className="lien-bouton" onClick={() => ouvrir(x.id)}>{x.nom}</button>)}
                <span className="petit">Varie, ou ajoute-la quand même si c'est une autre recette.</span>
              </div>
            )}
            <div className="boutons">
              <button type="button" className="secondaire" onClick={fermer}>Annuler</button>
              <button className="principal" disabled={attente}>{attente ? 'Enregistrement…' : proches.length ? 'Ajouter quand même' : 'Enregistrer'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
