import { useEffect, useState } from 'react';
import { Pastille } from './Carnet';
import { Personnes } from './Ingredients';
import { useDescendre } from './Poignee';
import { ZoneFautes } from './ZoneFautes';
import { TEINTES, type Membre, type Recette } from './lib/carnet';
import { REGIMES, reconnu, type Gouts } from './lib/gouts';
import { activer, actives, couper, lireServeur, possible, type Serveur } from './lib/notifs';
import { carnetPdf } from './lib/pdf';
import { supabase } from './lib/supabase';
import { norm } from './lib/texte';

export type Page = '' | 'profil' | 'regime' | 'autre' | 'evite' | 'pers' | 'membres' | 'export' | 'notifs' | 'faq' | 'bug' | 'conf' | 'cgu';
export const TITRES: Record<Page, string> = {
  '': 'Paramètres', profil: 'Mon profil', regime: 'Mon régime', autre: 'Autre régime', evite: 'Je n’aime pas', pers: 'Je cuisine pour',
  membres: 'Les membres', export: 'Mes recettes en PDF', notifs: 'Notifications', faq: 'Questions fréquentes', bug: 'Signaler un problème', conf: 'Confidentialité', cgu: 'Conditions',
};
// La flèche de retour remonte d'un cran.
export const PARENTE: Partial<Record<Page, Page>> = { autre: 'regime' };

const DESSINS = {
  regime: <path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19l7-7" />,
  non: <><circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" /></>,
  pers: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 7M18 14.5c2 .8 3 2.7 3 5.5" /></>,
  exp: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  aide: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.01" /></>,
  bug: <path d="M4 5h16v11H9l-5 4z" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  texte: <path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7" />,
  cloche: <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  va: <path d="M9 6l6 6-6 6" />,
};
const Ico = ({ n, t = 20 }: { n: keyof typeof DESSINS; t?: number }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{DESSINS[n]}</svg>
);

const FAQ: [string, string][] = [
  ['Comment ajouter une recette depuis Instagram ?', 'Sur Android : ouvre la vidéo, touche Partager, puis Popote. Sur iPhone : installe d’abord le raccourci « Ajouter à Popote », une seule fois. Il est en bas de la page Recettes.'],
  ['Comment déplacer un seul plat d’un repas ?', 'Reste appuyée sur le repas : ses plats se séparent. Glisse celui que tu veux, ou touche sa croix pour le supprimer.'],
  ['Qui voit mon menu et mes courses ?', 'Toi seule. Seules les recettes sont partagées.'],
  ['Pourquoi il manque des ingrédients ?', 'La vidéo ou le site ne les donnait pas. Ouvre la recette pour les ajouter.'],
  ['Pourquoi un mot est souligné en orange ?', 'Popote pense à une faute. Touche le mot pour corriger ou ignorer.'],
  ['Je ne reçois pas mon code', 'Regarde dans les spams, attends une minute, puis redemande un code.'],
];

type Props = {
  page: Page; aller: (p: Page) => void; moi: Membre; email: string; membres: Membre[]; recettes: Recette[];
  gouts: Gouts; setGouts: (g: Gouts) => void; enregistrerProfil: (prenom: string, couleur: string) => Promise<boolean>;
  dire: (message: string) => void; deconnecter: () => void; supprimerCompte: () => Promise<void>;
};

