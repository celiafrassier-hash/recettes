import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Categories } from './Carnet';
import { ZoneFautes } from './ZoneFautes';
import { chercher, couleurDe, couleursSemaine, type Recette } from './lib/carnet';
import { colonnes, fixe, JOURS, JOURS_LONGS, MAX_COLONNES, momentDe, MOMENTS, nomMoment, parMoment, type CaseLigne, type Choix, type Moment } from './lib/menu';
import { libelleSemaine, lundiDe } from './lib/semaines';
import { useDescendre } from './Poignee';

type Place = { jour: number; moment: Moment };
type Props = {
  personnes: number; // réglage « Je cuisine pour »
  semaine: Date; changerSemaine: (d: number) => void;
  cases: CaseLigne[]; recettes: Recette[]; categories: string[]; faites: Set<string>;
  choix: Choix | null; setChoix: (c: Choix | null) => void;
  toucherCase: (jour: number, moment: Moment, c?: Choix) => void;
  noter: (jour: number, moment: Moment, note: string) => Promise<void>;
  enlever: (jour: number, moment: Moment, plat?: number) => Promise<void>;
  deplacer: (de: Place, vers: Place, plat?: number) => Promise<void>;
  demande: Recette | null; ajouterIngredients: () => void; plusTard: () => void;
};
// Repas tenu du doigt : `leve` après l'appui long, puis il suit le doigt jusqu'à la case `cible`.
// `zones` = les autres cases, mesurées une fois au soulèvement (la page ne défile plus ensuite).
type Zone = { p: Place; b: DOMRect };
type Tenu = Place & { el: HTMLElement; x0: number; y0: number; dx: number; dy: number; leve: boolean; cible: Zone | null; zones: Zone[] };

const BEIGE = '#F6E7C8';
const APPUI_LONG = 350; // ms
const COLONNES = 'popote-colonnes'; // en plus de midi et soir : choix gardé dans ce téléphone
const lireColonnes = (): Moment[] => { try { return JSON.parse(localStorage.getItem(COLONNES) || '[]'); } catch { return []; } };
const MES_NOMS = 'popote-colonnes-noms'; // les 3 derniers noms écrits à la main (« Brunch ») : restent proposés une fois éteints
const lireNoms = (): Moment[] => { try { return JSON.parse(localStorage.getItem(MES_NOMS) || '[]'); } catch { return []; } };
const memePlace = (a: Place | null, b: Place) => !!a && a.jour === b.jour && a.moment === b.moment;

export function nomSemaine(lundi: Date): string {
  const ecart = Math.round((lundi.getTime() - lundiDe(new Date()).getTime()) / (7 * 864e5));
  return ecart === 0 ? 'Cette semaine' : ecart === 1 ? 'Semaine prochaine' : ecart === -1 ? 'Semaine dernière' : ecart > 0 ? `Dans ${ecart} semaines` : `Il y a ${-ecart} semaines`;
}

