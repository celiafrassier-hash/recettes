import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import Ajout, { type Ajouter } from './Ajout';
import Carnet from './Carnet';
import Connexion from './Connexion';
import Courses from './Courses';
import Fiche from './Fiche';
import type { Rayon } from './lib/aliments';
import { norm } from './lib/texte';
import { couleurDe, couleursSemaine, habiller, toutesCategories, type Membre, type Recette, type Statut } from './lib/carnet';
import { GOUTS_VIDES, type Gouts } from './lib/gouts';
import { cleLien, extraireLien } from './lib/liens';
import { colonnes, JOURS_LONGS, nomMoment, reunir, toucher, type AjLigne, type CaseLigne, type Choix, type Moment } from './lib/menu';
import { reduire } from './lib/photo';
import { cleSemaine, lundiDe, semaineParDefaut } from './lib/semaines';
import { supabase } from './lib/supabase';
import type { Ticket } from './lib/tickets';
import Menu from './Menu';
import { couper } from './lib/notifs';
import Nouveautes from './Nouveautes';
import Parametres, { PARENTE, TITRES, type Page } from './Parametres';
import Raccourci from './Raccourci';
import { rienOuvert, useRetour } from './Retour';
import type { ActionsTickets } from './Tickets';

type Onglet = 'carnet' | 'menu' | 'courses';
type Donnees = { email: string; membres: (Membre & { email: string })[]; recettes: Recette[]; statuts: Statut[]; cases: CaseLigne[]; ajustements: AjLigne[]; categories?: string[]; rayons?: Record<string, Rayon>; tickets?: Ticket[] };

// Copie dans le téléphone : l'appli s'ouvre au magasin sans réseau (§2.6).
const COPIE = 'popote-copie';
// Coches et × faits sans réseau : envoyés au retour du réseau.
const FILE = 'popote-file';
// Régime et goûts, avec « envoye: false » tant que le serveur ne les a pas.
const GOUTS = 'popote-gouts';
type GoutsGardes = { email: string; valeur: Gouts; envoye: boolean };
const lire = <T,>(cle: string, defaut: T): T => {
  try {
    return JSON.parse(localStorage.getItem(cle) || 'null') ?? defaut;
  } catch {
    return defaut;
  }
};
const ecrire = (cle: string, v: unknown) => {
  try {
    localStorage.setItem(cle, JSON.stringify(v));
  } catch {
    /* stockage plein ou bloqué : l'appli marche quand même en ligne */
  }
};

// Essais de l'étape 1, gardés dans le téléphone : proposés une fois pour passer dans le carnet partagé.
type Essai = { cle: string; lien: string; motsCles: string };
const STOCK = 'recettes-essais';

// Lien reçu par le menu Partager d'Android (Web Share Target) ; undefined = rien partagé.
function lirePartage(): string | null | undefined {
  const p = new URLSearchParams(location.search);
  if (!p.get('title') && !p.get('text') && !p.get('url')) return undefined;
  history.replaceState(null, '', location.pathname);
  return extraireLien(p.get('url'), p.get('text'), p.get('title'));
}

// Le raccourci ne sert que sur iPhone/iPad (Android a Popote dans Partager). iPad récent se dit « Mac » avec écran tactile.
const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const ERREUR = 'Pas enregistré (réseau ?). Réessaie.';

async function envoyerGouts() {
  const g = lire<GoutsGardes | null>(GOUTS, null);
  if (!g || g.envoye) return;
  const { error } = await supabase.from('reglage').upsert({ valeur: g.valeur });
  // Changés pendant l'envoi : ils repartiront.
  if (!error && JSON.stringify(lire(GOUTS, null)) === JSON.stringify(g)) ecrire(GOUTS, { ...g, envoye: true });
}

