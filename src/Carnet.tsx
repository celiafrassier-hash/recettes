import { signaler, type Gouts } from './lib/gouts';
import { useState } from 'react';
import { norm } from './lib/texte';
import { useDescendre } from './Poignee';
import { ZoneFautes } from './ZoneFautes';
import { CATEGORIES, chercher, aCompleter, couleurDe, deSaisonDans, resume, toutesCategories, type Membre, type Recette, type Statut } from './lib/carnet';

export function LogoType({ type }: { type: Recette['type'] }) {
  const label = { insta: 'Vidéo Instagram', web: "Recette d'un site web", main: 'Recette écrite à la main' }[type];
  return (
    <span className="logo-type" role="img" aria-label={label}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {type === 'insta' && <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" /></>}
        {type === 'web' && <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" /></>}
        {type === 'main' && <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>}
      </svg>
    </span>
  );
}

export function Pastille({ membre }: { membre?: Membre }) {
  if (!membre) return null;
  return <span className="pastille" role="img" aria-label={`Ajoutée par ${membre.prenom}`} style={{ background: membre.couleur ?? undefined }}>{membre.initiale}</span>;
}

// Catégories en boutons : fermé, les 5 plus utilisées (plus celle choisie) tiennent sur 2 lignes ; « Toutes » déplie le reste.
// Petite feuille verte : de saison.
export function Feuille() {
  return <svg className="feuille-saison" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" /><path d="M5 19l7-7" /></svg>;
}

export function Categories({ recettes, categories, cat, setCat, creerCategorie, supprimerCategorie, avant }: {
  recettes: Recette[]; categories: string[]; cat: string; setCat: (c: string) => void;
  creerCategorie?: (nom: string) => void; supprimerCategorie?: (nom: string) => void;
  avant?: React.ReactNode; // filtres qui ne sont pas des catégories (« De saison »), posés en tête
}) {
  const [toutes, setToutes] = useState(false);
  const [nouvCat, setNouvCat] = useState<string | null>(null);
  // Mode « Supprimer » : seules les catégories ajoutées à la main peuvent partir (celles de base restent).
  const [gerer, setGerer] = useState(false);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const listeCats = toutesCategories(recettes, categories);
  const compte = (c: string) => recettes.filter((r) => r.categories.includes(c)).length;
  const top = [...listeCats].sort((a, b) => compte(b) - compte(a)).slice(0, 5);
  // Rangée : les 5 plus utilisées. Liste complète : ordre alphabétique.
  const visibles = toutes ? [...listeCats].sort((a, b) => a.localeCompare(b, 'fr')) : cat && !top.includes(cat) ? [cat, ...top.slice(0, 4)] : top;
  const creer = (e: React.FormEvent) => {
    e.preventDefault();
    const nom = nouvCat?.trim();
    if (nom && creerCategorie && !listeCats.some((c) => norm(c) === norm(nom))) creerCategorie(nom);
    setNouvCat(null);
  };
  const aLaMain = listeCats.filter((c) => !CATEGORIES.includes(c));
  if (gerer) {
    return (
      <div className="panneau-cat">
        {aSupprimer ? (
          <div role="alertdialog" className="alerte confirme">
            <span>Supprimer « {aSupprimer} » ? {compte(aSupprimer) ? `Elle est retirée de ${compte(aSupprimer)} recette${compte(aSupprimer) > 1 ? 's' : ''}, pour tout le monde.` : 'Aucune recette ne l’utilise.'}</span>
            <div className="boutons">
              <button className="secondaire" onClick={() => setASupprimer(null)}>Annuler</button>
              <button className="danger" onClick={() => { supprimerCategorie!(aSupprimer); if (cat === aSupprimer) setCat(''); setASupprimer(null); }}>Supprimer</button>
            </div>
          </div>
        ) : (
          <>
            <strong>Touche celle à supprimer</strong>
            {aLaMain.length ? (
              <div className="categories enveloppe">
                {aLaMain.map((c) => <button key={c} className="a-retirer" aria-label={`Supprimer la catégorie ${c}`} onClick={() => setASupprimer(c)}>{c} ×</button>)}
              </div>
            ) : (
              <span className="petit">Aucune catégorie ajoutée à la main. Celles de base ne se suppriment pas.</span>
            )}
            <button className="principal plein" onClick={() => setGerer(false)}>Terminé</button>
          </>
        )}
      </div>
    );
  }
  return (
      <div className="categories enveloppe">
        {avant}
        {visibles.map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>
        ))}
        <button className="toutes" aria-expanded={toutes} onClick={() => { setToutes(!toutes); setNouvCat(null); }}>
          {toutes ? 'Moins ▴' : `Toutes (${listeCats.length}) ▾`}
        </button>
        {toutes && creerCategorie && (nouvCat === null ? (
          <button className="nouvelle" onClick={() => setNouvCat('')}>+ Nouvelle</button>
        ) : (
          <form className="nouvelle-cat" onSubmit={creer}>
            <ZoneFautes texte={nouvCat} setTexte={setNouvCat} placeholder="Apéro, brunch…" aria-label="Nom de la nouvelle catégorie" maxLength={40} autoFocus />
            <button type="button" className="secondaire" onClick={() => setNouvCat(null)}>Annuler</button>
            <button className="principal">Créer</button>
          </form>
        ))}
        {toutes && supprimerCategorie && nouvCat === null && <button className="nouvelle" onClick={() => setGerer(true)}>Supprimer…</button>}
      </div>
  );
}