export default function Menu({ personnes, semaine, changerSemaine, cases, recettes, categories, faites, choix, setChoix, toucherCase, noter, enlever, deplacer, demande, ajouterIngredients, plusTard }: Props) {
  const passee = semaine < lundiDe(new Date());
  const nom = (id: string | null) => recettes.find((r) => r.id === id);
  // Dans la semaine, deux recettes différentes n'ont jamais la même couleur.
  const teintes = couleursSemaine(cases.flatMap((c) => nom(c.recette) ?? []));
  const teinte = (r: Recette) => teintes.get(r.id) ?? couleurDe(r);
  // Recettes déjà au menu cette semaine d'abord, puis le reste du carnet par ordre alphabétique.
  const auMenu = new Set(cases.map((c) => c.recette));
  // Feuille de choix : pour la rangée du haut, ou pour ajouter un plat à un repas précis.
  const [feuille, setFeuille] = useState<'rangee' | Place | null>(null);
  const choisie = choix && choix.recette !== 'plaisir' ? nom(choix.recette) : undefined;
  // Repas ouvert (appui long, ou toucher sans recette choisie) : ses plats, sa note, le supprimer.
  const [ouvert, setOuvert] = useState<Place | null>(null);
  // Un repas = un ou plusieurs plats (poulet moutarde + purée), dans l'ordre où on les a posés.
  const repasDe = (p: Place) => cases.filter((x) => x.jour === p.jour && x.moment === p.moment).sort((a, b) => a.plat - b.plat);
  const nomPlat = (c: CaseLigne) => (c.plaisir ? (c.nom ? `✎ ${c.nom}` : 'Plaisir') : nom(c.recette)?.nom ?? '') + (c.personnes > 1 ? ` · ${c.personnes} pers.` : '');
  const plats = ouvert ? repasDe(ouvert) : [];
  const couleurPlat = (c: CaseLigne) => { const r = nom(c.recette); return c.plaisir ? BEIGE : r ? teinte(r) : undefined; };
  // Repas ouvert en grand (appui long puis lâcher) : on en glisse un plat, ou on le supprime avec sa croix.
  const [separe, setSepare] = useState<(Place & { b: DOMRect }) | null>(null);
  const [vise, setVise] = useState<Place | null>(null);
  const [enVol, setEnVol] = useState<number | null>(null); // le plat qu'on glisse : lui seul pâlit dans sa case
  const [choisies, setChoisies] = useState(lireColonnes);
  const [mesNoms, setMesNoms] = useState(lireNoms);
  const [optionCols, setOptionCols] = useState(false);
  const cols = colonnes(cases, choisies);
  const basculerCol = (m: Moment) => {
    const x = choisies.includes(m) ? choisies.filter((c) => c !== m) : [...choisies, m];
    const noms = MOMENTS.includes(m) ? mesNoms : [m, ...mesNoms.filter((n) => n !== m)].slice(0, 3);
    setChoisies(x);
    setMesNoms(noms);
    try { localStorage.setItem(COLONNES, JSON.stringify(x)); localStorage.setItem(MES_NOMS, JSON.stringify(noms)); } catch { /* stockage bloqué : la colonne tient jusqu'à la fermeture */ }
  };

  // Appui long : sépare les plats. Appui long puis glisser : le déplace (il rejoint le repas où on le lâche).
  // Le suivi du doigt reste hors de React : seule la case bouge, le menu ne se redessine que si la case visée change.
  const geste = useRef<Tenu | null>(null);
  const [tenu, setTenu] = useState<{ de: Place; cible: Place | null } | null>(null);
  const minuteur = useRef(0);
  const sansClic = useRef(false); // le clic qui suit un appui long ne doit pas ajouter de plat
  const grille = useRef<HTMLDivElement>(null);
  // Repas soulevé : la page ne défile plus sous le doigt (il faut un écouteur « non passif », que React ne sait pas poser).
  useEffect(() => {
    const el = grille.current;
    const bloquer = (e: TouchEvent) => { if (geste.current?.leve) e.preventDefault(); };
    el?.addEventListener('touchmove', bloquer, { passive: false });
    return () => el?.removeEventListener('touchmove', bloquer);
  }, []);
  const lacher = () => {
    clearTimeout(minuteur.current);
    if (geste.current) geste.current.el.style.translate = '';
    geste.current = null;
    setTenu(null);
  };
  // Le repas part de là où le doigt l'a lâché et glisse jusqu'à sa nouvelle case.
  const atterrir = (t: Tenu, z: Zone) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const depuis = t.el.getBoundingClientRect();
    const arrivee = grille.current!.querySelector(`[data-jour="${z.p.jour}"][data-moment="${z.p.moment}"]`);
    arrivee?.animate(
      { translate: [`${depuis.left - z.b.left}px ${depuis.top - z.b.top}px`, '0px 0px'], scale: [1.06, 1], zIndex: [3, 3] },
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
  };
  const gestes = (p: Place) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      sansClic.current = false;
      if (e.button) return;
      const el = e.currentTarget, id = e.pointerId;
      const t: Tenu = { ...p, el, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, leve: false, cible: null, zones: [] };
      geste.current = t;
      minuteur.current = window.setTimeout(() => {
        t.leve = sansClic.current = true;
        t.zones = [...grille.current!.querySelectorAll<HTMLElement>('[data-jour]')].filter((c) => c !== el)
          .map((c) => ({ p: { jour: Number(c.dataset.jour), moment: c.dataset.moment! }, b: c.getBoundingClientRect() }));
        try { el.setPointerCapture(id); } catch { /* doigt déjà levé */ }
        navigator.vibrate?.(15);
        setTenu({ de: p, cible: null });
      }, APPUI_LONG);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const t = geste.current;
      if (!t) return;
      const dx = e.clientX - t.x0, dy = e.clientY - t.y0;
      // Le doigt bouge avant l'appui long : c'est la page qu'on fait défiler.
      if (!t.leve) { if (Math.hypot(dx, dy) > 10) lacher(); return; }
      t.dx = dx; t.dy = dy;
      t.el.style.translate = `${dx}px ${dy}px`;
      const cible = t.zones.find(({ b }) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) ?? null;
      if (cible !== t.cible) { t.cible = cible; setTenu({ de: p, cible: cible?.p ?? null }); }
    },
    onPointerUp: () => {
      const t = geste.current;
      if (t?.leve) {
        if (Math.hypot(t.dx, t.dy) < 12) { t.el.style.translate = ''; setSepare({ ...p, b: t.el.getBoundingClientRect() }); }
        else if (t.cible) { atterrir(t, t.cible); deplacer(p, t.cible.p); }
      }
      lacher();
    },
    onPointerCancel: lacher,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div className="menu">
      <div className="semaine">
        <button aria-label="Semaine précédente" onClick={() => changerSemaine(-1)}>‹</button>
        <span><strong>{nomSemaine(semaine)}</strong><span className="petit">{libelleSemaine(semaine)}</span></span>
        <button aria-label="Semaine suivante" onClick={() => changerSemaine(1)}>›</button>
      </div>

      {demande && (
        <div role="status" className="alerte demande">
          <span><strong>{demande.nom}</strong> n'a pas encore d'ingrédients : ils ne seront pas dans tes courses.</span>
          <div className="boutons">
            <button className="principal" onClick={ajouterIngredients}>Les ajouter</button>
            <button className="secondaire" onClick={plusTard}>Plus tard</button>
          </div>
        </div>
      )}

      {passee ? (
        <p className="petit">Semaine passée : pour t'en inspirer.</p>
      ) : (
        <div className="choix-recette">
          {choix ? (
            <div className="choisie" style={{ background: choisie ? teinte(choisie) : BEIGE }}>
              <strong>{choisie?.nom ?? (choix.nom ? `✎ ${choix.nom}` : 'Plaisir')}{choix.personnes > 1 ? ` · ${choix.personnes} pers.` : ''}</strong>
              <button className="lien-bouton" onClick={() => setFeuille('rangee')}>Changer</button>
              <button className="croix" aria-label="Ne plus poser cette recette" onClick={() => setChoix(null)}>×</button>
            </div>
          ) : (
            <button className="principal plein choisir" onClick={() => setFeuille('rangee')}>+ Choisir une recette</button>
          )}
          <span className="petit centre">{choix ? 'Touche les repas où tu la manges' : 'Touche un repas pour l’ouvrir. Reste appuyée pour séparer ses plats, les déplacer ou les supprimer.'}</span>
        </div>
      )}

      <div className={cols.length > 3 ? 'grille-menu serre' : 'grille-menu'} ref={grille} style={{ gridTemplateColumns: `44px repeat(${cols.length}, minmax(0, 1fr))` }}>
        {passee ? <span /> : (
          <button className="option-colonnes" aria-label="Choisir les colonnes du menu" onClick={() => setOptionCols(true)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 5h10M18 5h3M3 12h3M11 12h10M3 19h10M18 19h3" /><circle cx="15.5" cy="5" r="2.5" /><circle cx="8.5" cy="12" r="2.5" /><circle cx="15.5" cy="19" r="2.5" /></svg>
          </button>
        )}
        {cols.map((m) => <span key={m} className="petit centre nom-colonne">{nomMoment(m)}</span>)}
        {JOURS.map((j, jour) => {
          const date = new Date(semaine);
          date.setDate(date.getDate() + jour);
          const auj = date.toDateString() === new Date().toDateString();
          const passe = !auj && date < new Date();
          return (
          <div key={j} className={['jour', auj && 'auj', passe && 'passe'].filter(Boolean).join(' ')}>
            <span className="nom-jour">{j}<span className="date-jour">{date.getDate()}</span></span>
            {cols.map((moment) => {
              const p = { jour, moment };
              const repas = repasDe(p);
              const c = repas[0];
              const texte = repas.map(nomPlat).join(' + ');
              const souleve = !!tenu && memePlace(tenu.de, p);
              const visee = (!!tenu && !souleve && memePlace(tenu.cible, p)) || memePlace(vise, p);
              return (
                <button key={moment} className={['case', c && 'pleine', souleve && 'souleve', visee && 'visee', repas.length > 1 && 'plusieurs', memePlace(separe, p) && (enVol === null || repas.length === 1) && 'separee'].filter(Boolean).join(' ')}
                  disabled={passee} data-jour={jour} data-moment={moment}
                  style={{ background: repas.length > 1 ? 'none' : c && couleurPlat(c) }}
                  aria-label={`${j} ${nomMoment(moment)} : ${texte || 'vide'}${c?.note ? ', ' + c.note : ''}`}
                  {...(c && !passee ? gestes(p) : {})}
                  onClick={() => {
                    if (sansClic.current) { sansClic.current = false; return; }
                    if (choix) toucherCase(jour, moment);
                    else if (c) setOuvert(p);
                    else setFeuille(p);
                  }}>
                  {repas.length > 1 ? repas.map((x) => <span key={x.plat} className={enVol === x.plat && memePlace(separe, p) ? 'plat-case part' : 'plat-case'} style={{ background: couleurPlat(x) }}>{nomPlat(x)}</span>) : texte}
                  {c?.note && <span className="note-case">{c.note}</span>}
                  {!c && !passee && <span className="plus-case" aria-hidden="true">+</span>}
                </button>
              );
            })}
          </div>
          );
        })}
      </div>

      {ouvert && plats.length > 0 && (
        <FeuilleRepas key={`${ouvert.jour}${ouvert.moment}`} titre={`${JOURS_LONGS[ouvert.jour]} ${nomMoment(ouvert.moment)}`} plats={plats} nomPlat={nomPlat}
          ajouter={() => setFeuille(ouvert)}
          retirer={(plat) => enlever(ouvert.jour, ouvert.moment, plat)}
          supprimer={() => { enlever(ouvert.jour, ouvert.moment); setOuvert(null); }}
          fermer={(note) => { if (note !== (plats[0].note ?? '')) noter(ouvert.jour, ouvert.moment, note); setOuvert(null); }} />
      )}

      {separe && repasDe(separe).length > 0 && (
        <PlatsSepares de={separe} plats={repasDe(separe)} nomPlat={nomPlat} couleur={couleurPlat} viser={setVise} tenir={setEnVol}
          retirer={(plat) => enlever(separe.jour, separe.moment, plat)}
          deplacer={(vers, plat) => deplacer(separe, vers, plat)}
          fermer={() => { setSepare(null); setVise(null); }} />
      )}

      {optionCols && (
        <FeuilleColonnes choisies={choisies} mesNoms={mesNoms} occupees={cases.map((c) => c.moment)} basculer={basculerCol} fermer={() => setOptionCols(false)} />
      )}

      {feuille && (
        <FeuilleChoix recettes={recettes} categories={categories} auMenu={auMenu} faites={faites}
          choisir={(recette, nomLibre) => {
            const c = { recette, personnes, ...(nomLibre ? { nom: nomLibre } : {}) };
            if (feuille === 'rangee') setChoix(c);
            else toucherCase(feuille.jour, feuille.moment, c);
            setFeuille(null);
          }} fermer={() => setFeuille(null)} />
      )}
    </div>
  );
}

