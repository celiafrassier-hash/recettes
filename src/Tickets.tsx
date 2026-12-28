import { useEffect, useState } from 'react';
import { abandonner, useRetour } from './Retour';
import { cleSemaine } from './lib/semaines';
import { euros, lireMontant, parMois, somme, type Ticket } from './lib/tickets';

export type NouveauTicket = { photo: File; magasin: string; total: number; jour: string; estime: number | null };
export type ActionsTickets = {
  enregistrer: (t: NouveauTicket) => Promise<string | void>; // message d'erreur, ou rien si c'est enregistré
  lien: (t: Ticket) => Promise<string | null>; // adresse de la photo, valable quelques minutes
  supprimer: (t: Ticket) => Promise<boolean>;
};

const trait = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const IconePhoto = () => <svg {...trait}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
export const IconeTicket = () => <svg {...trait}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" /></svg>;

const dateDe = (jour: string) => new Date(`${jour}T12:00`);
const nomMois = (mois: string) => {
  const d = dateDe(`${mois}-01`);
  return d.toLocaleDateString('fr-FR', { month: 'long', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
};
const nomJour = (jour: string) => dateDe(jour).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

// Bouton qui ouvre l'appareil photo (ou la galerie avec `galerie`).
export function PrendreTicket({ choisir, galerie, className, children }: { choisir: (f: File) => void; galerie?: boolean; className: string; children: React.ReactNode }) {
  return (
    <label className={`prendre-ticket ${className}`}>
      {children}
      <input type="file" accept="image/*" capture={galerie ? undefined : 'environment'} onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = ''; // reprendre la même photo doit marcher
        if (f) choisir(f);
      }} />
    </label>
  );
}

