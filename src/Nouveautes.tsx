import { useEffect, useState } from 'react';
import { NOUVEAUTES } from './lib/nouveautes';
import { activer, actives, lireServeur, possible } from './lib/notifs';
import { useDescendre } from './Poignee';

const VU = 'popote-nouveautes';
const REPONSE = 'popote-notifs'; // déjà répondu : on ne redemande plus, c'est dans Paramètres
const lire = (cle: string) => { try { return localStorage.getItem(cle); } catch { return null; } };
const noter = (cle: string, v: string) => { try { localStorage.setItem(cle, v); } catch { /* stockage bloqué : le message reviendra */ } };

// À l'ouverture : d'abord « Être prévenue ? » (une seule fois), puis « Quoi de neuf ? » (une fois par mise à jour).
export default function Nouveautes({ signaler, dire }: { signaler: () => void; dire: (m: string) => void }) {
  const [cle, setCle] = useState('');
  const [etape, setEtape] = useState<'attente' | 'accord' | 'neuf' | null>('attente');
  const suite = () => setEtape(lire(VU) === NOUVEAUTES.id ? null : 'neuf');
  useEffect(() => {
    let la = true;
    (async () => {
      if (!possible() || lire(REPONSE) || Notification.permission === 'denied' || (await actives())) return la && suite();
      // Réseau lent : on ne bloque pas les nouveautés, la question reviendra à la prochaine ouverture.
      const s = await Promise.race([lireServeur(), new Promise<null>((r) => setTimeout(r, 4000, null))]);
      if (!la) return;
      if (!s) return suite();
      setCle(s.cle);
      setEtape('accord');
    })().catch(() => la && suite());
    return () => { la = false; };
  }, []);

  if (etape === 'accord') return (
    <Feuille key="accord" titre="Être prévenue des nouveautés ?" fermer={suite}>
      {(partir) => <>
        <p>Popote t’envoie une notification quand quelque chose change dans l’appli. Rien d’autre.</p>
        <button className="principal plein" onClick={async () => {
          const r = await activer(cle);
          if (r === 'erreur') dire('Pas activé (réseau ?). Réessaie dans Paramètres.');
          else noter(REPONSE, r);
          partir();
        }}>Oui, préviens-moi</button>
        <button className="secondaire plein" onClick={() => { noter(REPONSE, 'non'); partir(); }}>Pas maintenant</button>
      </>}
    </Feuille>
  );
  if (etape === 'neuf') return (
    <Feuille key="neuf" titre="Quoi de neuf ?" fermer={() => { noter(VU, NOUVEAUTES.id); setEtape(null); }}>
      {(partir) => <>
        <span className="petit">{NOUVEAUTES.jour}</span>
        <div className="liste-param">{NOUVEAUTES.lignes.map(([t, d]) => <div key={t}><span className="t">{t}<small>{d}</small></span></div>)}</div>
        <p>Essaie, et dis-nous si quelque chose cloche.</p>
        <button className="principal plein" onClick={partir}>J’ai compris</button>
        <button className="secondaire plein" onClick={() => { noter(VU, NOUVEAUTES.id); setEtape(null); signaler(); }}>Signaler un problème</button>
      </>}
    </Feuille>
  );
  return null;
}

function Feuille({ titre, fermer, children }: { titre: string; fermer: () => void; children: (partir: () => void) => React.ReactNode }) {
  const { part, partir, tirer, style } = useDescendre(fermer);
  return (
    <div className={part ? 'voile part' : 'voile'} onClick={partir}>
      <div role="dialog" aria-label={titre} className="feuille repas" onClick={(e) => e.stopPropagation()} style={style}>
        <div className="haut-choix" {...tirer}><span className="poignee-feuille" aria-hidden="true" /></div>
        <h2>{titre}</h2>
        <div className="param" style={{ paddingBottom: 0 }}>{children(partir)}</div>
      </div>
    </div>
  );
}