// Repas ouvert en grand au-dessus de sa case, comme un dossier d'applis : glisser un plat vers un autre repas, ou × pour le supprimer.
function PlatsSepares({ de, plats, nomPlat, couleur, viser, tenir, retirer, deplacer, fermer }: {
  de: Place & { b: DOMRect }; plats: CaseLigne[]; nomPlat: (c: CaseLigne) => string; couleur: (c: CaseLigne) => string | undefined;
  viser: (p: Place | null) => void; tenir: (plat: number | null) => void;
  retirer: (plat: number) => void; deplacer: (vers: Place, plat: number) => void; fermer: () => void;
}) {
  const geste = useRef<{ plat: number; x0: number; y0: number; x: number; y: number; leve: boolean; cible: Place | null } | null>(null);
  const dossier = useRef<HTMLDivElement>(null);
  const vol = useRef<HTMLDivElement>(null);
  const [glisse, setGlisse] = useState<CaseLigne | null>(null);
  // Centré sur la case, sans sortir de l'écran.
  useLayoutEffect(() => {
    const el = dossier.current!;
    const pose = (milieu: number, taille: number, ecran: number) => Math.max(12, Math.min(milieu - taille / 2, ecran - 12 - taille));
    const x = de.b.left + de.b.width / 2, y = de.b.top + de.b.height / 2;
    const gauche = pose(x, el.offsetWidth, innerWidth), haut = pose(y, el.offsetHeight, innerHeight);
    Object.assign(el.style, { left: `${gauche}px`, top: `${haut}px`, transformOrigin: `${x - gauche}px ${y - haut}px` });
  }, [de, plats.length]);
  // Le nom du plat reste au-dessus du doigt ; la case dessous est relue à chaque fois, car la page peut défiler.
  const suivre = () => {
    const g = geste.current;
    if (!g?.leve) return;
    if (vol.current) Object.assign(vol.current.style, { left: `${Math.max(90, Math.min(g.x, innerWidth - 90))}px`, top: `${Math.max(76, g.y)}px` });
    const c = [...document.querySelectorAll<HTMLElement>('.grille-menu [data-jour]')].find((el) => {
      const b = el.getBoundingClientRect();
      return g.x >= b.left && g.x <= b.right && g.y >= b.top && g.y <= b.bottom;
    });
    const p = c ? { jour: Number(c.dataset.jour), moment: c.dataset.moment! } : null;
    const cible = p && !memePlace(p, de) ? p : null;
    if (cible ? !memePlace(g.cible, cible) : g.cible) { g.cible = cible; viser(cible); }
  };
  // Près du haut ou de la barre du bas, la page défile sous le doigt.
  useEffect(() => {
    if (!glisse) return;
    suivre();
    let image = requestAnimationFrame(function defiler() {
      const y = geste.current?.y ?? innerHeight / 2;
      const pas = y < 60 ? -7 : y > innerHeight - 110 ? 7 : 0;
      if (pas) { scrollBy(0, pas); suivre(); }
      image = requestAnimationFrame(defiler);
    });
    return () => cancelAnimationFrame(image);
  }, [glisse]);
  const finir = (e: React.PointerEvent) => {
    const g = geste.current;
    if (!g) return;
    geste.current = null;
    setGlisse(null);
    tenir(null);
    viser(null);
    if (e.type === 'pointerup' && g.cible) { deplacer(g.cible, g.plat); fermer(); }
  };
  return (
    <div className="voile-plats" onClick={(e) => e.target === e.currentTarget && fermer()}>
      <div ref={dossier} className={glisse ? 'plats-separes cache-dossier' : 'plats-separes'} role="group" aria-label="Plats du repas">
        {plats.map((c) => (
          <div key={c.plat} className="plat-separe" style={{ background: couleur(c) }}
            onPointerDown={(e) => {
              if (e.button || geste.current) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              geste.current = { plat: c.plat, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, leve: false, cible: null };
            }}
            onPointerMove={(e) => {
              const g = geste.current;
              if (!g) return;
              g.x = e.clientX; g.y = e.clientY;
              if (!g.leve) {
                if (Math.hypot(g.x - g.x0, g.y - g.y0) < 6) return;
                g.leve = true;
                setGlisse(c);
                tenir(c.plat);
              }
              suivre();
            }}
            onPointerUp={finir} onPointerCancel={finir} onContextMenu={(e) => e.preventDefault()}>
            <span>{nomPlat(c)}</span>
            <button aria-label={`Supprimer ${nomPlat(c)} de ce repas`} onPointerDown={(e) => e.stopPropagation()} onClick={() => { retirer(c.plat); if (plats.length === 1) fermer(); }}>×</button>
          </div>
        ))}
      </div>
      {glisse && <div ref={vol} className="plat-vole" style={{ background: couleur(glisse) }}>{nomPlat(glisse)}</div>}
    </div>
  );
}