// Coches et corrections en attente : envoyées l'une après l'autre, effacées de la file seulement si elles n'ont pas rechangé entre-temps.
let envoiFile: Promise<void> = Promise.resolve();
function envoyerFile() {
  return (envoiFile = envoiFile.then(async () => {
    const file: AjLigne[] = lire(FILE, []);
    if (!file.length) return;
    const { error } = await supabase.from('ajustement').upsert(file);
    const partis = error ? [] : file;
    // Refusé par le serveur (pas une coupure) : une ligne fautive ne doit pas bloquer les autres.
    if (error?.code) for (const l of file) if (!(await supabase.from('ajustement').upsert(l)).error) partis.push(l);
    const fait = new Set(partis.map((l) => JSON.stringify(l)));
    ecrire(FILE, lire<AjLigne[]>(FILE, []).filter((l) => !fait.has(JSON.stringify(l))));
  }).catch(() => {}));
}
// Supabase rend 1000 lignes au plus par demande : au-delà, on demande la suite.
async function toutLire(table: string, ...ordre: string[]) {
  const data = [];
  for (;;) {
    let q = supabase.from(table).select('*');
    for (const o of ordre) q = q.order(o);
    const r = await q.range(data.length, data.length + 999);
    if (r.error) return { data: null, error: r.error };
    data.push(...r.data);
    if (r.data.length < 1000) return { data, error: null };
  }
}
const memeLigne = (a: AjLigne) => (b: AjLigne) => a.semaine === b.semaine && a.cle === b.cle;

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [d, setD] = useState<Donnees | null>(null);
  const [onglet, setOnglet] = useState<Onglet>('carnet');
  const [semaine, setSemaine] = useState(() => semaineParDefaut(new Date()));
  const defaut = useRef(cleSemaine(semaine)); // dernière « semaine ouverte par défaut » connue
  const [choix, setChoix] = useState<Choix | null>(null);
  const [demande, setDemande] = useState<string | null>(null); // recette sans ingrédients posée au menu
  const [ouverte, setOuverte] = useState<{ id: string; ingredients?: boolean } | null>(null);
  // Animations du carnet : rebond de la carte ajoutée ou remplie, barres pendant la lecture du lien.
  const [nouvelle, setNouvelle] = useState<string | null>(null);
  const [lecture, setLecture] = useState<string | null>(null);
  const rebond = (id: string) => {
    setNouvelle(id);
    setTimeout(() => setNouvelle((x) => (x === id ? null : x)), 1200);
  };
  const [ajout, setAjout] = useState<{ lien?: string | null } | null>(() => {
    const lien = lirePartage();
    return lien === undefined ? null : { lien };
  });
  const [message, setMessage] = useState('');
  const [param, setParam] = useState<Page | null>(null); // page Paramètres ouverte ; null = fermée
  const [gouts, setGouts] = useState<Gouts>(GOUTS_VIDES);
  const envoiGouts = useRef(0);
  const [raccourci, setRaccourci] = useState(false);
  const [essais, setEssais] = useState<Essai[]>(() => lire(STOCK, []));
  const enCours = useRef(false);
  const envois = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const modifs = useRef(0); // compte les changements, pour repérer ceux faits pendant un chargement
  const touchees = useRef<AjLigne[]>([]); // lignes des courses changées depuis le début du chargement
  const maj = useCallback((f: (d: Donnees) => Donnees, compter = true) => {
    if (compter) modifs.current++;
    setD((avant) => {
      if (!avant) return avant;
      const apres = f(avant);
      ecrire(COPIE, apres);
      return apres;
    });
  }, []);

  const charger = useCallback(async (email: string) => {
    if (enCours.current) return;
    enCours.current = true;
    touchees.current = lire(FILE, []);
    await envoyerFile();
    await envoyerGouts();
    await envois.current; // un repas déplacé finit de s'enregistrer avant qu'on relise le menu
    const avant = modifs.current;
    const [m, r, s, c, a, k, ry, rg, tk] = await Promise.all([
      supabase.from('membre').select('*').order('prenom'), // « * » : marche avant comme après supabase/maj-parametres.sql
      supabase.from('recette').select('*').order('creee_le', { ascending: false }),
      toutLire('statut', 'recette', 'membre'),
      // « * » : marche avant comme après la colonne `nom` (supabase/maj-repas-libre.sql).
      toutLire('case_menu', 'semaine', 'jour', 'moment', 'plat'),
      toutLire('ajustement', 'semaine', 'cle'),
      supabase.from('categorie').select('nom').order('nom'),
      supabase.from('rayon_aliment').select('cle, rayon'),
      supabase.from('reglage').select('valeur').maybeSingle(),
      supabase.from('ticket').select('*'), // erreur tant que supabase/maj-tickets.sql n'est pas collé
    ]);
    enCours.current = false;
    if (m.error || r.error || s.error || c.error || a.error || k.error) {
      const copie = lire<Donnees | null>(COPIE, null);
      if (copie?.email === email) setD((x) => x ?? copie);
      return setMessage('Pas de réseau : tu vois la dernière version gardée.');
    }
    // Menu ou carnet changé pendant la lecture : ce qu'on vient de lire est peut-être déjà vieux, on relit.
    if (modifs.current !== avant) return charger(email);
    // Les coches faites depuis le début du chargement gardent le dessus sur ce que dit le serveur.
    const siennes = touchees.current;
    const ajustements = [...a.data.filter((x) => !siennes.some(memeLigne(x))), ...siennes];
    const tout = { email, membres: m.data, recettes: r.data, statuts: s.data, cases: c.data, ajustements, categories: k.data.map((x) => x.nom), rayons: Object.fromEntries((ry.data ?? []).map((x) => [x.cle, x.rayon])), tickets: tk.data ?? undefined };
    ecrire(COPIE, tout);
    setD(tout);
    const attente = lire<GoutsGardes | null>(GOUTS, null);
    if (rg.data && (attente?.envoye ?? true)) {
      const valeur: Gouts = { ...GOUTS_VIDES, ...rg.data.valeur };
      ecrire(GOUTS, { email, valeur, envoye: true });
      setGouts(valeur);
    }
  }, []);

  // Recharge à l'ouverture, au retour sur l'appli et au retour du réseau (l'autre a pu ajouter une recette).
  useEffect(() => {
    const email = session?.user.email?.toLowerCase();
    if (!email) return;
    const copie = lire<Donnees | null>(COPIE, null);
    if (copie?.email === email) setD((x) => x ?? copie);
    const gardes = lire<GoutsGardes | null>(GOUTS, null);
    if (gardes?.email === email) setGouts({ ...GOUTS_VIDES, ...gardes.valeur });
    else localStorage.removeItem(GOUTS);
    charger(email);
    const revenir = () => {
      if (document.visibilityState !== 'visible') return;
      // Popote restée ouverte depuis la semaine passée (sauf feuille ouverte : sa note irait dans la mauvaise semaine).
      const neuve = semaineParDefaut(new Date());
      if (cleSemaine(neuve) !== defaut.current && rienOuvert()) {
        defaut.current = cleSemaine(neuve);
        setSemaine((s) => (s < neuve ? neuve : s));
      }
      charger(email);
    };
    document.addEventListener('visibilitychange', revenir);
    window.addEventListener('online', revenir);
    return () => {
      document.removeEventListener('visibilitychange', revenir);
      window.removeEventListener('online', revenir);
    };
  }, [session, charger]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(t);
  }, [message]);
  // Dernier repas déplacé ou supprimé : ce qu'il y avait avant, le temps de toucher « Annuler ».
  const [retour, setRetour] = useState<{ texte: string; semaine: string; places: { jour: number; moment: Moment }[]; avant: CaseLigne[] } | null>(null);
  useEffect(() => {
    if (!retour) return;
    const t = setTimeout(() => setRetour(null), 6000);
    return () => clearTimeout(t);
  }, [retour]);

  const membres = habiller(d?.membres ?? []);
  const moi = membres.find((m) => m.email === d?.email);
  const recettes = d?.recettes ?? [];
  const sem = cleSemaine(semaine);

  const ajouter: Ajouter = async (nouvelle) => {
    const deja = nouvelle.cle_lien && recettes.find((r) => r.cle_lien === nouvelle.cle_lien);
    if (deja) {
      setAjout(null);
      setOuverte({ id: deja.id });
      return setMessage('Déjà dans le carnet');
    }
    const { data, error } = await supabase.from('recette').insert(nouvelle).select().single();
    if (error?.code === '23505') {
      await charger(d!.email); // ajoutée entre-temps par l'autre
      return 'Déjà dans le carnet : elle vient d’être ajoutée.';
    }
    if (error) return ERREUR;
    maj((x) => ({ ...x, recettes: [data, ...x.recettes] }));
    setAjout(null);
    setMessage('Enregistrée ✓');
    rebond(data.id);
    if (data.lien) remplirDepuisLien(data);
  };

  // Ingrédients, étapes et photo repris du post Insta ou du site web par la fonction « ajout ». Sans réponse : la recette reste lien + nom.
  async function remplirDepuisLien(r: Recette) {
    setLecture(r.id);
    const { data } = await supabase.functions.invoke<Recette | null>('ajout', { body: { remplir: r.id } }).catch(() => ({ data: null }));
    setLecture(null);
    if (!data) return;
    rebond(r.id);
    maj((x) => ({ ...x, recettes: x.recettes.map((y) => (y.id === r.id ? data : y)) }));
    setMessage(`Recette reprise ${r.type === 'insta' ? 'de la légende' : 'du site'} ✓ À relire`);
  }

  async function modifier(id: string, patch: Partial<Recette>) {
    const avant = recettes.find((r) => r.id === id);
    maj((x) => ({ ...x, recettes: x.recettes.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
    const { data, error } = await supabase.from('recette').update(patch).eq('id', id).select().single();
    if (error) {
      if (avant) maj((x) => ({ ...x, recettes: x.recettes.map((r) => (r.id === id ? avant : r)) }));
      setMessage(ERREUR);
      return false;
    }
    maj((x) => ({ ...x, recettes: x.recettes.map((r) => (r.id === id ? data : r)) }));
    if (patch.ingredients?.length && demande === id) setDemande(null);
    return true;
  }

  const effacerPhoto = async (adresse?: string | null) => {
    const chemin = adresse?.split('/photos/')[1];
    if (chemin) await supabase.storage.from('photos').remove([decodeURIComponent(chemin)]);
  };

  // Photo du plat : réduite dans le téléphone, rangée dans le stockage « photos », l'ancienne est effacée.
  async function photo(r: Recette, f: File | null) {
    if (f) {
      let blob: Blob;
      try {
        blob = await reduire(f);
      } catch {
        return setMessage('Cette photo ne peut pas être lue. Essaie une autre.');
      }
      const chemin = `${r.id}/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('photos').upload(chemin, blob, { contentType: 'image/jpeg' });
      if (error) return setMessage('Photo pas envoyée (réseau ?). Réessaie.');
      const photo = supabase.storage.from('photos').getPublicUrl(chemin).data.publicUrl;
      // Recette pas enregistrée : elle garde l'ancienne photo, c'est la nouvelle qu'on efface.
      if (!(await modifier(r.id, { photo }))) return effacerPhoto(photo);
    } else if (!(await modifier(r.id, { photo: null }))) return;
    await effacerPhoto(r.photo);
  }

  async function marquer(id: string, fait: boolean) {
    const ligne: Statut = { recette: id, membre: moi!.id, valeur: fait ? 'deja_faite' : 'a_tester' };
    const { error } = await supabase.from('statut').upsert(ligne);
    if (error) return setMessage(ERREUR);
    maj((x) => ({ ...x, statuts: [...x.statuts.filter((s) => !(s.recette === id && s.membre === ligne.membre)), ligne] }));
  }

  async function supprimer(id: string) {
    const auMenu = d!.cases.some((c) => c.recette === id);
    const { error } = await supabase.from('recette').delete().eq('id', id);
    if (error) return setMessage('Pas supprimée (réseau ?). Réessaie.');
    void effacerPhoto(recettes.find((r) => r.id === id)?.photo);
    maj((x) => ({ ...x, recettes: x.recettes.filter((r) => r.id !== id), cases: x.cases.filter((c) => c.recette !== id) }));
    setOuverte(null);
    setMessage(auMenu ? 'Recette supprimée : ses cases du menu sont vidées' : 'Recette supprimée');
  }

  // Ajoute un plat au repas : la recette choisie dans la rangée, ou `c` choisie depuis le repas lui-même.
  async function toucherCase(jour: number, moment: Moment, c: Choix | null = choix) {
    if (!c) return setMessage('Choisis d’abord une recette');
    const repas = d!.cases.filter((x) => x.semaine === sem && x.jour === jour && x.moment === moment);
    const geste = toucher(repas, c);
    if (geste.action === 'deja') return setMessage('Déjà dans ce repas');
    setRetour(null); // annuler après un ajout effacerait ce plat
    const plaisir = c.recette === 'plaisir';
    // La note est celle du repas : un plat ajouté la reprend.
    const ligne: CaseLigne = { semaine: sem, jour, moment, plat: geste.plat, recette: plaisir ? null : c.recette, plaisir, personnes: c.personnes, note: repas[0]?.note ?? null, ...(plaisir && c.nom ? { nom: c.nom } : {}) };
    const { error } = await supabase.from('case_menu').upsert(ligne);
    if (error) return setMessage(ERREUR);
    maj((x) => ({ ...x, cases: [...x.cases.filter((y) => !(y.semaine === sem && y.jour === jour && y.moment === moment && y.plat === geste.plat)), ligne] }));
    const r = recettes.find((x) => x.id === ligne.recette);
    if (r && !r.ingredients.length) setDemande(r.id);
  }

  // Repas (ou un seul de ses plats) glissé sur un autre jour : il y va, ou rejoint le repas déjà posé là.
  // Affiché tout de suite, enregistré ensuite ; remis en place si le réseau refuse.
  function deplacer(de: { jour: number; moment: Moment }, vers: { jour: number; moment: Moment }, plat?: number) {
    const du = (p: typeof de) => (x: CaseLigne) => x.semaine === sem && x.jour === p.jour && x.moment === p.moment;
    const part = (x: CaseLigne) => du(de)(x) && (plat === undefined || x.plat === plat);
    const depart = d!.cases.filter(part), arrivee = d!.cases.filter(du(vers));
    // La note est celle du repas : elle reste avec les plats qui restent.
    const reste = d!.cases.some((x) => du(de)(x) && !part(x));
    const lignes = reunir(reste ? depart.map((c) => ({ ...c, note: null })) : depart, arrivee, vers.jour, vers.moment);
    const sans = (c: CaseLigne[]) => c.filter((y) => !part(y) && !du(vers)(y));
    maj((x) => ({ ...x, cases: [...sans(x.cases), ...lignes] }));
    proposerRetour(`${plat === undefined ? 'Repas' : nomDuPlat(depart[0])} : ${JOURS_LONGS[vers.jour]} ${nomMoment(vers.moment)}`, [de, vers]);
    // Un déplacement à la fois : le suivant ne doit pas doubler celui qui s'enregistre encore.
    return (envois.current = envois.current.then(async () => {
      // Enregistrer l'arrivée avant d'effacer le départ : en cas de coupure, rien n'est perdu.
      const { error } = await supabase.from('case_menu').upsert(lignes);
      if (error) {
        maj((x) => ({ ...x, cases: [...sans(x.cases), ...depart, ...arrivee] }));
        setRetour(null);
        return setMessage(ERREUR);
      }
      const { error: e2 } = await supabase.from('case_menu').delete().match({ semaine: sem, jour: de.jour, moment: de.moment, ...(plat === undefined ? {} : { plat }) });
      if (e2) {
        maj((x) => ({ ...x, cases: [...x.cases, ...depart] }));
        setRetour(null);
        setMessage(ERREUR);
      }
    }));
  }

  const nomDuPlat = (c?: CaseLigne) => (c?.plaisir ? c.nom || 'Plaisir' : recettes.find((r) => r.id === c?.recette)?.nom) ?? 'Plat';
  function proposerRetour(texte: string, places: { jour: number; moment: Moment }[]) {
    setMessage('');
    setRetour({ texte, semaine: sem, places, avant: d!.cases.filter((x) => x.semaine === sem && places.some((p) => p.jour === x.jour && p.moment === x.moment)) });
  }

  // « Annuler » : les repas touchés redeviennent ce qu'ils étaient. Même file que les déplacements.
  function annuler() {
    if (!retour) return;
    const { semaine, places, avant } = retour;
    const touche = (x: CaseLigne) => x.semaine === semaine && places.some((p) => p.jour === x.jour && p.moment === x.moment);
    const apres = d!.cases.filter(touche);
    const remettre = (lignes: CaseLigne[]) => maj((x) => ({ ...x, cases: [...x.cases.filter((c) => !touche(c)), ...lignes] }));
    remettre(avant);
    setRetour(null);
    envois.current = envois.current.then(async () => {
      // Remettre avant d'effacer : en cas de coupure, rien n'est perdu.
      const { error } = await supabase.from('case_menu').upsert(avant);
      if (error) { remettre(apres); return setMessage(ERREUR); }
      const enTrop = apres.filter((a) => !avant.some((b) => b.jour === a.jour && b.moment === a.moment && b.plat === a.plat));
      for (const c of enTrop) {
        const { error: e2 } = await supabase.from('case_menu').delete().match({ semaine, jour: c.jour, moment: c.moment, plat: c.plat });
        if (e2) { remettre([...avant, ...enTrop]); return setMessage(ERREUR); }
      }
    });
  }

  // Retire un plat du repas, ou tout le repas si aucun plat n'est donné.
  async function enlever(jour: number, moment: Moment, plat?: number) {
    const cible = plat === undefined ? { semaine: sem, jour, moment } : { semaine: sem, jour, moment, plat };
    const { error } = await supabase.from('case_menu').delete().match(cible);
    if (error) return setMessage(ERREUR);
    proposerRetour(plat === undefined ? 'Repas supprimé' : `Supprimé : ${nomDuPlat(d!.cases.find((c) => c.semaine === sem && c.jour === jour && c.moment === moment && c.plat === plat))}`, [{ jour, moment }]);
    maj((x) => ({ ...x, cases: x.cases.filter((c) => !(c.semaine === sem && c.jour === jour && c.moment === moment && (plat === undefined || c.plat === plat))) }));
  }

  // Rayon choisi à la main pour un aliment (commun : le jambon cru est au même rayon pour tout le monde).
  async function changerRayon(nom: string, rayon: Rayon) {
    const cle = norm(nom);
    maj((x) => ({ ...x, rayons: { ...x.rayons, [cle]: rayon } }));
    const { error } = await supabase.from('rayon_aliment').upsert({ cle, rayon });
    if (error) setMessage(ERREUR);
  }

  // Supprime la catégorie de la liste commune et la retire de chaque recette qui l'avait.
  async function supprimerCategorie(nom: string) {
    const { error } = await supabase.from('categorie').delete().eq('nom', nom);
    if (error) return setMessage(ERREUR);
    maj((x) => ({ ...x, categories: (x.categories ?? []).filter((c) => c !== nom) }));
    for (const r of recettes.filter((r) => r.categories.includes(nom))) await modifier(r.id, { categories: r.categories.filter((c) => c !== nom) });
    setMessage(`Catégorie « ${nom} » supprimée`);
  }

  async function creerCategorie(nom: string) {
    const { error } = await supabase.from('categorie').insert({ nom });
    if (error && error.code !== '23505') return setMessage(ERREUR); // 23505 : l'autre vient de la créer
    maj((x) => ({ ...x, categories: [...(x.categories ?? []), nom] }));
    setMessage(`Catégorie « ${nom} » créée ✓`);
  }

  async function noter(jour: number, moment: Moment, note: string) {
    setRetour(null);
    const { error } = await supabase.from('case_menu').update({ note: note || null }).match({ semaine: sem, jour, moment });
    if (error) return setMessage(ERREUR);
    maj((x) => ({ ...x, cases: x.cases.map((c) => (c.semaine === sem && c.jour === jour && c.moment === moment ? { ...c, note: note || null } : c)) }));
  }

  // Coches, × et corrections : enregistrés tout de suite dans le téléphone, envoyés dès que possible.
  async function ajuster(cle: string, patch: Partial<AjLigne>) {
    const avant = d!.ajustements.find((a) => a.semaine === sem && a.cle === cle);
    const ligne: AjLigne = { semaine: sem, cle, coche: false, retire: false, qty: null, ajoute: false, nom: null, unite: null, ...avant, ...patch };
    maj((x) => ({ ...x, ajustements: [...x.ajustements.filter((a) => !memeLigne(ligne)(a)), ligne] }), false);
    touchees.current = [...touchees.current.filter((a) => !memeLigne(ligne)(a)), ligne];
    ecrire(FILE, [...lire<AjLigne[]>(FILE, []).filter((a) => !memeLigne(ligne)(a)), ligne]);
    if (lire<AjLigne[]>(FILE, []).some(memeLigne(ligne))) await envoyerFile();
    else if ((await supabase.from('ajustement').upsert(ligne)).error) setMessage(ERREUR); // stockage plein : envoi direct
  }

  // Tickets de caisse : personnels, photo dans un dossier privé rangé par membre.
  const tickets: ActionsTickets = {
    async enregistrer({ photo, estime, ...t }) {
      if (!d!.tickets) return 'Les tickets ne sont pas encore prêts : il reste un réglage à faire dans Supabase.';
      let blob: Blob;
      try {
        blob = await reduire(photo, 2000, 700 * 1024);
      } catch {
        return 'Cette photo ne peut pas être lue. Essaie une autre.';
      }
      const chemin = `${moi!.id}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from('tickets').upload(chemin, blob, { contentType: 'image/jpeg' });
      if (error) return 'Ticket pas envoyé (réseau ?). Réessaie.';
      const ajouterLigne = (l: object) => supabase.from('ticket').insert(l).select('*').single();
      let { data, error: e2 } = await ajouterLigne({ ...t, photo: chemin, ...(estime ? { estime } : {}) });
      // Colonne absente tant que supabase/maj-estimation.sql n'est pas collé : le ticket compte plus que l'estimation.
      if (e2?.code === 'PGRST204') ({ data, error: e2 } = await ajouterLigne({ ...t, photo: chemin }));
      if (e2) {
        await supabase.storage.from('tickets').remove([chemin]);
        return 'Ticket pas enregistré (réseau ?). Réessaie.';
      }
      maj((x) => ({ ...x, tickets: [data, ...(x.tickets ?? [])] }));
      setMessage('Ticket enregistré ✓');
    },
    async lien(t) {
      const { data } = await supabase.storage.from('tickets').createSignedUrl(t.photo, 300);
      return data?.signedUrl ?? null;
    },
    async supprimer(t) {
      // La photo d'abord : sans sa ligne, on ne pourrait plus la retrouver pour l'effacer.
      const { error } = await supabase.storage.from('tickets').remove([t.photo]);
      const { error: e2 } = error ? { error } : await supabase.from('ticket').delete().eq('id', t.id);
      if (e2) { setMessage('Ticket pas supprimé (réseau ?). Réessaie.'); return false; }
      maj((x) => ({ ...x, tickets: x.tickets?.filter((y) => y.id !== t.id) }));
      setMessage('Ticket supprimé');
      return true;
    },
  };

  async function importerEssais() {
    for (const e of essais) {
      const cle = cleLien(e.lien);
      if (cle && recettes.some((r) => r.cle_lien === cle)) continue;
      const { error } = await supabase.from('recette').insert({ type: 'insta', nom: e.motsCles, mots_cles: e.motsCles, lien: e.lien, cle_lien: cle, portions: 4 });
      if (error && error.code !== '23505') return setMessage(ERREUR);
    }
    localStorage.removeItem(STOCK);
    setEssais([]);
    await charger(d!.email);
    setMessage('Ajoutée au carnet ✓');
  }

  // Régime et goûts : gardés tout de suite dans le téléphone, envoyés après une pause (ou au prochain retour du réseau).
  function changerGouts(g: Gouts) {
    setGouts(g);
    ecrire(GOUTS, { email: d!.email, valeur: g, envoye: false });
    clearTimeout(envoiGouts.current);
    envoiGouts.current = window.setTimeout(envoyerGouts, 700);
  }

  async function enregistrerProfil(prenom: string, couleur: string): Promise<boolean> {
    const { error } = await supabase.rpc('mon_profil', { p_prenom: prenom, p_couleur: couleur });
    if (error) { setMessage(ERREUR); return false; }
    maj((x) => ({ ...x, membres: x.membres.map((m) => (m.email === x.email ? { ...m, prenom, couleur, initiale: prenom[0].toUpperCase() } : m)) }));
    setMessage('Enregistré ✓');
    return true;
  }

  // Rien de personnel ne reste dans le téléphone après la déconnexion.
  async function deconnecter() {
    clearTimeout(envoiGouts.current);
    await envoyerGouts();
    await couper();
    await supabase.auth.signOut({ scope: 'local' });
    for (const cle of [COPIE, FILE, GOUTS]) localStorage.removeItem(cle);
    setD(null);
    setGouts(GOUTS_VIDES);
    setParam(null);
    setChoix(null);
    setOnglet('carnet');
  }

  async function supprimerCompte() {
    // Les photos des tickets ne partent pas avec le compte : on les efface avant, tant qu'on en a le droit.
    const { data: siens } = await supabase.from('ticket').select('photo');
    if (siens?.length) {
      const { error } = await supabase.storage.from('tickets').remove(siens.map((t) => t.photo));
      if (error) return setMessage('Compte pas supprimé (réseau ?). Réessaie.');
    }
    const { error } = await supabase.rpc('supprimer_mon_compte');
    if (error) return setMessage('Compte pas supprimé (réseau ?). Réessaie.');
    localStorage.removeItem(GOUTS);
    await deconnecter();
    setMessage('Ton compte est supprimé');
  }

  function changerSemaine(n: number) {
    const s = new Date(semaine);
    s.setDate(s.getDate() + 7 * n);
    setSemaine(s);
  }

  const fiche = recettes.find((r) => r.id === ouverte?.id);
  const casesSemaine = d?.cases.filter((c) => c.semaine === sem) ?? [];

  // « Aujourd'hui » suit toujours le jour réel, même le dimanche.
  const auj = new Date();
  const jourAuj = (auj.getDay() + 6) % 7;
  // Mêmes couleurs que dans le menu de la semaine.
  const casesAuj = (d?.cases ?? []).filter((x) => x.semaine === cleSemaine(lundiDe(auj)));
  const teintes = couleursSemaine(casesAuj.flatMap((c) => recettes.find((r) => r.id === c.recette) ?? []));
  const repas = colonnes(casesAuj.filter((x) => x.jour === jourAuj), []).map((moment) => {
    const plats = (d?.cases ?? []).filter((x) => x.semaine === cleSemaine(lundiDe(auj)) && x.jour === jourAuj && x.moment === moment).sort((x, y) => x.plat - y.plat);
    const noms = plats.map((x) => (x.plaisir ? x.nom ?? 'Plaisir · on improvise' : recettes.find((y) => y.id === x.recette)?.nom)).filter(Boolean);
    const c = plats[0];
    return { moment, c, noms: noms.join(' + '), r: recettes.find((x) => x.id === plats.find((y) => y.recette)?.recette) };
  });

  const titre = param !== null ? TITRES[param] : { carnet: 'Popote', menu: 'Mon menu', courses: 'Mes courses' }[onglet];
  const allerParam = (p: Page | null) => { setParam(p); scrollTo(0, 0); };
  const parent = param ? PARENTE[param] ?? '' : null;
  useRetour(() => allerParam(null), param !== null);
  useRetour(() => allerParam(''), !!param);
  useRetour(() => allerParam(parent), !!parent);

  return (
    <main className="page">
      <header className="entete">
        {param !== null ? (
          <button className="rond-entete" aria-label="Retour" onClick={() => allerParam(param === '' ? null : PARENTE[param] ?? '')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        ) : <span />}
        <span className="titre-entete">
          {param === null && <img src="./icone-192.png" alt="" width="40" height="40" />}
          <h1 className={param ? 'court' : undefined}>{session && moi ? titre : 'Popote'}</h1>
        </span>
        {session && moi && param === null && (
          <button className="rond-entete" aria-label="Paramètres" onClick={() => allerParam('')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.3 5.2L10.5 2.3L13.5 2.3L13.7 5.2L15.6 6.0L17.8 4.1L19.9 6.2L18.0 8.4L18.8 10.3L21.7 10.5L21.7 13.5L18.8 13.7L18.0 15.6L19.9 17.8L17.8 19.9L15.6 18.0L13.7 18.8L13.5 21.7L10.5 21.7L10.3 18.8L8.4 18.0L6.2 19.9L4.1 17.8L6.0 15.6L5.2 13.7L2.3 13.5L2.3 10.5L5.2 10.3L6.0 8.4L4.1 6.2L6.2 4.1L8.4 6.0Z" /><circle cx="12" cy="12" r="2.8" /></svg>
          </button>
        )}
      </header>

      {session === undefined ? null : !session ? (
        <Connexion />
      ) : d && !moi ? (
        <section className="carte"><div className="alerte" role="alert">Ton adresse n’est pas dans la liste des membres. Demande à Celia de l’ajouter.</div></section>
      ) : d && moi ? (
        <>
          {param !== null && (
            <Parametres key={param} page={param} aller={allerParam} moi={moi} email={d.email} membres={membres} recettes={recettes} gouts={gouts} setGouts={changerGouts}
              enregistrerProfil={enregistrerProfil} dire={setMessage} deconnecter={deconnecter} supprimerCompte={supprimerCompte} />
          )}
          {param === null && onglet === 'carnet' && (
            <>
              {essais.length > 0 && (
                <section className="carte">
                  <p>{essais.length === 1 ? `« ${essais[0].motsCles} » est restée` : `${essais.length} recettes sont restées`} dans ce téléphone depuis le test.</p>
                  <div className="boutons">
                    <button className="secondaire" onClick={() => { localStorage.removeItem(STOCK); setEssais([]); }}>Oublier</button>
                    <button className="principal" onClick={importerEssais}>Mettre dans le carnet</button>
                  </div>
                </section>
              )}
              <section className="aujourdhui">
                <span className="etiquette">Aujourd'hui · {JOURS_LONGS[jourAuj]}</span>
                {repas.map(({ moment, c, noms, r }) => (
                  <button key={moment} onClick={() => (r ? setOuverte({ id: r.id }) : setOnglet('menu'))}>
                    <span className="pave" style={{ background: c?.plaisir ? '#F6E7C8' : r ? teintes.get(r.id) ?? couleurDe(r) : 'rgba(255,255,255,0.12)' }} />
                    <span>
                      <span className="quand">{moment === 'midi' ? 'Ce midi' : moment === 'soir' ? 'Ce soir' : <span className="nom-colonne">{nomMoment(moment)}</span>}</span>
                      <span className="quoi">{noms || 'Rien de prévu'}{c?.note ? ` · ${c.note}` : ''}</span>
                    </span>
                  </button>
                ))}
              </section>
              <Carnet recettes={recettes} categories={d.categories ?? []} creerCategorie={creerCategorie} supprimerCategorie={supprimerCategorie} membres={membres} gouts={gouts} statuts={d.statuts} moi={moi.id} ouvrir={(id) => setOuverte({ id })} nouvelle={nouvelle} lecture={lecture} />
              {IPHONE && <button className="lien-bouton" onClick={() => setRaccourci(true)}>Le raccourci « Ajouter à Popote »</button>}
            </>
          )}
          {param === null && onglet === 'menu' && (
            <Menu personnes={gouts.personnes} semaine={semaine} changerSemaine={changerSemaine} cases={casesSemaine} recettes={recettes} categories={d.categories ?? []} faites={new Set(d.statuts.filter((s) => s.membre === moi.id && s.valeur === 'deja_faite').map((s) => s.recette))} choix={choix} setChoix={setChoix} toucherCase={toucherCase} noter={noter} enlever={enlever} deplacer={deplacer}
              demande={recettes.find((r) => r.id === demande) ?? null}
              ajouterIngredients={() => { setOuverte({ id: demande!, ingredients: true }); setDemande(null); }} plusTard={() => setDemande(null)} />
          )}
          {param === null && onglet === 'courses' && (
            <Courses semaine={semaine} changerSemaine={changerSemaine} cases={casesSemaine} recettes={recettes}
              ajustements={d.ajustements.filter((a) => a.semaine === sem)} ajuster={ajuster} ajouterIngredients={(id) => setOuverte({ id, ingredients: true })} rayons={d.rayons ?? {}} changerRayon={changerRayon}
              budget={gouts.budget ?? 0} setBudget={(budget) => changerGouts({ ...gouts, budget })} tickets={d.tickets ?? []} actionsTickets={tickets} />
          )}

          <nav className="barre" aria-label="Navigation">
            {(['carnet', 'menu'] as Onglet[]).map((o) => <Onglet key={o} o={o} actif={param === null && onglet === o} aller={(x) => { setParam(null); setOnglet(x); }} />)}
            <button className="plus" aria-label="Ajouter une recette" onClick={() => setAjout({})}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            {/* Les courses rouvrent toujours sur la semaine en cours, même si le menu regardait une autre semaine. */}
            <Onglet o="courses" actif={param === null && onglet === 'courses'} aller={(o) => { setParam(null); setSemaine(semaineParDefaut(new Date())); setOnglet(o); }} />
          </nav>
          {fiche && (
            <Fiche key={fiche.id + String(ouverte?.ingredients)} r={fiche} categories={toutesCategories(recettes, d.categories)} membres={membres} gouts={gouts} statuts={d.statuts} moi={moi.id} editerIngredients={ouverte?.ingredients}
              modifier={(p) => modifier(fiche.id, p)} marquer={(f) => marquer(fiche.id, f)} supprimer={() => supprimer(fiche.id)}
              photo={(f) => photo(fiche, f)}
              mettreAuMenu={(personnes) => { setChoix({ recette: fiche.id, personnes }); setSemaine(semaineParDefaut(new Date())); setOuverte(null); setOnglet('menu'); }}
              fermer={() => setOuverte(null)} />
          )}
          {!ajout && !fiche && param === null && <Nouveautes signaler={() => allerParam('bug')} dire={setMessage} />}
          {raccourci && <Raccourci fermer={() => setRaccourci(false)} />}
          {ajout && <Ajout lienPartage={ajout.lien} recettes={recettes} ouvrir={(id) => { setAjout(null); setOuverte({ id }); }} ajouter={ajouter} fermer={() => setAjout(null)} />}
        </>
      ) : null}

      {message ? <div className="toast" role="status">{message}</div>
        : retour && <div className="toast retour" role="status"><span>{retour.texte}</span><button onClick={annuler}>Annuler</button></div>}
    </main>
  );
}

const ICONES: Record<Onglet, JSX.Element> = {
  carnet: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /></>,
  menu: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  courses: <><path d="M3 4h2l2.5 11h11L21 8H6.5" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></>,
};

function Onglet({ o, actif, aller }: { o: Onglet; actif: boolean; aller: (o: Onglet) => void }) {
  return (
    <button className={actif ? 'onglet actif' : 'onglet'} aria-current={actif ? 'page' : undefined} onClick={() => { aller(o); scrollTo(0, 0); }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONES[o]}</svg>
      {{ carnet: 'Recettes', menu: 'Menu', courses: 'Courses' }[o]}
    </button>
  );
}
