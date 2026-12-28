import { CATEGORIES, couleurDe, type Membre, type Recette } from './carnet';
import { afficherQty } from './courses';
import titreTtf from '../polices/bricolage-700.ttf?url';
import texteTtf from '../polices/inter-400.ttf?url';
import grasTtf from '../polices/inter-700.ttf?url';

// Le carnet en PDF : couverture, sommaire par catégorie, une recette par page. L'outil PDF (gros) n'est chargé qu'au moment de s'en servir.
// Les polices (src/polices) n'ont que l'alphabet latin : le reste (emojis) est retiré.
export const latin = (s: string) => s.replace(/[\u202f\u2009]/g, ' ').replace(/[^\x20-\x7e\u00a0-\u00ffœŒ‘’“”–—…€•\n]/g, '').replace(/ {2,}/g, ' ').replace(/ ([.,])/g, '$1').trim();

// Chaque recette une seule fois, à sa première catégorie ; celles sans catégorie à la fin.
export function parCategorie(recettes: Recette[]): [string, Recette[]][] {
  const groupes = new Map<string, Recette[]>();
  for (const r of [...recettes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))) {
    const c = r.categories[0] ?? '';
    groupes.set(c, [...(groupes.get(c) ?? []), r]);
  }
  const rang = (c: string) => (!c ? 1000 : CATEGORIES.includes(c) ? CATEGORIES.indexOf(c) : 999);
  return [...groupes].sort(([a], [b]) => rang(a) - rang(b) || a.localeCompare(b, 'fr')).map(([c, l]) => [c || (groupes.size > 1 ? 'Autres' : 'Recettes'), l]);
}

// « Le carnet d’Alice », « Le carnet de Célia », ou « Notre carnet de recettes » à plusieurs.
export const titreCarnet = (membres: Pick<Membre, 'prenom'>[]) => (membres.length === 1
  ? ['Le carnet', `${/^[aeiouhàâäéèêëîïôöùûüœæ]/i.test(membres[0].prenom) ? 'd’' : 'de '}${membres[0].prenom}`]
  : ['Notre carnet', 'de recettes']);

// mm, page A4
const L = 210, H = 297, MARGE = 18, LARGEUR = L - 2 * MARGE, HAUT = 20, BAS = 277;
const PHOTO = 95;
const ING = { x: MARGE, l: 66 }, ETA = { x: MARGE + 76, l: LARGEUR - 76 };
const ACCENT = '#8e1b1e', ENCRE = '#1f2a24', DOUX = '#5b675f', FOND = '#f3f5f0', TRAIT = '#d5dbd2', CREME = '#f6efe2';
// Couverture : quatre photos, et la couleur du bloc quand il en manque.
const BLOCS = [[0, 0, 126, 98, '#d9a05b'], [126, 0, 84, 70, '#a9c7a5'], [0, 98, 84, 70, '#d98a7a'], [84, 98, 126, 70, '#9dbccb']] as const;