// Colonnes en plus de midi et soir : des idées, ou un nom à soi.
function FeuilleColonnes({ choisies, mesNoms, occupees, basculer, fermer }: { choisies: Moment[]; mesNoms: Moment[]; occupees: Moment[]; basculer: (m: Moment) => void; fermer: () => void }) {
  const { part, partir, tirer, style } = useDescendre(fermer);
  const [autre, setAutre] = useState<string | null>(null);
  const actives = [...new Set([...choisies, ...occupees])].filter((m) => !fixe(m));
  const plein = actives.length >= MAX_COLONNES - 2;
  const lignes = [...new Set([...MOMENTS.filter((m) => !fixe(m)), ...mesNoms, ...actives])].sort(parMoment);
  const ajouter = (e: React.FormEvent) => {
    e.preventDefault();
    const m = momentDe(autre ?? '', [...actives, ...mesNoms]);
    if (!m) return;
    if (!fixe(m) && !actives.includes(m)) basculer(m);
    setAutre(null);
  };
  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label="Colonnes du menu" className="feuille repas" onClick={(e) => e.stopPropagation()} style={style}>
        <div className="haut-choix" {...tirer}><span className="poignee-feuille" aria-hidden="true" /></div>
        <h2>Colonnes du menu</h2>
        <span className="petit" role="status">{plein ? 'Maximum atteint. Éteins une colonne pour en mettre une autre.' : `En plus de midi et soir, ${MAX_COLONNES - 2} colonnes au maximum.`}</span>
        <div className="liste-qui">
          {lignes.map((m) => {
            const occupee = occupees.includes(m), oui = actives.includes(m);
            return (
              <button key={m} role="switch" aria-checked={oui} disabled={occupee || (plein && !oui)} onClick={() => basculer(m)}>
                <span className="nom-colonne">{nomMoment(m)}{occupee && <span className="petit">Des repas y sont posés cette semaine</span>}</span><span className="interrupteur" aria-hidden="true" />
              </button>
            );
          })}
          {autre === null && (
            <button disabled={plein} onClick={() => setAutre('')}><span>Autre…</span></button>
          )}
        </div>
        {autre !== null && (
          <form className="nouvelle-cat" onSubmit={ajouter}>
            <ZoneFautes texte={autre} setTexte={setAutre} placeholder="Brunch, encas…" aria-label="Nom de la nouvelle colonne" maxLength={14} autoFocus />
            <button className="principal">Ajouter</button>
          </form>
        )}
        <button className="secondaire ajout-plat" onClick={partir}>OK</button>
      </div>
    </div>
  );
}

