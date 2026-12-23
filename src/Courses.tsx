import { useLayoutEffect, useRef, useState } from 'react';
import { RAYONS, type Rayon } from './lib/aliments';
import { ZoneFautes } from './ZoneFautes';
import { couleursSemaine, type Recette } from './lib/carnet';
import { afficherQty, BASIQUES, environ, cleLigne, listeCourses, portions, type Ajustement, type Ligne } from './lib/courses';
import { signaler, type Gouts } from './lib/gouts';
import { parseLine } from './lib/ingredients';
import { JOURS, nomMoment, parMoment, type AjLigne, type CaseLigne } from './lib/menu';
import { estimer, fourchette, niveauPrix, prixParPersonne, reglageMagasin } from './lib/prix';
import { libelleSemaine } from './lib/semaines';
import { norm } from './lib/texte';
import { euros, type Ticket } from './lib/tickets';
import { Poignee, usePoignee } from './Poignee';
import { nomSemaine } from './Menu';
import Tickets, { FeuilleTicket, IconePhoto, IconeTicket, PrendreTicket, type ActionsTickets } from './Tickets';

type Props = {
  semaine: Date; changerSemaine: (d: number) => void;
  cases: CaseLigne[]; recettes: Recette[]; ajustements: AjLigne[];
  ajuster: (cle: string, patch: Partial<AjLigne>) => void;
  ajouterIngredients: (id: string) => void;
  rayons: Record<string, Rayon>; // rayon choisi à la main, par aliment (norm)
  changerRayon: (nom: string, rayon: Rayon) => void;
  budget: number; setBudget: (n: number) => void; // par semaine, 0 = pas de budget
  tickets: Ticket[]; actionsTickets: ActionsTickets;
  gouts: Gouts; echanger: (ancienne: string, nouvelle: string) => void;
};

// Petite fête quand tout est coché : des confettis tombent une fois (coupés si le téléphone demande moins d'animations).
function Confettis() {
  const couleurs = ['#8E1B1E', '#E8B04B', '#2F6B4F', '#3A5BA0'];
  return (
    <div className="confettis" aria-hidden="true">
      {Array.from({ length: 30 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: couleurs[i % 4], animationDelay: `${(i % 7) * 70}ms`, ['--x' as string]: `${((i * 53) % 80) - 40}px` }} />
      ))}
    </div>
  );
}

// Article coché : il glisse doucement en bas de son rayon (on mesure les places avant et après, puis on anime l'écart).
function useGlisse(cles: string) {
  const ref = useRef<HTMLDivElement>(null);
  const avant = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const els = [...(ref.current?.querySelectorAll<HTMLElement>('[data-cle]') ?? [])];
    const apres = new Map(els.map((el) => [el.dataset.cle!, el.getBoundingClientRect().top]));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const el of els) {
        const dy = (avant.current.get(el.dataset.cle!) ?? apres.get(el.dataset.cle!)!) - apres.get(el.dataset.cle!)!;
        if (!dy) continue;
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    }
    avant.current = apres;
  }, [cles]);
  return ref;
}

const FONDS_RAYON: Record<Rayon, string> = { fl: '#E4EFE3', cr: '#E1E8F5', po: '#F8E3D9', ep: '#F3E9CF', su: '#DDEEF0', autre: '#E7E8E4' };

const autour = (n: number) => Math.max(1, n < 20 ? Math.round(n) : Math.round(n / 5) * 5);

