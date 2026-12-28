import { useState } from 'react';
import { Feuille, LogoType, Pastille } from './Carnet';
import { ChampIngredients, Personnes } from './Ingredients';
import { ZoneFautes } from './ZoneFautes';
import { aCompleter, categoriesProposees, couleurDe, depuisTexte, deplacerVers, deSaisonDans, lignesEffacees, oubliesDans, sansNumero, versTexte, type Membre, type Recette, type Statut } from './lib/carnet';
import { afficherQty } from './lib/courses';
import { deSaison } from './lib/aliments';
import { signaler, type Gouts } from './lib/gouts';
import { supabase } from './lib/supabase';
import { norm } from './lib/texte';
import { Poignee, useDescendre, usePoignee } from './Poignee';

type Props = {
  r: Recette; categories: string[]; membres: Membre[]; gouts: Gouts; statuts: Statut[]; moi: string;
  modifier: (patch: Partial<Recette>) => Promise<boolean>; // false = pas enregistré, on garde le texte
  marquer: (fait: boolean) => Promise<void>;
  supprimer: () => Promise<void>;
  mettreAuMenu: (personnes: number) => void;
  photo: (f: File | null) => Promise<void>; // null = retirer
  editerIngredients?: boolean; // ouvre directement le champ (depuis Menu ou Courses)
  fermer: () => void;
};