// Feuille d'un repas : ses plats, en ajouter un, sa note (enregistrée en fermant), le supprimer.
function FeuilleRepas({ titre, plats, nomPlat, ajouter, retirer, supprimer, fermer }: {
  titre: string; plats: CaseLigne[]; nomPlat: (c: CaseLigne) => string;
  ajouter: () => void; retirer: (plat: number) => void; supprimer: () => void; fermer: (note: string) => void;
}) {
  const [note, setNote] = useState(plats[0].note ?? '');
  const { part, partir, tirer, style } = useDescendre(() => fermer(note.trim()));
  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label={`Repas du ${titre}`} className="feuille repas" onClick={(e) => e.stopPropagation()} style={style}>
        <div className="haut-choix" {...tirer}>
          <span className="poignee-feuille" aria-hidden="true" />
          <button className="fermer" aria-label="Fermer" onClick={partir}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <h2 className="titre-repas">{titre}</h2>
        {plats.map((p) => (
          <div key={p.plat} className="plat-repas">
            <span>{nomPlat(p)}</span>
            {plats.length > 1 && <button className="lien-bouton rouge" onClick={() => retirer(p.plat)}>Retirer</button>}
          </div>
        ))}
        <button className="secondaire ajout-plat" onClick={ajouter}>+ Ajouter un plat</button>
        <form onSubmit={(e) => { e.preventDefault(); partir(); }}>
          <label className="champ"><span>Une note</span>
            <ZoneFautes aria-label="Une note" texte={note} setTexte={setNote} placeholder="+ 200 g haricots verts (va dans les courses)" maxLength={200} /></label>
        </form>
        <p className="petit">Pour changer un plat de jour : dans le menu, reste appuyée sur le repas. Il s'ouvre en grand, glisse le plat que tu veux.</p>
        <button className="lien-bouton rouge" onClick={supprimer}>Supprimer le repas</button>
      </div>
    </div>
  );
}

