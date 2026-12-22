import type { Recette } from './carnet';
import { afficherQty } from './courses';

// Le carnet en PDF, une recette par page. L'outil PDF (gros) n'est chargé qu'au moment de s'en servir.
// Les polices de base du PDF ne connaissent que l'alphabet latin : le reste (emojis) est retiré.
export const latin = (s: string) => s.replace(/[\u202f\u2009]/g, ' ').replace(/[^\x20-\x7e\u00a0-\u00ffœŒ‘’“”–—…€•\n]/g, '').replace(/ {2,}/g, ' ').trim();

const GAUCHE = 18, LARGEUR = 174, BAS = 279; // mm, page A4

async function image(url: string): Promise<Uint8Array | null> {
  try {
    const r = await fetch(url);
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch {
    return null; // sans réseau : la recette sort sans sa photo
  }
}

export async function carnetPdf(recettes: Recette[], avance: (n: number) => void): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ compress: true });
  let y = 0;
  const ecrire = (texte: string, taille: number, style: 'normal' | 'bold', { retrait = 0, puce = '', apres = 1.5 } = {}) => {
    doc.setFont('helvetica', style).setFontSize(taille);
    const h = taille * 0.48;
    (doc.splitTextToSize(latin(texte), LARGEUR - retrait) as string[]).forEach((ligne, i) => {
      if (y + h > BAS) { doc.addPage(); y = 20; }
      if (!i && puce) doc.text(puce, GAUCHE, y + h * 0.75);
      doc.text(ligne, GAUCHE + retrait, y + h * 0.75);
      y += h;
    });
    y += apres;
  };

  const liste = [...recettes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  y = 110;
  ecrire('Mon carnet Popote', 34, 'bold', { apres: 6 });
  ecrire(`${liste.length} recette${liste.length > 1 ? 's' : ''}, ${new Date().toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}`, 14, 'normal');

  for (const [n, r] of liste.entries()) {
    avance(n + 1);
    doc.addPage();
    y = 20;
    const photo = r.photo && (await image(r.photo));
    if (photo) {
      try {
        const { width, height } = doc.getImageProperties(photo);
        const e = Math.min(LARGEUR / width, 80 / height);
        doc.addImage(photo, 'JPEG', GAUCHE, y, width * e, height * e);
        y += height * e + 8;
      } catch { /* photo illisible : la recette sort sans elle */ }
    }
    ecrire(r.nom, 22, 'bold', { apres: 5 });
    ecrire(`Ingrédients pour ${r.portions} personne${r.portions > 1 ? 's' : ''}`, 13, 'bold', { apres: 2 });
    if (!r.ingredients.length) ecrire('Pas encore écrits.', 11, 'normal');
    for (const i of r.ingredients) ecrire([afficherQty(i.qty * r.portions, i.unit, i.name), i.name].filter(Boolean).join(' '), 11, 'normal', { retrait: 5, puce: '•', apres: 0.8 });
    y += 5;
    ecrire('Étapes', 13, 'bold', { apres: 2 });
    const etapes = r.etapes.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!etapes.length) ecrire('Pas encore écrites.', 11, 'normal');
    etapes.forEach((e, i) => ecrire(e.replace(/^\d+\s*[.)-]\s*/, ''), 11, 'normal', { retrait: 8, puce: `${i + 1}.`, apres: 2 }));
    if (r.lien) { y += 4; ecrire(r.lien, 9, 'normal'); }
  }
  return doc.output('blob');
}