async function lire(url: string): Promise<Uint8Array | null> {
  try {
    const r = await fetch(url);
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch {
    return null; // sans réseau : la recette sort sans sa photo
  }
}
const base64 = (o: Uint8Array) => { let s = ''; for (const b of o) s += String.fromCharCode(b); return btoa(s); };

export async function carnetPdf(recettes: Recette[], membres: Membre[], avance: (n: number) => void): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ compress: true });
  for (const [nom, url] of [['Titre', titreTtf], ['Texte', texteTtf], ['Gras', grasTtf]]) {
    const police = await lire(url);
    if (!police) throw new Error('police illisible');
    doc.addFileToVFS(`${nom}.ttf`, base64(police));
    doc.addFont(`${nom}.ttf`, nom, 'normal');
  }
  let y = 0;
  type Police = 'Titre' | 'Texte' | 'Gras';
  const style = (police: Police, taille: number, couleur = ENCRE) => doc.setFont(police, 'normal').setFontSize(taille).setTextColor(couleur);
  const couper = (texte: string, largeur: number) => doc.splitTextToSize(latin(texte), largeur) as string[];
  const page = () => doc.getCurrentPageInfo().pageNumber;
  const suivante = () => (page() < doc.getNumberOfPages() ? doc.setPage(page() + 1) : doc.addPage());

  // Remplit le cadre, le trop-plein est coupé. Faux si la photo est illisible.
  const poserPhoto = (photo: Uint8Array, x: number, y: number, l: number, h: number) => {
    try {
      const { width, height } = doc.getImageProperties(photo);
      const e = Math.max(l / width, h / height);
      doc.saveGraphicsState();
      doc.rect(x, y, l, h, null).clip().discardPath();
      try { doc.addImage(photo, 'JPEG', x + (l - width * e) / 2, y + (h - height * e) / 2, width * e, height * e); } finally { doc.restoreGraphicsState(); }
      return true;
    } catch {
      return false;
    }
  };
  const plusieurs = membres.length > 1;
  const auteur = (r: Recette) => (plusieurs ? membres.find((m) => m.id === r.ajoutee_par) : undefined);
  const pastille = (m: Membre, x: number, y: number, e = 1) => {
    doc.setFillColor(m.couleur ?? ACCENT).circle(x, y, 1.9 * e, 'F');
    style('Gras', (m.initiale.length > 1 ? 5 : 6.5) * e, '#ffffff').text(latin(m.initiale), x, y + 0.8 * e, { align: 'center' });
  };
  const groupes = parCategorie(recettes);

  // Couverture : une photo par catégorie d'abord, puis les autres. Huit essais au plus, pour ne pas attendre sans réseau.
  doc.setFillColor(CREME).rect(0, 0, L, H, 'F');
  for (const [x, y, l, h, couleur] of BLOCS) doc.setFillColor(couleur).rect(x, y, l, h, 'F');
  const avecPhoto = [...groupes.map(([, l]) => l.filter((r) => r.photo))].flatMap((l) => l.map((r, i) => ({ r, i }))).sort((a, b) => a.i - b.i);
  let posees = 0;
  for (const { r } of avecPhoto.slice(0, 8)) {
    if (posees === BLOCS.length) break;
    const photo = await lire(r.photo!);
    const [x, y, l, h] = BLOCS[posees];
    if (photo && poserPhoto(photo, x, y, l, h)) posees++;
  }
  doc.setFillColor(ACCENT).rect(126, 70, 84, 28, 'F');
  doc.setDrawColor(CREME).setLineWidth(3);
  for (const [x1, y1, x2, y2] of [[126, 0, 126, 98], [0, 98, 210, 98], [84, 98, 84, 168], [126, 70, 210, 70], [0, 168, 210, 168]]) doc.line(x1, y1, x2, y2);
  marmite(doc, 168, 83, 0.28);
  const titre = titreCarnet(membres).flatMap((t) => { style('Titre', 42); return couper(t, LARGEUR); });
  style('Titre', 42, ACCENT).text(titre, L / 2, 205, { align: 'center', lineHeightFactor: 1.1 });
  y = 205 + titre.length * 16.3 - 7;
  doc.setFillColor(ACCENT).roundedRect(L / 2 - 11, y, 22, 1.4, 0.7, 0.7, 'F');
  if (plusieurs) { y += 12; style('Gras', 15).text(couper(new Intl.ListFormat('fr').format(membres.map((m) => m.prenom)), LARGEUR), L / 2, y, { align: 'center' }); }
  const date = new Date().toLocaleDateString('fr', { month: 'long', year: 'numeric' });
  style('Texte', 12, DOUX).text(`${recettes.length} recette${recettes.length > 1 ? 's' : ''}, ${date}`, L / 2, y + (plusieurs ? 8 : 12), { align: 'center' });

  // Sommaire : mis en pages d'abord (il faut son nombre de pages), écrit à la fin (il faut les numéros des recettes).
  // Peu de recettes : une colonne sur toute la largeur, écrite le plus gros possible. Sinon deux colonnes.
  type Entree = { p: number; x: number; y: number; categorie?: string; recette?: Recette; lignes: string[] };
  const debutSommaire = plusieurs ? 50 : 42;
  const ranger = (colonnes: 1 | 2, taille: number, derniere = 0, basDerniere = BAS) => {
    const e = taille / 9.5, largeur = colonnes === 1 ? LARGEUR : 82, ligne = 4.6 * e, retrait = plusieurs ? 5.5 * e : 0;
    const entrees: Entree[] = [];
    let p = 2, x = MARGE, y = debutSommaire;
    const bas = () => (p === derniere ? basDerniere : BAS);
    const colonneSuivante = () => {
      if (colonnes === 2 && x === MARGE) x = L - MARGE - largeur; else { x = MARGE; p++; }
      y = p === 2 ? debutSommaire : HAUT;
    };
    style('Texte', taille);
    for (const [categorie, liste] of groupes) {
      if (y + 18 * e > bas()) colonneSuivante(); // jamais un titre seul en bas de colonne
      entrees.push({ p, x, y: y + 5 * e, categorie, lignes: [] });
      y += 8 * e;
      for (const recette of liste) {
        const lignes = couper(recette.nom, largeur - retrait - 10 * e);
        if (y + lignes.length * ligne > bas()) colonneSuivante();
        entrees.push({ p, x, y: y + 3.5 * e, recette, lignes });
        y += lignes.length * ligne + 0.7 * e;
      }
      y += 4 * e;
    }
    return { entrees, p, e, taille, largeur, ligne, retrait, colonnes };
  };
  let sommaire = [15, 14, 13, 12, 11].map((t) => ranger(1, t)).find((s) => s.p === 2);
  if (!sommaire) {
    sommaire = [12, 11, 10].map((t) => ranger(2, t)).find((s) => s.p === 2) ?? ranger(2, 9.5);
    // Dernière page : les deux colonnes finissent à la même hauteur, pour ne pas laisser la droite vide.
    const { p, taille } = sommaire;
    for (let bas = 60; bas < BAS; bas += 4) {
      const egal = ranger(2, taille, p, bas);
      if (egal.p === p) { sommaire = egal; break; }
    }
  }
  while (doc.getNumberOfPages() < sommaire.p) doc.addPage();

  const pages = new Map<string, number>();
  let n = 0;
  for (const [categorie, liste] of groupes) for (const r of liste) {
    avance(++n);
    doc.setPage(doc.getNumberOfPages()).addPage();
    const debut = page();
    pages.set(r.id, debut);

    const photo = r.photo ? await lire(r.photo) : null;
    let haut = 24;
    if (photo && poserPhoto(photo, 0, 0, L, PHOTO)) haut = PHOTO;
    if (haut !== PHOTO) doc.setFillColor(couleurDe(r)).rect(0, 0, L, haut, 'F');

    y = haut + 13;
    style('Gras', 11, ACCENT).text(latin(categorie), MARGE, y);
    const qui = auteur(r);
    if (qui) style('Texte', 10, DOUX).text(latin(`Ajoutée par ${qui.prenom}`), L - MARGE, y, { align: 'right' });
    y += 10;
    style('Titre', 26);
    for (const ligne of couper(r.nom, LARGEUR)) { doc.text(ligne, MARGE, y); y += 10.5; }
    const corps = y + 2;

    // Ingrédients : coupés en blocs de page, car le fond se dessine avant le texte.
    type Ligne = { h: number; ecrire: (y: number, premier: boolean) => void };
    const x = ING.x + 6, l = ING.l - 12;
    const ingredients: Ligne[] = [
      { h: 8, ecrire: (y) => style('Titre', 15).text('Ingrédients', x, y + 5) },
      { h: 8, ecrire: (y) => style('Texte', 10, DOUX).text(`pour ${r.portions} personne${r.portions > 1 ? 's' : ''}`, x, y + 4) },
    ];
    if (!r.ingredients.length) ingredients.push({ h: 8, ecrire: (y) => style('Texte', 11).text('Pas encore écrits.', x, y + 5) });
    r.ingredients.forEach((i, k) => {
      const qty = latin(afficherQty(i.qty * r.portions, i.unit, i.name));
      style('Gras', 11);
      const retrait = qty ? doc.getTextWidth(qty) + 1.8 : 0;
      style('Texte', 11);
      const lignes = couper(i.name, l - retrait);
      ingredients.push({ h: lignes.length * 5 + 3.5, ecrire: (y, premier) => {
        if (k && !premier) doc.setDrawColor(TRAIT).setLineWidth(0.2).line(x, y, x + l, y);
        if (qty) style('Gras', 11, ACCENT).text(qty, x, y + 5.5);
        style('Texte', 11).text(lignes, x + retrait, y + 5.5, { lineHeightFactor: 5 / (11 * 0.3528) });
      } });
    });
    y = corps;
    while (ingredients.length) {
      const bloc: Ligne[] = [];
      let h = 8;
      while (ingredients.length && (y + h + ingredients[0].h <= BAS || (!bloc.length && y === HAUT))) { h += ingredients[0].h; bloc.push(ingredients.shift()!); }
      if (bloc.length) {
        doc.setFillColor(FOND).roundedRect(ING.x, y, ING.l, h, 4, 4, 'F');
        y += 4;
        bloc.forEach((b, k) => { b.ecrire(y, !k); y += b.h; });
      }
      if (ingredients.length) { suivante(); y = HAUT; }
    }

    // Étapes : une étape qui ne tient plus passe entière à la page suivante (coupée seulement si elle dépasse une page).
    doc.setPage(debut);
    y = corps + 4;
    style('Titre', 15).text('Étapes', ETA.x, y + 5);
    y += 12;
    const etapes = r.etapes.split('\n').map((s) => latin(s.replace(/^\s*\d+\s*[.)-]\s*/, ''))).filter(Boolean);
    if (!etapes.length) style('Texte', 11).text('Pas encore écrites.', ETA.x, y + 4);
    etapes.forEach((e, k) => {
      style('Texte', 11);
      const lignes = couper(e, ETA.l - 11);
      if (y + lignes.length * 5.4 > BAS) { suivante(); y = HAUT; }
      doc.setFillColor(ACCENT).circle(ETA.x + 3.5, y + 2.8, 3.5, 'F');
      style('Gras', 10, '#ffffff').text(String(k + 1), ETA.x + 3.5, y + 4.05, { align: 'center' });
      for (const ligne of lignes) {
        if (y + 5.4 > BAS) { suivante(); y = HAUT; }
        style('Texte', 11).text(ligne, ETA.x + 11, y + 4.2);
        y += 5.4;
      }
      y += 3.5;
    });

    if (r.lien && /^https?:\/\//i.test(r.lien)) {
      doc.setPage(debut);
      style('Texte', 10, ACCENT).textWithLink(r.type === 'insta' ? 'Voir la vidéo sur Instagram' : 'Voir la recette sur le site', MARGE, 287, { url: r.lien });
    }
  }

  // Sommaire et numéros de page
  const { e, taille, largeur, ligne, retrait, colonnes } = sommaire;
  for (const s of sommaire.entrees) {
    doc.setPage(s.p);
    if (s.categorie) { style('Titre', 13 * e, ACCENT).text(latin(s.categorie), s.x, s.y); continue; }
    const no = pages.get(s.recette!.id)!, qui = auteur(s.recette!);
    if (qui) pastille(qui, s.x + 1.9 * e, s.y - 1.2 * e, e);
    style('Texte', taille).text(s.lignes, s.x + retrait, s.y, { lineHeightFactor: ligne / (taille * 0.3528) });
    doc.text(String(no), s.x + largeur, s.y, { align: 'right' });
    if (colonnes === 1) {
      const de = s.x + retrait + doc.getTextWidth(s.lignes[0] ?? '') + 2, a = s.x + largeur - 10 * e;
      if (s.lignes.length === 1 && de < a) doc.setDrawColor(DOUX).setLineWidth(0.2).setLineDashPattern([0.3, 1.2], 0).line(de, s.y, a, s.y).setLineDashPattern([], 0);
    }
    doc.link(s.x, s.y - 3.7 * e, largeur, s.lignes.length * ligne + 0.7 * e, { pageNumber: no });
  }
  doc.setPage(2);
  style('Titre', 26, ACCENT).text('Sommaire', MARGE, 32);
  if (plusieurs) {
    let dx = MARGE;
    for (const m of membres) {
      pastille(m, dx + 1.9, 40.8);
      const nom = latin(m.prenom);
      style('Texte', 10).text(nom, dx + 5.5, 42);
      dx += 5.5 + doc.getTextWidth(nom) + 6;
    }
  }
  for (let k = 2; k <= doc.getNumberOfPages(); k++) {
    doc.setPage(k);
    style('Texte', 10, DOUX).text(String(k), L - MARGE, 287, { align: 'right' });
  }
  return doc.output('blob');
}

// Le logo (mêmes formes que scripts/icones.mjs, grille de 120), en blanc.
function marmite(doc: import('jspdf').jsPDF, cx: number, cy: number, e: number) {
  const X = (v: number) => cx + (v - 60) * e, Y = (v: number) => cy + (v - 60) * e;
  doc.setFillColor('#ffffff').setDrawColor('#ffffff').setLineWidth(4 * e).setLineCap('round');
  for (const [x, y, l, h, r] of [[30, 52, 60, 38, 10], [24, 50, 72, 8, 4], [14, 62, 16, 6, 3], [90, 62, 16, 6, 3]]) doc.roundedRect(X(x), Y(y), l * e, h * e, r * e, r * e, 'F');
  for (const [x, y] of [[48, 30], [60, 28], [72, 30]]) doc.lines([[-4 * e, 5 * e, 4 * e, 8 * e, 0, 14 * e]], X(x), Y(y), [1, 1], 'S');
  doc.setLineCap('butt');
}