// Feuille qui monte du bas : chercher une recette (nom, mots-clés, ingrédients) ou filtrer par catégorie.
function FeuilleChoix({ recettes, categories, auMenu, faites, choisir, fermer }: {
  recettes: Recette[]; categories: string[]; auMenu: Set<string | null>; faites: Set<string>;
  choisir: (recette: Choix['recette'], nom?: string) => void; fermer: () => void;
}) {
  const [q, setQ] = useState('');
  const [libre, setLibre] = useState('');
  const [cat, setCat] = useState('');
  const liste = chercher(recettes, q, cat).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const ligne = (r: Recette) => (
    <button key={r.id} className="ligne-recette" onClick={() => choisir(r.id)}>
      <span className="carre" style={{ background: couleurDe(r) }}>{r.photo ? <img src={r.photo} alt="" loading="lazy" /> : r.nom.trim()[0]?.toUpperCase()}</span>
      <span><strong>{r.nom}</strong><span className="petit">{faites.has(r.id) ? 'Déjà faite' : 'À tester'}</span></span>
    </button>
  );
  const { part, partir, tirer, style } = useDescendre(fermer);
  const deja = liste.filter((r) => auMenu.has(r.id));
  const reste = liste.filter((r) => !auMenu.has(r.id));
  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label="Choisir une recette" className="feuille choix" onClick={(e) => e.stopPropagation()} style={style}>
        <div className="haut-choix" {...tirer}>
          <span className="poignee-feuille" aria-hidden="true" />
          <button className="fermer" aria-label="Fermer" onClick={partir}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        {/* Un plat qu'on sait faire, sans fiche : il va au menu avec son nom, et en rappel dans les courses. */}
        <form className="repas-libre" onSubmit={(e) => { e.preventDefault(); const n = libre.trim().slice(0, 60); if (n) choisir('plaisir', n); }}>
          <label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" /></svg>
            <span className="cache">Écrire un plat sans recette</span>
            <ZoneFautes aria-label="Écrire un plat sans recette" texte={libre} setTexte={setLibre} maxLength={60} placeholder="Écris un plat (ex. haricots patates)" />
          </label>
          <button className="principal" aria-label="Mettre ce plat au menu" disabled={!libre.trim()}>+</button>
        </form>
        <label className="recherche">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span className="cache">Chercher une recette</span>
          <ZoneFautes type="search" aria-label="Chercher une recette" texte={q} setTexte={setQ} placeholder="Chercher…" />
        </label>
        <Categories recettes={recettes} categories={categories} cat={cat} setCat={setCat} />
        {!q && !cat && (
          <button className="ligne-recette" onClick={() => choisir('plaisir')}>
            <span className="carre" style={{ background: BEIGE }}>P</span>
            <span><strong>Plaisir</strong><span className="petit">On improvise</span></span>
          </button>
        )}
        {deja.length > 0 && <><span className="etiquette">Déjà au menu</span>{deja.map(ligne)}</>}
        {reste.length > 0 && <><span className="etiquette">Le carnet</span>{reste.map(ligne)}</>}
        {liste.length === 0 && <p className="petit">Aucune recette trouvée.</p>}
      </div>
    </div>
  );
}