export function FeuilleTicket({ photo, estime, enregistrer, fermer }: { photo: File; estime: number; enregistrer: ActionsTickets['enregistrer']; fermer: () => void }) {
  const [magasin, setMagasin] = useState('');
  const [total, setTotal] = useState('');
  useRetour(() => abandonner() && fermer());
  const [jour, setJour] = useState(() => cleSemaine(new Date()));
  const [liste, setListe] = useState<boolean | null>(null); // toute la liste de la semaine ?
  const [erreur, setErreur] = useState('');
  const [attente, setAttente] = useState(false);
  const [apercu, setApercu] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setApercu(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const montant = lireMontant(total);
    if (!magasin.trim()) return setErreur('Écris le nom du magasin.');
    if (!montant) return setErreur('Écris le total du ticket, par exemple 42,50.');
    if (!jour) return setErreur('Choisis la date du ticket.');
    setAttente(true);
    const msg = await enregistrer({ photo, magasin: magasin.trim(), total: montant, jour, estime: liste ? Math.round(estime * 100) / 100 : null });
    if (!msg) return fermer();
    setAttente(false);
    setErreur(msg);
  }

  return (
    // Pas de fermeture en touchant à côté : la photo du ticket serait perdue.
    <div className="voile">
      <div role="dialog" aria-label="Nouveau ticket" className="feuille">
        <h2>Nouveau ticket</h2>
        {apercu && <img className="apercu-ticket" src={apercu} alt="Photo du ticket" />}
        <form onSubmit={envoyer} noValidate>
          <label className="champ"><span>Magasin</span><input value={magasin} maxLength={40} placeholder="Lidl" onChange={(e) => { setMagasin(e.target.value); setErreur(''); }} /></label>
          <label className="champ"><span>Total payé</span><input value={total} inputMode="decimal" placeholder="42,50" onChange={(e) => { setTotal(e.target.value); setErreur(''); }} /></label>
          <label className="champ"><span>Date</span><input type="date" value={jour} max={cleSemaine(new Date())} onChange={(e) => { setJour(e.target.value); setErreur(''); }} /></label>
          {estime >= 1 && (
            <div className="toute-liste" role="group" aria-label="C'était toutes les courses de ta liste ?">
              <strong>C'était toutes les courses de ta liste ?</strong>
              <span className="petit">Si oui, Popote règle ses prix sur ce magasin.</span>
              <div>
                <button type="button" aria-pressed={liste === true} onClick={() => setListe(true)}>Oui</button>
                <button type="button" aria-pressed={liste === false} onClick={() => setListe(false)}>Non</button>
              </div>
            </div>
          )}
          {erreur && <div className="alerte" role="alert">{erreur}</div>}
          <div className="boutons">
            <button type="button" className="secondaire" disabled={attente} onClick={fermer}>Annuler</button>
            <button className="principal" disabled={attente}>{attente ? 'Envoi…' : 'Enregistrer'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Tickets({ tickets, actions, choisir, retour }: { tickets: Ticket[]; actions: ActionsTickets; choisir: (f: File) => void; retour: () => void }) {
  const [ouvert, setOuvert] = useState<Ticket | null>(null);
  return (
    <div className="courses">
      <button className="lien-bouton gauche" onClick={retour}>‹ Mes courses</button>
      <PrendreTicket className="bouton-doux" choisir={choisir}><IconePhoto />Prendre un ticket en photo</PrendreTicket>
      <PrendreTicket className="lien-bouton" galerie choisir={choisir}>Choisir une photo de la galerie</PrendreTicket>
      {tickets.length === 0 && <p className="petit">Pas encore de ticket. Prends le prochain en photo en sortant du magasin : toi seule peux le voir.</p>}
      {parMois(tickets).map(({ mois, tickets }) => (
        <section key={mois} className="mois-tickets">
          <h2><small>Payé en {nomMois(mois)}</small>{euros(somme(tickets))}</h2>
          {tickets.map((t) => (
            <button key={t.id} className="budget-ligne" onClick={() => setOuvert(t)}>
              <IconeTicket />
              <span>{t.magasin}<small>{nomJour(t.jour)}</small></span>
              <strong>{euros(t.total)}</strong>
            </button>
          ))}
        </section>
      ))}
      {ouvert && <Detail key={ouvert.id} t={ouvert} actions={actions} fermer={() => setOuvert(null)} />}
    </div>
  );
}

function Detail({ t, actions, fermer }: { t: Ticket; actions: ActionsTickets; fermer: () => void }) {
  useRetour(fermer);
  const [url, setUrl] = useState<string | null | undefined>(undefined); // undefined = en route, null = pas de réseau
  const [confirme, setConfirme] = useState(false);
  const [attente, setAttente] = useState(false);
  useEffect(() => {
    let la = true;
    actions.lien(t).then((u) => la && setUrl(u));
    return () => { la = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.id]);
  return (
    <div className="voile" onClick={fermer}>
      <div role="dialog" aria-label={`Ticket ${t.magasin}`} className="feuille" onClick={(e) => e.stopPropagation()}>
        <div className="ligne-titre"><h2>{t.magasin}</h2><h2>{euros(t.total)}</h2></div>
        <span className="petit">{nomJour(t.jour)}</span>
        {url ? <img className="photo-ticket" src={url} alt={`Ticket ${t.magasin}`} onError={() => setUrl(null)} /> : <p className="petit">{url === null ? 'La photo ne s’ouvre pas (réseau ?).' : 'La photo arrive…'}</p>}
        {confirme ? (
          <div role="alertdialog" className="alerte confirme">
            <span>Supprimer ce ticket et sa photo ? On ne pourra pas les retrouver.</span>
            <div className="boutons">
              <button className="secondaire" disabled={attente} onClick={() => setConfirme(false)}>Annuler</button>
              <button className="danger" disabled={attente} onClick={async () => { setAttente(true); if (await actions.supprimer(t)) fermer(); else setAttente(false); }}>Supprimer</button>
            </div>
          </div>
        ) : (
          <>
            <button className="secondaire plein" onClick={fermer}>Fermer</button>
            <button className="lien-bouton rouge" onClick={() => setConfirme(true)}>Supprimer ce ticket</button>
          </>
        )}
      </div>
    </div>
  );
}
