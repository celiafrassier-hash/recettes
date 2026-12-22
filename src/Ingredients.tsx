import { useLayoutEffect, useRef, useState } from 'react';
import { afficherQty } from './lib/courses';
import { fautes, ignorer, type Faute } from './lib/fautes';
import { aVerifier, parseIngredients } from './lib/ingredients';

export function Personnes({ n, setN }: { n: number; setN: (n: number) => void }) {
  return (
    <div className="personnes">
      <button type="button" aria-label="Une personne de moins" onClick={() => setN(Math.max(1, n - 1))}>−</button>
      <span>{n} pers.</span>
      <button type="button" aria-label="Une personne de plus" onClick={() => setN(Math.min(20, n + 1))}>+</button>
    </div>
  );
}

// Zone de texte où les fautes sont soulignées en orange ; toucher le mot ouvre la correction, comme dans Word.
// Un textarea ne souligne pas un mot : un double invisible du texte, dessous, porte les vagues (et donne la hauteur).
function ZoneFautes({ texte, setTexte, label }: { texte: string; setTexte: (t: string) => void; label: string }) {
  const zone = useRef<HTMLTextAreaElement>(null);
  const miroir = useRef<HTMLDivElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout>>();
  const [frappe, setFrappe] = useState(-1); // fin du mot en cours de frappe : pas souligné avant une pause
  const [ouverte, setOuverte] = useState<Faute | null>(null);
  const liste = fautes(texte).filter((f) => f.debut + f.mot.length !== frappe);

  // Au-dessus du mot : la poignée du curseur d'Android est dessous.
  useLayoutEffect(() => {
    const b = bulle.current;
    const u = miroir.current?.querySelector<HTMLElement>('[data-ouvert]');
    if (!b || !u) return;
    b.style.left = `${Math.max(0, Math.min(u.offsetLeft, miroir.current!.offsetWidth - b.offsetWidth))}px`;
    b.style.top = `${u.offsetTop - b.offsetHeight - 4}px`;
  }, [ouverte]);

  const ouvrir = () => {
    const { selectionStart: p, selectionEnd } = zone.current!;
    clearTimeout(minuteur.current);
    setFrappe(-1);
    setOuverte((p === selectionEnd && fautes(texte).find((f) => p >= f.debut && p <= f.debut + f.mot.length)) || null);
  };
  const corriger = (f: Faute) => {
    zone.current!.focus();
    zone.current!.setRangeText(f.bon, f.debut, f.debut + f.mot.length, 'end');
    setTexte(zone.current!.value);
    setOuverte(null);
  };

  return (
    <div className="zone-fautes" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOuverte(null); }} onKeyDown={(e) => { if (e.key === 'Escape') setOuverte(null); }}>
      <div className="miroir" ref={miroir} aria-hidden="true">
        {liste.map((f, k) => [
          texte.slice(k ? liste[k - 1].debut + liste[k - 1].mot.length : 0, f.debut),
          <u key={f.debut} data-ouvert={f.debut === ouverte?.debut || undefined}>{f.mot}</u>,
        ])}
        {texte.slice(liste.length ? liste[liste.length - 1].debut + liste[liste.length - 1].mot.length : 0) + '\n'}
      </div>
      <textarea
        ref={zone} rows={5} value={texte} spellCheck={false} aria-label={label}
        placeholder={'250 g ricotta, 1 paquet ravioles, sel'}
        onChange={(e) => {
          setTexte(e.target.value);
          setOuverte(null);
          setFrappe(e.target.selectionStart);
          clearTimeout(minuteur.current);
          minuteur.current = setTimeout(() => setFrappe(-1), 900);
        }}
        onClick={ouvrir}
        onKeyUp={(e) => { if (/^(Arrow|Home|End)/.test(e.key)) ouvrir(); }}
      />
      {ouverte && (
        // mousedown bloqué : le champ garde le curseur, le clavier du téléphone reste ouvert.
        <div className="bulle-faute" ref={bulle} role="group" aria-label={`Correction de ${ouverte.mot}`} onMouseDown={(e) => e.preventDefault()}>
          <button type="button" onClick={() => corriger(ouverte)}>{ouverte.bon}</button>
          <button type="button" onClick={() => { ignorer(ouverte.mot); setOuverte(null); }}>Ignorer</button>
        </div>
      )}
    </div>
  );
}

// Champ d'ingrédients écrits d'un trait + aperçu « L'appli a compris » (§2.2).
export function ChampIngredients({ texte, setTexte, pour, setPour }: { texte: string; setTexte: (t: string) => void; pour: number; setPour: (n: number) => void }) {
  const ing = parseIngredients(texte, pour);
  const doute = ing.some((i) => aVerifier(i, pour));
  return (
    <div className="champ">
      <div className="ligne-titre">
        <span>Ingrédients</span>
        <Personnes n={pour} setN={setPour} />
      </div>
      <ZoneFautes texte={texte} setTexte={setTexte} label={`Ingrédients pour ${pour} personne${pour > 1 ? 's' : ''}`} />
      {ing.length > 0 && (
        <div className="apercu">
          <span className="petit">L'appli a compris :</span>
          <div className="puces">
            {ing.map((i, k) => (
              <span key={k} className={aVerifier(i, pour) ? 'puce doute' : 'puce'}>
                <strong>{afficherQty(i.qty * pour, i.unit, i.name)}</strong> {i.name}
              </span>
            ))}
          </div>
          {doute && <span className="petit doute-texte">En orange : pas d'unité. Vérifie (ex. « 1,5 kg » au lieu de « 1,5 »).</span>}
        </div>
      )}
    </div>
  );
}
