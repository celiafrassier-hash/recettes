import { useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { chargerMots, fautes, ignorer, motsPrets, type Faute } from './lib/fautes';

type Champ = HTMLInputElement & HTMLTextAreaElement;
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { texte: string; setTexte: (t: string) => void; rows?: number };

// Champ où les fautes sont soulignées en orange ; toucher le mot ouvre la correction, comme dans Word.
// Avec `rows` : plusieurs lignes. À utiliser partout où l'on écrit, sauf mail, code, lien et quantité.
// Un champ ne sait pas souligner un mot : un double invisible du texte, dessous, porte les vagues.
export function ZoneFautes({ texte, setTexte, rows, ...reste }: Props) {
  const zone = useRef<Champ>(null);
  const miroir = useRef<HTMLDivElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout>>();
  const [frappe, setFrappe] = useState(-1); // fin du mot en cours de frappe : pas souligné avant une pause
  const [, setPret] = useState(motsPrets); // redessine le champ quand la liste de mots arrive
  const [ouverte, setOuverte] = useState<Faute | null>(null);
  const liste = fautes(texte).filter((f) => f.debut + f.mot.length !== frappe);
  const Tag = (rows ? 'textarea' : 'input') as 'input';

  useEffect(() => () => clearTimeout(minuteur.current), []);
  useEffect(() => { if (!motsPrets()) void chargerMots().then(() => setPret(motsPrets())); }, []);

  // Une ligne : chaque écran a son style de champ, le double le copie. Les marges deviennent des bords, qui coupent
  // le texte au même endroit que le champ quand il défile.
  useLayoutEffect(() => {
    if (rows) return;
    const c = getComputedStyle(zone.current!);
    const m = miroir.current!.style;
    m.fontFamily = c.fontFamily;
    m.fontSize = c.fontSize;
    m.fontWeight = c.fontWeight;
    m.lineHeight = `${zone.current!.offsetHeight}px`;
    m.borderLeftWidth = `${parseFloat(c.paddingLeft) + parseFloat(c.borderLeftWidth)}px`;
    m.borderRightWidth = `${parseFloat(c.paddingRight) + parseFloat(c.borderRightWidth)}px`;
  }, [rows]);
  const defiler = () => { miroir.current!.scrollLeft = zone.current!.scrollLeft; };
  useLayoutEffect(defiler);

  // La bulle suit le mot (le clavier qui s'ouvre fait défiler la page). Au-dessus du mot : la poignée du curseur
  // d'Android est dessous. « popover » la met devant tout, jamais coupée par une feuille ou une liste.
  useLayoutEffect(() => {
    const b = bulle.current;
    if (!b) return;
    b.setAttribute('popover', 'manual');
    b.showPopover?.();
    const placer = () => {
      const u = miroir.current?.querySelector('[data-ouvert]')?.getBoundingClientRect();
      if (!u) return;
      const haut = u.top - b.offsetHeight - 4;
      b.style.left = `${Math.max(8, Math.min(u.left, document.documentElement.clientWidth - b.offsetWidth - 8))}px`;
      b.style.top = `${haut < 4 ? u.bottom + 28 : haut}px`;
    };
    placer();
    window.addEventListener('scroll', placer, true);
    window.addEventListener('resize', placer);
    window.visualViewport?.addEventListener('resize', placer);
    return () => {
      window.removeEventListener('scroll', placer, true);
      window.removeEventListener('resize', placer);
      window.visualViewport?.removeEventListener('resize', placer);
    };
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

  let fin = 0;
  return (
    <div className={rows ? 'zone-fautes' : 'zone-fautes une-ligne'} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOuverte(null); }} onKeyDown={(e) => { if (e.key === 'Escape') setOuverte(null); }}>
      <div className="miroir" ref={miroir} aria-hidden="true">
        {liste.map((f) => {
          const avant = texte.slice(fin, f.debut);
          fin = f.debut + f.mot.length;
          return [avant, <u key={f.debut} data-ouvert={f.debut === ouverte?.debut || undefined}>{f.mot}</u>];
        })}
        {texte.slice(fin) + (rows ? '\n' : '')}
      </div>
      <Tag
        {...reste} {...(rows ? { rows } : {})} ref={zone} value={texte} spellCheck={false}
        onChange={(e) => {
          setTexte(e.target.value);
          setOuverte(null);
          setFrappe(e.target.selectionStart ?? -1);
          clearTimeout(minuteur.current);
          minuteur.current = setTimeout(() => setFrappe(-1), 900);
        }}
        onScroll={defiler}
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