// « Les recettes de qui ? » : à côté de la recherche, car ça change de carnet, pas de genre de plat.
function FeuilleQui({ membres, qui, choisir, fermer }: { membres: Membre[]; qui: string[]; choisir: (ids: string[]) => void; fermer: () => void }) {
  const { part, partir, tirer, style } = useDescendre(fermer);
  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label="Les recettes de qui ?" className="feuille repas" onClick={(e) => e.stopPropagation()} style={style}>
        <div className="haut-choix" {...tirer}><span className="poignee-feuille" aria-hidden="true" /></div>
        <h2>Les recettes de qui ?</h2>
        <div className="liste-qui">
          <button aria-pressed={!qui.length} onClick={() => choisir([])}><span>Tout le monde</span>{!qui.length && <span aria-hidden="true">✓</span>}</button>
          {membres.map((m) => {
            const oui = qui.includes(m.id);
            return (
              <button key={m.id} aria-pressed={oui} onClick={() => choisir(oui ? qui.filter((x) => x !== m.id) : [...qui, m.id])}>
                <Pastille membre={m} /><span>{m.prenom}</span>{oui && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
        <button className="secondaire ajout-plat" onClick={partir}>OK</button>
      </div>
    </div>
  );
}

type Props = { recettes: Recette[]; categories: string[]; creerCategorie: (nom: string) => void; supprimerCategorie: (nom: string) => void; membres: Membre[]; gouts: Gouts; statuts: Statut[]; moi: string; ouvrir: (id: string) => void; nouvelle?: string | null; lecture?: string | null };

export default function Carnet({ recettes, categories, creerCategorie, supprimerCategorie, membres, gouts, statuts, moi, ouvrir, nouvelle, lecture }: Props) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  // Onglets « où en est la recette », à combiner avec les catégories « quel genre de plat ».
  const [etat, setEtat] = useState<'toutes' | 'tester' | 'completer'>('toutes');
  const [saison, setSaison] = useState(false);
  const [qui, setQui] = useState<string[]>([]); // membres dont on regarde les recettes ; vide = tout le monde
  const [choixQui, setChoixQui] = useState(false);
  const choisis = membres.filter((m) => qui.includes(m.id));
  const [infoSaison, setInfoSaison] = useState(false);
  const mois = new Date().getMonth() + 1;
  const fait = (r: string, m: string) => statuts.some((s) => s.recette === r && s.membre === m && s.valeur === 'deja_faite');
  const nbCompleter = recettes.filter((r) => aCompleter(r)).length;
  const deSaison = (r: Recette) => deSaisonDans(r, mois).length > 0;
  const nbSaison = recettes.filter(deSaison).length;
  const liste = chercher(recettes, q, cat)
    .filter((r) => (etat === 'tester' ? !fait(r.id, moi) : etat === 'completer' ? !!aCompleter(r) : true))
    .filter((r) => !saison || deSaison(r))
    .filter((r) => !choisis.length || choisis.some((m) => m.id === r.ajoutee_par));

  return (
    <div className="carnet">
      <div className="rangee-recherche">
      <label className="recherche">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <span className="cache">Rechercher une recette</span>
        <ZoneFautes type="search" aria-label="Rechercher une recette" texte={q} setTexte={setQ} placeholder="crevettes, ravioles, gratin…" />
      </label>
      {membres.length > 1 && (
        <button className={choisis.length ? 'qui actif' : 'qui'} aria-label={`Recettes de : ${choisis.map((m) => m.prenom).join(', ') || 'tout le monde'}. Changer`} onClick={() => setChoixQui(true)}>
          {(choisis.length ? choisis : membres).slice(0, 3).map((m) => <span key={m.id} className="pastille" aria-hidden="true" style={{ background: m.couleur ?? undefined }}>{m.initiale}</span>)}
        </button>
      )}
      </div>
      {choixQui && <FeuilleQui membres={membres} qui={qui} choisir={setQui} fermer={() => setChoixQui(false)} />}
      <div className="onglets-etat" role="group" aria-label="Où en est la recette">
        <button aria-pressed={etat === 'toutes'} onClick={() => setEtat('toutes')}>Toutes</button>
        <button aria-pressed={etat === 'tester'} onClick={() => setEtat('tester')}>À tester</button>
        {nbCompleter > 0 && <button className="completer" aria-pressed={etat === 'completer'} onClick={() => setEtat('completer')}>À compléter <span className="nb">{nbCompleter}</span></button>}
      </div>
      <Categories recettes={recettes} categories={categories} cat={cat} setCat={setCat} creerCategorie={creerCategorie} supprimerCategorie={supprimerCategorie}
        avant={nbSaison > 0 && (
          <>
            <span className="filtre-saison">
              <button aria-pressed={saison} onClick={() => setSaison(!saison)}><Feuille />De saison</button>
              <span className="coin-info">
                <button className="info" aria-label="Que veut dire « De saison » ?" aria-expanded={infoSaison} onClick={() => setInfoSaison(!infoSaison)}>i</button>
                {infoSaison && (
                  <span className="bulle-info" role="note">
                    <span>Recettes avec au moins un fruit ou un légume de saison ce mois-ci.</span>
                    <button aria-label="Fermer" onClick={() => setInfoSaison(false)}>×</button>
                  </span>
                )}
              </span>
            </span>
            <span className="sep-filtres" aria-hidden="true" />
          </>
        )} />
      <div className="petit resultat">
        <span>{recettes.length === 0 ? 'Le carnet est vide : touche + pour ajouter une recette, ou partage une vidéo depuis Instagram.'
          : `${liste.length} recette${liste.length > 1 ? 's' : ''}${q || cat || saison || etat !== 'toutes' ? ' trouvée' + (liste.length > 1 ? 's' : '') : ''}${choisis.length ? ` ajoutée${liste.length > 1 ? 's' : ''} par ${new Intl.ListFormat('fr').format(choisis.map((m) => m.prenom))}` : ''}`}</span>
        {choisis.length > 0 && <button className="lien-bouton" onClick={() => setQui([])}>Tout voir</button>}
      </div>
      <div className="grille">
        {liste.map((r) => {
          const moiFait = fait(r.id, moi);
          const signal = signaler(r, gouts);
          const signales = [...new Set([...signal.regime, ...signal.evite])];
          const autres = membres.filter((m) => m.id !== moi && fait(r.id, m.id)).map((m) => m.prenom);
          return (
            <button key={r.id} className={r.id === nouvelle ? 'recette nouvelle' : 'recette'} onClick={() => ouvrir(r.id)} aria-label={`Voir la recette ${r.nom}`}>
              <span className="visuel" style={{ background: couleurDe(r) }}>
                {r.photo && <img src={r.photo} alt="" loading="lazy" />}
                {/* « À tester » est un onglet : sur la carte, on ne marque que les recettes déjà faites. */}
                {moiFait && <span className="statut fait" aria-label="Déjà faite">✓</span>}
                <span className="badges"><Pastille membre={membres.find((m) => m.id === r.ajoutee_par)} /><LogoType type={r.type} /></span>
                {!r.photo && <span className="initiale" aria-hidden="true">{r.nom.trim()[0]?.toUpperCase()}</span>}
                {aCompleter(r) && <span className="point-completer" aria-hidden="true">!</span>}
              </span>
              <span className="texte">
                <strong>{r.nom}</strong>
                {r.id === lecture ? <span className="lecture"><span className="petit">Lecture {r.type === 'insta' ? 'de la vidéo' : 'du site'}…</span><i /><i /></span> : aCompleter(r) ? <span className="petit a-completer">À compléter</span> : <span className="petit">{resume(r)}</span>}
                {signales.length > 0 && <span className="signal"><span aria-hidden="true">⊘</span> {signales.slice(0, 2).join(', ')}{signales.length > 2 ? '…' : ''}</span>}
                {!moiFait && autres.length > 0 && <span className="note">{autres.join(' et ')} l’{autres.length > 1 ? 'ont' : 'a'} déjà faite</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