export default function Parametres(p: Props) {
  const { page, aller, moi, email, membres, recettes, gouts, setGouts, dire } = p;
  const [feuille, setFeuille] = useState<'sortir' | 'suppr' | null>(null);

  const ligne = (i: keyof typeof DESSINS, titre: string, vers: Page, valeur = '', detail = '') => (
    <button onClick={() => aller(vers)}><span className="ico"><Ico n={i} /></span><span className="t">{titre}{detail && <small>{detail}</small>}</span><span className="v">{valeur}</span><Ico n="va" t={18} /></button>
  );
  const nomAutre = gouts.autre.nom.trim() || 'Autre';
  const regimes = [...REGIMES.filter((r) => gouts.regimes.includes(r.id)).map((r) => r.nom), ...(gouts.autre.aliments.length ? [nomAutre] : [])];

  if (page === 'profil') return <><Profil {...p} supprimer={() => setFeuille('suppr')} />{feuille && <Confirmer quoi={feuille} fermer={() => setFeuille(null)} {...p} />}</>;
  if (page === 'regime') return (
    <div className="param">
      <span className="petit">Popote te signale les recettes qui ne vont pas. Elles restent dans le carnet, car il est partagé.</span>
      <div className="liste-param">
        {REGIMES.map((r) => {
          const oui = gouts.regimes.includes(r.id);
          return <button key={r.id} role="switch" aria-checked={oui} onClick={() => setGouts({ ...gouts, regimes: oui ? gouts.regimes.filter((x) => x !== r.id) : [...gouts.regimes, r.id] })}><span className="t">{r.nom}{r.detail && <small>{r.detail}</small>}</span><span className="interrupteur" aria-hidden="true" /></button>;
        })}
        <button onClick={() => aller('autre')}><span className="t">{gouts.autre.aliments.length ? nomAutre : 'Autre régime'}<small>{gouts.autre.aliments.join(', ') || 'Écris toi-même ce que tu ne manges pas'}</small></span><Ico n="va" t={18} /></button>
      </div>
      <span className="petit">Popote peut rater un ingrédient caché, comme la gélatine ou un bouillon.</span>
    </div>
  );
  if (page === 'autre') return (
    <div className="param">
      <div className="champ"><span>Son nom, juste pour toi</span><ZoneFautes texte={gouts.autre.nom} setTexte={(nom) => setGouts({ ...gouts, autre: { ...gouts.autre, nom } })} placeholder="Sans alcool" aria-label="Nom du régime" maxLength={30} /></div>
      <h3>Ce que tu ne manges pas</h3>
      <Aliments liste={gouts.autre.aliments} setListe={(aliments) => setGouts({ ...gouts, autre: { ...gouts.autre, aliments } })} exemple="vin, bière, rhum…" />
      <span className="petit">Popote signale les recettes qui contiennent ces aliments. Elle ne regarde pas le nom du régime. Écris un aliment à la fois.</span>
    </div>
  );
  if (page === 'evite') return (
    <div className="param">
      <span className="petit">Écris un aliment. Popote mettra un petit signe sur les recettes qui en contiennent.</span>
      <Aliments liste={gouts.evite} setListe={(evite) => setGouts({ ...gouts, evite })} exemple="olives, champignons…" />
    </div>
  );
  if (page === 'pers') return (
    <div className="param">
      <div className="carte">
        <div className="ligne-titre"><h3>Nombre de personnes</h3><Personnes n={gouts.personnes} setN={(personnes) => setGouts({ ...gouts, personnes })} /></div>
        <span className="petit">Déjà rempli quand tu poses une recette au menu, pour des courses à la bonne taille.</span>
      </div>
    </div>
  );
  if (page === 'membres') return (
    <div className="param">
      <div className="liste-param">{membres.map((m) => <div key={m.id}><Pastille membre={m} /><span className="t">{m.prenom}{m.id === moi.id && <small>Toi</small>}</span></div>)}</div>
      <span className="petit">Vous partagez les recettes. Le menu et les courses restent à chacune.</span>
    </div>
  );
  if (page === 'export') return <ExportPdf recettes={recettes} membres={membres} />;
  if (page === 'notifs') return <Notifs dire={dire} />;
  if (page === 'faq') return (
    <div className="param">
      <div className="liste-param">{FAQ.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>
      <button className="lien-bouton" onClick={() => aller('bug')}>Je n’ai pas trouvé ma réponse</button>
    </div>
  );
  if (page === 'bug') return <Signaler dire={dire} fini={() => aller('')} />;
  if (page === 'conf') return <Texte lignes={[
    ['Ce que les autres membres voient', 'Tes recettes, leurs photos, ton prénom, ton adresse mail et les recettes que tu as déjà faites.'],
    ['Ce que toi seule vois', 'Ton menu, tes courses, ton régime et tes goûts.'],
    ['Ce qu’on ne fait pas', 'Aucune publicité, aucune revente de tes données.'],
    ['Les notifications', 'Si tu les acceptes, Popote garde l’adresse d’envoi de ton téléphone. Elle est effacée quand tu les coupes.'],
    ['Tout effacer', 'Dans Mon profil : Supprimer mon compte.'],
  ]} />;
  if (page === 'cgu') return <Texte lignes={[
    ['Ton compte', 'Un compte par personne, avec une adresse mail à toi.'],
    ['Tes recettes', 'Elles restent à toi. En les ajoutant, tu les partages avec les membres du carnet.'],
    ['Ce qui est interdit', 'Ajouter un contenu choquant, ou qui ne respecte pas les autres.'],
    ['La liste de mots', 'Les fautes sont repérées avec Lexique 3.83, de Boris New et Christophe Pallier (lexique.org), licence CC BY-SA 4.0.'],
    ['Les prix', 'Approximatifs : des prix moyens en France, pas ceux de ton magasin. Sources : Open Prices (prices.openfoodfacts.org, licence ODbL), FranceAgriMer - RNM (rnm.franceagrimer.fr) et INSEE, en décembre 2026. Certains sont calculés à partir du prix de gros, ou repris d’un aliment proche.'],
  ]} />;

  return (
    <div className="param">
      <button className="carte-profil" onClick={() => aller('profil')}><Pastille membre={moi} /><span className="t"><strong>{moi.prenom}</strong><small>Mon profil</small></span><Ico n="va" /></button>
      <h2 className="groupe">À table</h2>
      <div className="liste-param">
        {ligne('regime', 'Mon régime', 'regime', regimes.length > 1 ? `${regimes.length} choisis` : regimes[0] ?? 'Aucun')}
        {ligne('non', 'Je n’aime pas', 'evite', gouts.evite.length ? `${gouts.evite.length} aliment${gouts.evite.length > 1 ? 's' : ''}` : 'Rien')}
        {ligne('pers', 'Je cuisine pour', 'pers', `${gouts.personnes} pers.`)}
      </div>
      <h2 className="groupe">Mon carnet</h2>
      <div className="liste-param">
        {ligne('pers', 'Les membres', 'membres', String(membres.length))}
        {ligne('exp', 'Télécharger mes recettes', 'export', '', 'En PDF, à lire ou à imprimer')}
        {ligne('cloche', 'Notifications', 'notifs')}
      </div>
      <h2 className="groupe">Aide</h2>
      <div className="liste-param">{ligne('aide', 'Questions fréquentes', 'faq')}{ligne('bug', 'Signaler un problème', 'bug')}</div>
      <h2 className="groupe">À propos</h2>
      <div className="liste-param">{ligne('lock', 'Confidentialité', 'conf')}{ligne('texte', 'Conditions d’utilisation', 'cgu')}</div>
      <button className="secondaire plein" onClick={() => setFeuille('sortir')}>Se déconnecter</button>
      <span className="petit centre">{email}</span>
      {feuille && <Confirmer quoi={feuille} fermer={() => setFeuille(null)} {...p} />}
    </div>
  );
}

const Texte = ({ lignes }: { lignes: [string, string][] }) => (
  <div className="param"><div className="liste-param">{lignes.map(([t, d]) => <div key={t}><span className="t">{t}<small>{d}</small></span></div>)}</div></div>
);

function Profil({ moi, email, enregistrerProfil, supprimer }: Props & { supprimer: () => void }) {
  const [prenom, setPrenom] = useState(moi.prenom);
  const [couleur, setCouleur] = useState(moi.couleur ?? TEINTES[0][0]);
  const [attente, setAttente] = useState(false);
  return (
    <form className="param" onSubmit={async (e) => { e.preventDefault(); if (!prenom.trim()) return; setAttente(true); await enregistrerProfil(prenom.trim(), couleur); setAttente(false); }}>
      <label className="champ"><span>Mon prénom</span><input value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={30} autoComplete="given-name" /></label>
      <span className="petit">Ton initiale apparaît sur les recettes que tu ajoutes.</span>
      <h3>Ma couleur</h3>
      <div className="teintes">
        {TEINTES.map(([c, nom]) => <button key={c} type="button" aria-label={nom} aria-pressed={c === couleur} style={{ background: c }} onClick={() => setCouleur(c)}>{c === couleur ? '✓' : ''}</button>)}
      </div>
      <div className="liste-param"><div><span className="t">Mon adresse mail<small>{email}</small><small>Pas de mot de passe : tu reçois un code par mail.</small></span></div></div>
      <button className="principal plein" disabled={attente || !prenom.trim()}>{attente ? 'Enregistrement…' : 'Enregistrer'}</button>
      <button type="button" className="lien-bouton rouge" onClick={supprimer}>Supprimer mon compte</button>
    </form>
  );
}

function Aliments({ liste, setListe, exemple }: { liste: string[]; setListe: (l: string[]) => void; exemple: string }) {
  const [texte, setTexte] = useState('');
  const ajouter = (e: React.FormEvent) => {
    e.preventDefault();
    // « vin, bière » collés d'un coup : deux aliments.
    const neufs = texte.split(/[,;\n]/).map((x) => x.trim().slice(0, 40)).filter(Boolean);
    const res = [...liste];
    for (const n of neufs) if (!res.some((x) => norm(x) === norm(n))) res.push(n);
    setListe(res.slice(0, 60));
    setTexte('');
  };
  return (
    <>
      <form className="nouvelle-cat" onSubmit={ajouter}>
        <ZoneFautes texte={texte} setTexte={setTexte} placeholder={exemple} aria-label="Écris un aliment" maxLength={120} />
        <button className="principal" disabled={!texte.trim()}>Ajouter</button>
      </form>
      {liste.length > 0 && (
        <div className="liste-param">
          {liste.map((x) => {
            const r = reconnu(x);
            return (
              <div key={x}>
                <span className="t">{x}<small>{r || 'Popote ne connaît pas cet aliment. Elle cherchera seulement ce mot.'}</small></span>
                <span className={r ? 'connu' : 'connu doute'} aria-hidden="true">{r ? '✓' : '?'}</span>
                <button className="oter" aria-label={`Enlever ${x}`} onClick={() => setListe(liste.filter((y) => y !== x))}>×</button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function ExportPdf({ recettes, membres }: { recettes: Recette[]; membres: Membre[] }) {
  const [etat, setEtat] = useState<number | string | null>(null); // numéro de la recette en cours, puis adresse du PDF
  const [erreur, setErreur] = useState(false);
  const auteurs = membres.filter((m) => recettes.some((r) => r.ajoutee_par === m.id));
  const [qui, setQui] = useState(''); // '' = tout le monde
  const choisies = qui ? recettes.filter((r) => r.ajoutee_par === qui) : recettes;
  const choix = [{ id: '', nom: new Intl.ListFormat('fr').format(auteurs.map((m) => m.prenom)), pastilles: auteurs, n: recettes.length },
    ...auteurs.map((m) => ({ id: m.id, nom: m.prenom, pastilles: [m], n: recettes.filter((r) => r.ajoutee_par === m.id).length }))];
  const nom = `popote-recettes-${qui ? `${choix.find((c) => c.id === qui)?.nom}-` : ''}${new Date().toISOString().slice(0, 10)}.pdf`;
  useEffect(() => () => { if (typeof etat === 'string') URL.revokeObjectURL(etat); }, [etat]);
  const creer = async () => {
    setErreur(false);
    setEtat(0);
    try {
      const url = URL.createObjectURL(await carnetPdf(choisies, qui ? auteurs.filter((m) => m.id === qui) : auteurs, setEtat));
      setEtat(url);
      const a = document.createElement('a');
      a.href = url;
      a.download = nom;
      a.click();
    } catch {
      setEtat(null);
      setErreur(true);
    }
  };
  return (
    <div className="param">
      <p>Tes recettes dans un PDF, comme un petit livre de cuisine : une recette par page, avec la photo, les ingrédients et les étapes. Tu peux le lire, l’imprimer ou l’envoyer.</p>
      {auteurs.length > 1 && (
        <>
          <span className="groupe" id="quel-carnet">Quel carnet ?</span>
          <div className="liste-param" role="radiogroup" aria-labelledby="quel-carnet">
            {choix.map((c) => (
              <label key={c.id}>
                <input type="radio" name="carnet" checked={qui === c.id} disabled={typeof etat === 'number'} onChange={() => { setQui(c.id); setEtat(null); }} />
                <span className="t">{c.nom}<small>{c.n} recette{c.n > 1 ? 's' : ''}</small></span>
                <span className="qui-pdf" aria-hidden="true">{c.pastilles.map((m) => <Pastille key={m.id} membre={m} />)}</span>
              </label>
            ))}
          </div>
        </>
      )}
      {typeof etat === 'string' ? (
        <>
          <span className="petit" role="status">PDF prêt ✓ Il est dans les téléchargements de ton téléphone.</span>
          <a className="principal plein lien-pdf" href={etat} download={nom}>Télécharger encore une fois</a>
        </>
      ) : (
        <button className="principal plein" disabled={etat !== null || !recettes.length} onClick={creer}>{etat === null ? 'Télécharger mes recettes en PDF' : `Recette ${Math.max(1, etat)} sur ${choisies.length}…`}</button>
      )}
      {erreur && <div className="alerte" role="alert">Le PDF n’a pas pu se faire (réseau ?). Réessaie.</div>}
    </div>
  );
}

function Notifs({ dire }: { dire: (m: string) => void }) {
  const [oui, setOui] = useState(false);
  const [serveur, setServeur] = useState<Serveur | null>();
  const [attente, setAttente] = useState(false);
  useEffect(() => {
    if (possible()) actives().then(setOui).catch(() => {});
    lireServeur().then(setServeur);
  }, []);
  const changer = async () => {
    if (attente || !serveur) return;
    setAttente(true);
    if (oui) { await couper(); setOui(false); }
    else {
      const r = await activer(serveur.cle);
      setOui(r === 'oui');
      if (r === 'refus') dire('Bloquées par ton téléphone. Autorise Popote dans ses réglages.');
      if (r === 'erreur') dire('Pas activé (réseau ?). Réessaie.');
    }
    setAttente(false);
  };
  const prevenir = async () => {
    setAttente(true);
    const { data } = await supabase.functions.invoke<{ prevenus: string[]; rates: number }>('prevenir', { body: { prevenir: true } }).catch(() => ({ data: null }));
    setAttente(false);
    if (!data) return dire('Pas envoyé (réseau ?). Réessaie.');
    dire((data.prevenus.length ? `Envoyé à ${data.prevenus.join(', ')} ✓` : 'Personne n’a reçu la notification') + (data.rates ? ` (${data.rates} raté${data.rates > 1 ? 's' : ''})` : ''));
  };
  return (
    <div className="param">
      {possible() ? (
        <div className="liste-param">
          <button role="switch" aria-checked={oui} disabled={attente || !serveur} onClick={changer}><span className="t">Me prévenir des nouveautés<small>Quand quelque chose change dans l’appli. Rien d’autre.</small></span><span className="interrupteur" aria-hidden="true" /></button>
        </div>
      ) : <p>Ton téléphone ne peut pas les recevoir ici. Sur iPhone, ouvre Popote depuis l’écran d’accueil, pas depuis Safari.</p>}
      {serveur === null && <div className="alerte" role="alert">Les notifications ne répondent pas (réseau ?). Réessaie plus tard.</div>}
      {serveur?.admin && (
        <>
          <button className="principal plein" disabled={attente} onClick={prevenir}>{attente ? 'Un instant…' : 'Prévenir les membres'}</button>
          <span className="petit">Envoie « Popote a changé » à tous ceux qui ont dit oui, et à toi aussi. Toi seule vois ce bouton.</span>
        </>
      )}
    </div>
  );
}

function Signaler({ dire, fini }: { dire: (m: string) => void; fini: () => void }) {
  const [texte, setTexte] = useState('');
  const [attente, setAttente] = useState(false);
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttente(true);
    const { error } = await supabase.from('signalement').insert({ texte: texte.trim(), appareil: navigator.userAgent.slice(0, 400) });
    setAttente(false);
    if (error) return dire('Pas envoyé (réseau ?). Réessaie.');
    dire('Merci, c’est envoyé ✓');
    fini();
  };
  return (
    <form className="param" onSubmit={envoyer}>
      <div className="champ"><span>Que s’est-il passé ?</span><ZoneFautes rows={5} texte={texte} setTexte={(t) => setTexte(t.slice(0, 2000))} placeholder="Quand je touche…" aria-label="Que s’est-il passé ?" /></div>
      <span className="petit">Popote joint le modèle de ton téléphone et ton navigateur, pour retrouver le problème.</span>
      <button className="principal plein" disabled={attente || !texte.trim()}>{attente ? 'Envoi…' : 'Envoyer'}</button>
    </form>
  );
}

function Confirmer({ quoi, fermer, aller, deconnecter, supprimerCompte }: Props & { quoi: 'sortir' | 'suppr'; fermer: () => void }) {
  const { part, partir, tirer, style } = useDescendre(fermer);
  const [attente, setAttente] = useState(false);
  const titre = quoi === 'sortir' ? 'Se déconnecter ?' : 'Supprimer mon compte ?';
  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label={titre} className="feuille repas" onClick={(e) => e.stopPropagation()} style={style}>
        <div className="haut-choix" {...tirer}><span className="poignee-feuille" aria-hidden="true" /></div>
        <h2>{titre}</h2>
        {quoi === 'sortir' ? (
          <>
            <p>Tes recettes restent dans Popote. Il te faudra un code par mail pour revenir.</p>
            <button className="principal plein" onClick={deconnecter}>Se déconnecter</button>
            <button className="secondaire plein" onClick={partir}>Annuler</button>
          </>
        ) : (
          <>
            <p><strong>Effacé pour toujours :</strong> ton accès, ton menu, tes courses, ton régime et tes goûts.<br /><strong>Gardé :</strong> les recettes du carnet commun, sans ton prénom.</p>
            <button className="secondaire plein" onClick={() => { fermer(); aller('export'); }}>Télécharger mes recettes avant</button>
            <button className="principal plein" disabled={attente} onClick={async () => { setAttente(true); await supprimerCompte(); setAttente(false); }}>{attente ? 'Suppression…' : 'Supprimer pour toujours'}</button>
            <button className="lien-bouton" onClick={partir}>Annuler</button>
          </>
        )}
      </div>
    </div>
  );
}