function Budget({ budget, total, sansPrix, ouvrir }: { budget: number; total: number; sansPrix: number; ouvrir: () => void }) {
  const trop = depasse(budget, total);
  const part = !budget ? 0 : (trop ? budget / total : total / budget) * 100;
  const [bas, haut] = fourchette(total);
  return (
    <button className="budget-ligne" onClick={ouvrir}>
      <span className="rond-budget" aria-hidden="true" style={{ background: `conic-gradient(var(--encre) ${part}%, ${trop ? 'var(--accent)' : '#dce3d6'} 0)` }} />
      <span>
        {total ? `${bas} à ${haut} €` : 'Mon budget'}
        <small className={trop ? 'trop' : undefined}>
          {!budget ? 'Choisir un budget par semaine' : !total ? `${euros(budget)} par semaine` : trop ? `Environ ${autour(total - budget)} € de trop pour ${euros(budget)}` : `Dans ton budget de ${euros(budget)}`}
        </small>
        {sansPrix > 0 && <small>{sansPrix} article{sansPrix > 1 ? 's' : ''} sans prix</small>}
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}
const depasse = (budget: number, total: number) => budget > 0 && total > budget + 2;

function FeuilleBudget({ budget, setBudget, sansPrix, magasin, fermer }: { budget: number; setBudget: (n: number) => void; sansPrix: string[]; magasin: ReturnType<typeof reglageMagasin>; fermer: () => void }) {
  return (
    <div className="voile" onClick={fermer}>
      <div role="dialog" aria-label="Mon budget" className="feuille" onClick={(e) => e.stopPropagation()}>
        <div className="poignee" />
        <h2>Mon budget</h2>
        <div className="ligne-titre">
          <span>Courses, par semaine</span>
          <span className="personnes">
            <button aria-label="Moins 5 euros" disabled={!budget} onClick={() => setBudget(Math.max(0, budget - 5))}>−</button>
            <span aria-live="polite">{budget ? euros(budget) : 'Aucun'}</span>
            <button aria-label="Plus 5 euros" disabled={budget >= 995} onClick={() => setBudget(budget ? budget + 5 : 50)}>+</button>
          </span>
        </div>
        <p className="petit">Le prix de ta liste est une estimation. Popote compte les paquets entiers. Tu as déjà un article chez toi ? Retire-le de la liste, son prix part aussi.</p>
        <p className="petit">{magasin ? `Prix réglés sur ${magasin.magasin}, avec ${magasin.nombre} ticket${magasin.nombre > 1 ? 's' : ''}.` : 'Ce sont des prix moyens en France. Prends tes tickets en photo : Popote se règle sur ton magasin.'}</p>
        {sansPrix.length > 0 && <p className="petit">Pas comptés, faute de prix : {sansPrix.join(', ')}.</p>}
        <button className="principal plein" onClick={fermer}>OK</button>
      </div>
    </div>
  );
}

const A_PART = ['Dessert', 'Petit-déj'];
// Les 3 plats les plus chers, avec des recettes du carnet qui font vraiment baisser la liste.
function FeuilleChanger({ plats, recettes, gouts, prixSi, echanger, fermer }: { plats: { r: Recette; prix: number }[]; recettes: Recette[]; gouts: Gouts; prixSi: (ancienne?: string, nouvelle?: string) => number; echanger: Props['echanger']; fermer: () => void }) {
  const actuel = prixSi();
  const auMenu = new Set(plats.map((p) => p.r.id));
  const libres = recettes.filter((r) => !auMenu.has(r.id) && r.ingredients.length).filter((r) => { const s = signaler(r, gouts); return !s.regime.length && !s.evite.length; })
    .map((r) => ({ r, prix: prixParPersonne(r.ingredients)! }));
  const propositions = plats.slice(0, 3).map((p) => {
    const commun = (r: Recette) => Number(r.categories.some((c) => p.r.categories.includes(c)));
    const mieux = libres.filter((x) => x.prix < p.prix && A_PART.every((c) => x.r.categories.includes(c) === p.r.categories.includes(c)))
      .sort((a, b) => commun(b.r) - commun(a.r) || a.prix - b.prix).slice(0, 6)
      .map(({ r }) => ({ r, gain: actuel - prixSi(p.r.id, r.id) })).filter((x) => x.gain >= 2).slice(0, 2);
    return { ...p, mieux };
  });
  return (
    <div className="voile" onClick={fermer}>
      <div role="dialog" aria-label="Quoi changer" className="feuille" onClick={(e) => e.stopPropagation()}>
        <div className="poignee" />
        <h2>Quoi changer ?</h2>
        <p className="petit">Tes plats les plus chers cette semaine. Touche une recette pour la mettre à la place dans ton menu.</p>
        {propositions.map(({ r, prix, mieux }) => (
          <div key={r.id} className="a-changer">
            <strong>{r.nom} · {niveauPrix(prix)}</strong>
            {mieux.map((m) => (
              <button key={m.r.id} onClick={() => echanger(r.id, m.r.id)}><span>{m.r.nom}</span><small>environ {autour(m.gain)} € de moins</small></button>
            ))}
            {mieux.length === 0 && <span className="petit">Rien de moins cher dans le carnet pour l'instant.</span>}
          </div>
        ))}
        <button className="secondaire plein" onClick={fermer}>Fermer</button>
      </div>
    </div>
  );
}

export default function Courses({ semaine, changerSemaine, cases, recettes, ajustements, ajuster, ajouterIngredients, rayons, changerRayon, budget, setBudget, tickets, actionsTickets, gouts, echanger }: Props) {
  const [galerie, setGalerie] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null); // ticket pris en photo, à compléter
  const [regler, setRegler] = useState(false);
  const [changer, setChanger] = useState(false);
  const [seul, setSeul] = useState<string | null>(null);
  const [ajout, setAjout] = useState('');
  const [corrige, setCorrige] = useState<{ cle: string; texte: string } | null>(null);
  const parId = new Map(recettes.map((r) => [r.id, { id: r.id, name: r.nom, ing: r.ingredients }]));
  const aj: Record<string, Ajustement> = Object.fromEntries(ajustements.map((a) => [a.cle, a]));
  // Tous les plats d'un repas portent sa note : elle ne compte qu'une fois, sur le premier plat.
  const menu = cases.map((c) => ({ recette: c.plaisir ? 'plaisir' : c.recette!, personnes: c.personnes, note: cases.find((x) => x.jour === c.jour && x.moment === c.moment) === c ? c.note : null }));
  const res = listeCourses(menu, parId, aj, seul ?? undefined);
  const sansIngredients = res.sansIngredients;
  // Prix de toute la liste, même quand un seul plat est affiché.
  const magasin = reglageMagasin(tickets);
  const coef = magasin?.coef ?? 1;
  const { total: brut, sansPrix } = estimer(listeCourses(menu, parId, aj).lignes);
  const prixSi = (ancienne?: string, nouvelle?: string) => coef * estimer(listeCourses(menu.map((c) => (nouvelle && c.recette === ancienne ? { ...c, recette: nouvelle } : c)), parId, aj).lignes).total;
  const lignes = res.lignes.map((l) => ({ ...l, rayon: rayons[norm(l.name)] ?? l.rayon }));
  const plats = [...portions(menu)].map(([id, n]) => ({ r: recettes.find((x) => x.id === id), n })).filter((p) => p.r)
    .map((p) => ({ ...p, prix: prixParPersonne(p.r!.ingredients) }))
    .sort((a, b) => (b.prix ?? -1) - (a.prix ?? -1)); // le plus cher d'abord, ceux qu'on ne sait pas à la fin
  const retires = ajustements.filter((a) => a.retire);
  // Mêmes couleurs que dans le menu de la semaine.
  const teintes = couleursSemaine(cases.flatMap((c) => recettes.find((r) => r.id === c.recette) ?? []));
  const libres = cases.filter((c) => c.plaisir && c.nom).sort((a, b) => a.jour - b.jour || parMoment(a.moment, b.moment));
  const parRayon = (Object.keys(RAYONS) as Rayon[]).map((ry) => ({ ry, lignes: lignes.filter((l) => l.rayon === ry).sort((a, b) => Number(a.coche) - Number(b.coche) || a.ordre - b.ordre || a.name.localeCompare(b.name, 'fr')) })).filter((g) => g.lignes.length);

  // Glisser un article dans un autre rayon : Popote retient ce rayon pour cet aliment.
  const ordre = parRayon.flatMap((g) => g.lignes);
  const gl = usePoignee((de, _vers, x, y) => {
    const sous = document.elementsFromPoint(x, y).find((el) => !el.closest('[data-tenue]') && el.closest('[data-rayon]'));
    const ry = sous?.closest<HTMLElement>('[data-rayon]')?.dataset.rayon as Rayon | undefined;
    if (ry && ry !== ordre[de].rayon) changerRayon(ordre[de].name, ry);
  });
  // Pendant le geste, tous les rayons s'affichent, même vides, pour pouvoir y lâcher l'article.
  const rayonsAffiches = gl.tenue === null ? parRayon : (Object.keys(RAYONS) as Rayon[]).map((ry) => parRayon.find((g) => g.ry === ry) ?? { ry, lignes: [] });

  const glisse = useGlisse(parRayon.map((g) => g.lignes.map((l) => l.cle + l.coche).join()).join());
  const toutPris = lignes.length > 0 && lignes.every((l) => l.coche);

  function ajouterArticle(e: React.FormEvent) {
    e.preventDefault();
    const i = parseLine(ajout);
    if (!i) return;
    const cle = cleLigne(i.name, i.unit);
    ajuster(cle, { ajoute: true, nom: i.name, unite: i.unit, qty: i.qty || null, retire: false });
    setAjout('');
  }

  function corriger(l: Ligne, texte: string) {
    setCorrige(null);
    const i = parseLine(`${texte} ${l.name}`);
    // shortcut: une correction dans une autre unité (« 2 paquets » pour des grammes) est ignorée ; ajouter l'article à la main dans ce cas.
    if (i && i.unit === l.unit) ajuster(l.cle, { qty: i.qty });
  }

  const feuilleTicket = photo && <FeuilleTicket photo={photo} estime={brut} enregistrer={actionsTickets.enregistrer} fermer={() => setPhoto(null)} />;
  if (galerie) return <><Tickets tickets={tickets} actions={actionsTickets} choisir={setPhoto} retour={() => { setGalerie(false); scrollTo(0, 0); }} />{feuilleTicket}</>;

  return (
    <div className="courses" ref={glisse} data-liste>
      {toutPris && <Confettis />}
      <div className="semaine">
        <button aria-label="Semaine précédente" onClick={() => changerSemaine(-1)}>‹</button>
        <span><strong>{nomSemaine(semaine)}</strong><span className="petit">{libelleSemaine(semaine)} · par rayon</span></span>
        <button aria-label="Semaine suivante" onClick={() => changerSemaine(1)}>›</button>
      </div>

      <Budget budget={budget} total={brut * coef} sansPrix={sansPrix.length} ouvrir={() => setRegler(true)} />
      {depasse(budget, brut * coef) && plats.length > 0 && <button className="bouton-doux" onClick={() => setChanger(true)}>Voir quoi changer</button>}
      <div className="deux-boutons">
        <PrendreTicket className="bouton-doux" choisir={setPhoto}><IconePhoto />Photo du ticket</PrendreTicket>
        <button className="bouton-doux" onClick={() => { setGalerie(true); scrollTo(0, 0); }}><IconeTicket />Mes tickets{tickets.length > 0 && ` (${tickets.length})`}</button>
      </div>
      {regler && <FeuilleBudget budget={budget} setBudget={setBudget} sansPrix={sansPrix} magasin={magasin} fermer={() => setRegler(false)} />}
      {changer && <FeuilleChanger plats={plats.flatMap((p) => (p.prix === null ? [] : [{ r: p.r!, prix: p.prix }]))} recettes={recettes} gouts={gouts} prixSi={prixSi} echanger={echanger} fermer={() => setChanger(false)} />}
      {feuilleTicket}

      {libres.length > 0 && (
        <div className="rappel-libres">
          <strong>Repas sans recette</strong>
          {libres.map((c) => <span key={`${c.jour}${c.moment}${c.plat}`}>{c.nom} · {JOURS[c.jour].toLowerCase()}. {nomMoment(c.moment)}</span>)}
          <span className="petit">Pense à ce qu'il te faut pour ces plats.</span>
        </div>
      )}

      {plats.length > 0 ? (
        <div className="plats">
          {plats.map(({ r, n, prix }) => (
            <button key={r!.id} aria-pressed={seul === r!.id} className={seul && seul !== r!.id ? 'plat pale' : 'plat'} onClick={() => setSeul(seul === r!.id ? null : r!.id)}>
              <span style={{ background: teintes.get(r!.id) }} />
              <strong>{r!.nom}</strong>
              <span className="petit">{n} portion{n > 1 ? 's' : ''}{prix !== null && ` · ${niveauPrix(prix)}`}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="petit">Rien au menu cette semaine : pose des recettes dans l'onglet Menu, la liste se fera toute seule.</p>
      )}

      {sansIngredients.map((id) => (
        <div key={id} className="alerte">
          <strong>{parId.get(id)?.name}</strong> : ingrédients non renseignés.{' '}
          <button className="souligne" onClick={() => ajouterIngredients(id)}>Les ajouter</button>
        </div>
      ))}

      {rayonsAffiches.map(({ ry, lignes }) => (
        <section key={ry} className="rayon" data-rayon={ry} style={{ background: FONDS_RAYON[ry] }}>
          <h2>{RAYONS[ry]}<small aria-label={`${lignes.filter((l) => l.coche).length} pris sur ${lignes.length}`}>{lignes.filter((l) => l.coche).length} / {lignes.length}</small></h2>
          <div className="articles">
            {lignes.length === 0 && <div className="depot">Lâche ici</div>}
            {lignes.map((l) => {
              const k = ordre.indexOf(l);
              return (
              <div key={l.cle} data-cle={l.cle} data-ligne data-tenue={gl.tenue === k || undefined} className={l.coche ? 'article coche' : 'article'} style={gl.style(k, false)}>
                <Poignee nom={l.name} {...gl.prendre(k)} />
                <button className="cocher" aria-pressed={l.coche} onClick={() => ajuster(l.cle, { coche: !l.coche })}>
                  <span className="case-a-cocher">{l.coche && <svg className="pop" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>}</span>
                  <span className="nom">{l.name}{environ(l.qty, l.unit, l.name) && <span className="environ"> {environ(l.qty, l.unit, l.name)}</span>}</span>
                </button>
                {corrige?.cle === l.cle ? (
                  <form onSubmit={(e) => { e.preventDefault(); corriger(l, corrige.texte); }}>
                    <input className="qty" autoFocus value={corrige.texte} onChange={(e) => setCorrige({ ...corrige, texte: e.target.value })} onBlur={() => corriger(l, corrige.texte)} aria-label={`Quantité de ${l.name}`} />
                  </form>
                ) : (
                  <button className="qty" aria-label={`Corriger la quantité de ${l.name}`} onClick={() => setCorrige({ cle: l.cle, texte: afficherQty(l.qty, l.unit, l.name) })}>
                    {afficherQty(l.qty, l.unit, l.name) || '–'}
                  </button>
                )}
                <button className="retirer" aria-label={`Retirer ${l.name} de la liste`} onClick={() => ajuster(l.cle, { retire: true })}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9AA596" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
              );
            })}
          </div>
        </section>
      ))}

      <form className="ajout-article" onSubmit={ajouterArticle}>
        <label className="cache" htmlFor="ajout-article">Ajouter un article</label>
        <ZoneFautes id="ajout-article" texte={ajout} setTexte={setAjout} placeholder="Ajouter un article (ex. 2 baguettes)" />
        <button className="principal" aria-label="Ajouter l'article">+</button>
      </form>

      {retires.length > 0 && (
        <div className="petit">
          {retires.length} article{retires.length > 1 ? 's' : ''} retiré{retires.length > 1 ? 's' : ''} ·{' '}
          <button className="souligne" onClick={() => retires.forEach((a) => ajuster(a.cle, { retire: false }))}>Tout remettre</button>
        </div>
      )}
      <p className="petit">Pas mis dans la liste, car on en a presque toujours : {BASIQUES.join(', ')}. Jette un œil au placard avant de partir.</p>
    </div>
  );
}