export default function Fiche({ r, categories, membres, gouts, statuts, moi, modifier, marquer, supprimer, mettreAuMenu, photo, editerIngredients, fermer }: Props) {
  const [pers, setPers] = useState(r.portions);
  const [edIng, setEdIng] = useState<string | null>(editerIngredients ? versTexte(r.ingredients, r.portions) : null);
  const [edPour, setEdPour] = useState(r.portions); // nombre de personnes à l'ouverture du champ
  const ouvrirIng = () => { const t = versTexte(r.ingredients, pers); setEdPour(pers); setDepart(t); setEdIng(t); };
  const [edEtapes, setEdEtapes] = useState<string | null>(null);
  const [edNom, setEdNom] = useState<{ nom: string; mots: string } | null>(null);
  const [confirme, setConfirme] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [menuPhoto, setMenuPhoto] = useState(false);
  const [nouvCat, setNouvCat] = useState<string | null>(null);
  const [panneauCat, setPanneauCat] = useState(false);
  const [depart, setDepart] = useState(edIng); // texte des ingrédients à l'ouverture du champ
  const enCours = (edIng !== null && (edIng !== depart || pers !== edPour)) || (edEtapes !== null && edEtapes !== r.etapes) || (edNom !== null && edNom.nom !== r.nom);
  const { part, partir, tirer, style: descente } = useDescendre(fermer, enCours);
  const choisi = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setEnvoi(true);
    setMenuPhoto(false);
    await photo(f);
    setEnvoi(false);
  };
  const fait = (m: string) => statuts.some((s) => s.recette === r.id && s.membre === m && s.valeur === 'deja_faite');
  const auteur = membres.find((m) => m.id === r.ajoutee_par);
  const manque = aCompleter(r);
  const signal = signaler(r, gouts);
  const etapes = r.etapes.split('\n').map((s) => s.trim()).filter(Boolean);
  const ajouterCat = (c: string) => {
    const nom = categories.find((x) => norm(x) === norm(c)) ?? c.trim(); // « apero » rejoint « Apéro » si elle existe
    if (nom && !r.categories.includes(nom)) modifier({ categories: [...r.categories, nom] });
    setNouvCat(null);
  };
  const proposees = categoriesProposees(r).filter((c) => !r.categories.includes(c));
  const mois = new Date().getMonth() + 1;
  const saison = deSaisonDans(r, mois);
  const oublies = oubliesDans(r);
  const NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const basculerCat = (c: string) => modifier({ categories: r.categories.includes(c) ? r.categories.filter((x) => x !== c) : [...r.categories, c] });
  const fermerCat = () => {
    setPanneauCat(false);
    setNouvCat(null);
  };
  const glIng = usePoignee((de, vers) => { if (de !== vers) modifier({ ingredients: deplacerVers(r.ingredients, de, vers) }); });
  const glEta = usePoignee((de, vers) => { if (de !== vers) modifier({ etapes: deplacerVers(etapes, de, vers).join('\n') }); });

  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label={r.nom} className="feuille fiche" onClick={(e) => e.stopPropagation()}
        style={descente}>
        <div className="croix-fixe">
          <button className="fermer" aria-label="Fermer" onClick={partir}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className={r.photo ? 'haut avec-photo' : 'haut'} style={{ background: couleurDe(r) }} {...tirer}>
          <span className="poignee" aria-hidden="true" />
          {r.photo ? <img src={r.photo} alt={`Photo : ${r.nom}`} /> : <span className="initiale" aria-hidden="true">{r.nom.trim()[0]?.toUpperCase()}</span>}
          <span className="badges"><Pastille membre={auteur} /><LogoType type={r.type} /></span>
          {r.photo && (
            <button className="crayon" aria-label="Modifier la photo" aria-expanded={menuPhoto} onClick={() => setMenuPhoto(!menuPhoto)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></svg>
            </button>
          )}
        </div>
        <div className="corps">
          <div className="titre">
            <span className="etiquette">{membres.map((m) => `${m.id === moi ? 'Moi' : m.prenom} : ${fait(m.id) ? 'déjà faite' : m.id === moi ? 'à tester' : 'pas encore'}`).join(' · ')}</span>
            {auteur && <span className="petit">Ajoutée par {auteur.id === moi ? 'moi' : auteur.prenom}</span>}
            {edNom ? (
              <form className="edition" onSubmit={async (e) => { e.preventDefault(); if (!edNom.nom.trim()) return; if (await modifier({ nom: edNom.nom.trim() })) setEdNom(null); }}>
                <label className="champ"><span>Nom</span><ZoneFautes texte={edNom.nom} setTexte={(nom) => setEdNom({ ...edNom, nom })} aria-label="Nom" autoFocus /></label>
                <div className="boutons"><button type="button" className="secondaire" onClick={() => setEdNom(null)}>Annuler</button><button className="principal">Enregistrer</button></div>
              </form>
            ) : (
              <>
                {/* Les mots-clés ne s'affichent plus : la recherche les lit toujours (Gyoza → « ravioli »). */}
                <h2 className="nom-crayon">{r.nom}
                  <button className="crayon-nom" aria-label="Modifier le nom" onClick={() => setEdNom({ nom: r.nom, mots: r.mots_cles })}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></svg>
                  </button>
                </h2>
              </>
            )}
          </div>

          {envoi && <span className="petit">Envoi de la photo…</span>}
          {!envoi && (!r.photo || menuPhoto) && (
          <div className={menuPhoto ? 'photo-boutons menu-photo' : 'photo-boutons'}>
            {(
              <>
                <label className="secondaire">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                  Prendre une photo
                  <input type="file" accept="image/*" capture="environment" onChange={choisi} />
                </label>
                <label className="secondaire">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>
                  Choisir dans la galerie
                  <input type="file" accept="image/*" onChange={choisi} />
                </label>
                {menuPhoto && (
                  <div className="boutons">
                    <button className="lien-bouton" onClick={() => setMenuPhoto(false)}>Annuler</button>
                    <button className="lien-bouton rouge" onClick={() => { setMenuPhoto(false); photo(null); }}>Supprimer la photo</button>
                  </div>
                )}
              </>
            )}
          </div>
          )}

          {r.lien && (
            <a className="sombre" href={r.lien} target="_blank" rel="noreferrer">{r.type === 'insta' ? 'Voir la vidéo sur Instagram' : 'Voir la recette sur le site'}</a>
          )}

          {(signal.regime.length > 0 || signal.evite.length > 0) && (
            <div className="bandeau-signal">
              {signal.regime.length > 0 && <span><b>Ne va pas avec ton régime :</b> {signal.regime.join(', ')}</span>}
              {signal.evite.length > 0 && <span><b>Tu n’aimes pas :</b> {signal.evite.join(', ')}</span>}
            </div>
          )}

          {panneauCat ? (
            <div className="panneau-cat">
              {proposees.length > 0 && (
                <>
                  <span className="etiquette propose-titre">Popote propose</span>
                  <div className="categories enveloppe">
                    {proposees.map((c) => <button key={c} className="proposee" onClick={() => basculerCat(c)}>+ {c}</button>)}
                  </div>
                  <span className="etiquette">Toutes les catégories</span>
                </>
              )}
              <div className="categories enveloppe">
                {[...new Set([...r.categories, ...categories])].map((c) => (
                  <button key={c} aria-pressed={r.categories.includes(c)} onClick={() => basculerCat(c)}>{c}{r.categories.includes(c) ? ' ✓' : ''}</button>
                ))}
                {nouvCat === null ? (
                  <button className="nouvelle" onClick={() => setNouvCat('')}>+ Nouvelle</button>
                ) : (
                  <form className="nouvelle-cat" onSubmit={(e) => { e.preventDefault(); ajouterCat(nouvCat); }}>
                    <ZoneFautes texte={nouvCat} setTexte={setNouvCat} placeholder="Apéro, brunch…" aria-label="Nom de la nouvelle catégorie" maxLength={40} autoFocus />
                    <button type="button" className="secondaire" onClick={() => setNouvCat(null)}>Annuler</button>
                    <button className="principal">Créer</button>
                  </form>
                )}
              </div>
              <button className="principal plein" onClick={fermerCat}>OK</button>
            </div>
          ) : (
            <div className="categories enveloppe">
              {r.categories.map((c) => <button key={c} aria-pressed="true" onClick={() => setPanneauCat(true)}>{c}</button>)}
              <button className="nouvelle" onClick={() => setPanneauCat(true)}>+ Catégorie</button>
            </div>
          )}

          {manque && edIng === null && edEtapes === null && (
            <div className="bandeau-completer">
              <strong>Recette à compléter</strong>
              <p>{r.type === 'main' ? 'Il manque' : r.type === 'insta' ? 'La vidéo ne donnait pas' : 'Le site ne donnait pas'} {manque === 'ingredients' ? <>les ingrédients. Ajoute-les d'un trait (« 250 g ricotta, 1 paquet ravioles ») pour qu'ils aillent dans les courses.</> : 'les étapes. Ajoute-les ici.'}</p>
              <button className="principal" onClick={() => (manque === 'ingredients' ? ouvrirIng() : setEdEtapes(r.etapes))}>Compléter la recette</button>
            </div>
          )}

          <section className="bloc">
            {edIng !== null ? (
              <>
                <ChampIngredients texte={edIng} setTexte={setEdIng} pour={pers} setPour={setPers} />
                <div className="boutons">
                  <button className="secondaire" onClick={() => setEdIng(null)}>Annuler</button>
                  <button className="principal" onClick={async () => { if (await modifier({ ingredients: depuisTexte(edIng, pers, r.ingredients, edPour), portions: pers })) setEdIng(null); }}>Enregistrer</button>
                </div>
              </>
            ) : (
              <>
                {saison.length > 0 && (
                  <div className="bandeau-saison"><span className="rond"><Feuille /></span><span><b>De saison en {NOMS_MOIS[mois - 1]} :</b> {saison.join(', ')}</span></div>
                )}
                <div className="ligne-titre"><h3>Ingrédients</h3>{r.ingredients.length > 0 && <Personnes n={pers} setN={setPers} />}</div>
                {r.ingredients.length ? (
                  <ul className="ingredients" data-liste>
                    {r.ingredients.map((i, k) => <li key={k} data-ligne style={{ animationDelay: `${Math.min(k, 12) * 60}ms`, ...glIng.style(k) }}><Poignee nom={i.name} {...glIng.prendre(k)} /><span>{i.name}{deSaison(i.name, mois) && <span className="vert" aria-label=" de saison"><Feuille /></span>}</span><span className="qte">{afficherQty(i.qty * pers, i.unit, i.name)}</span></li>)}
                  </ul>
                ) : null}
                {oublies.length > 0 && (
                  <div className="oublies">
                    <span>Les étapes parlent aussi de :</span>
                    <div>{oublies.map((n) => <button key={n} aria-label={`Ajouter ${n} aux ingrédients`} onClick={() => modifier({ ingredients: [...r.ingredients, { name: n, qty: 0, unit: '' }] })}>+ {n}</button>)}</div>
                    <span className="petit">Touche pour l'ajouter aux ingrédients (et aux courses).</span>
                  </div>
                )}
                <button className="pointilles" onClick={ouvrirIng}>+ Ajouter ou modifier</button>
              </>
            )}
          </section>

          <section className="bloc">
            <h3>Étapes</h3>
            {edEtapes !== null ? (
              <>
                <div className="champ"><span className="petit">Une ligne par étape. Note tes astuces pour la prochaine fois.</span>
                  <ZoneFautes rows={6} texte={edEtapes} setTexte={setEdEtapes} aria-label="Étapes, une ligne par étape" autoFocus /></div>
                <div className="boutons">
                  <button className="secondaire" onClick={() => setEdEtapes(null)}>Annuler</button>
                  <button className="principal" onClick={async () => {
                    const effacees = lignesEffacees(r.etapes, edEtapes);
                    if (!(await modifier({ etapes: edEtapes.trim() }))) return;
                    // Gardées comme exemples de blabla ; sans la table (SQL pas encore passé), on ignore l'erreur.
                    if (effacees.length) void supabase.from('blabla_appris').insert(effacees.map((texte) => ({ texte: texte.slice(0, 500), recette: r.id }))).then(() => {});
                    setEdEtapes(null);
                  }}>Enregistrer</button>
                </div>
              </>
            ) : (
              <>
                {etapes.length > 0 && <ol className="etapes" data-liste>{etapes.map((s, k) => <li key={k} data-ligne style={glEta.style(k)}><Poignee nom={`l'étape ${k + 1}`} {...glEta.prendre(k)} /><span style={{ background: couleurDe(r) }}>{k + 1}</span><p>{sansNumero(s)}</p></li>)}</ol>}
                <button className="pointilles" onClick={() => setEdEtapes(r.etapes)}>+ Ajouter ou modifier une étape</button>
              </>
            )}
          </section>

          <div className="boutons actions-fiche">
            <button className={fait(moi) ? 'principal fait' : 'secondaire'} aria-pressed={fait(moi)} onClick={() => marquer(!fait(moi))}>
              {fait(moi) ? 'Déjà faite ✓' : 'Je l’ai faite'}
            </button>
            <button className="principal" onClick={() => mettreAuMenu(pers === r.portions ? gouts.personnes : pers)}>Mettre au menu</button>
          </div>

          {confirme ? (
            <div role="alertdialog" className="alerte confirme">
              <span>Supprimer « {r.nom} » ? Elle disparaît aussi pour {membres.filter((m) => m.id !== moi).map((m) => m.prenom).join(' et ') || 'les autres'}.</span>
              <div className="boutons">
                <button className="secondaire" onClick={() => setConfirme(false)}>Annuler</button>
                <button className="danger" onClick={supprimer}>Supprimer</button>
              </div>
            </div>
          ) : (
            <button className="lien-bouton rouge" onClick={() => setConfirme(true)}>Supprimer la recette</button>
          )}
        </div>
      </div>
    </div>
  );
}
