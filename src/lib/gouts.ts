import { alimentsDans, infoAliment, mots, nomExact } from './aliments';
import type { Recette } from './carnet';
import { norm } from './texte';

// Régime, goûts et budget de courses par semaine d'une personne (pages Paramètres et Courses). Popote signale les recettes, elle n'en cache aucune.
export type Regime = 'vegetarien' | 'pescetarien' | 'vegan' | 'sans-porc';
export type Gouts = { regimes: Regime[]; autre: { nom: string; aliments: string[] }; evite: string[]; personnes: number; budget?: number };
export const GOUTS_VIDES: Gouts = { regimes: [], autre: { nom: '', aliments: [] }, evite: [], personnes: 1 };

const PORC = 'porc|filet mignon|lardon|bacon|jambon|jambon cru|mortadelle|chorizo|saucisse|pancetta|guanciale|coppa|speck|saucisson|rillette|boudin|andouille|andouillette|travers|echine|rosette|lard|poitrine fumee|saindou|jambonneau|salami|cervela|chipolata|diot|fromage de tete|pepperoni|nduja|soubressade|fuet|knack|saucisse de strasbourg|saucisse de morteau|rouelle|saute de porc|pate en croute|chair a saucisse';
const VIANDE = `${PORC}|gesier|foie|foie gras|lapin|caille|pintade|cheval|charcuterie|kefta|bresaola|pate de campagne|gelatine`;
const MER = 'anchoi|surimi|lotte|raie|sole|crabe|homard|langoustine|gamba|huitre|sauce huitre|nuoc-mam|poulpe|seiche|encornet|oeuf de lompe|tarama|hareng|rouget';
export const REGIMES: { id: Regime; nom: string; detail: string; familles: string[]; noms: string }[] = [
  { id: 'vegetarien', nom: 'Végétarien', detail: 'Sans viande ni poisson', familles: ['viande', 'volaille', 'poisson', 'fruit de mer'], noms: `${VIANDE}|${MER}` },
  { id: 'pescetarien', nom: 'Pescétarien', detail: 'Du poisson, pas de viande', familles: ['viande', 'volaille'], noms: VIANDE },
  { id: 'vegan', nom: 'Végan', detail: 'Aucun produit animal', familles: ['viande', 'volaille', 'poisson', 'fruit de mer', 'oeuf', 'laitier', 'fromage'], noms: `${VIANDE}|${MER}|miel|mayonnaise|chocolat au lait|chocolat blanc|pate a tartiner` },
  { id: 'sans-porc', nom: 'Sans porc', detail: '', familles: [], noms: PORC },
];

const dans = (texte: string, mot: string) => ` ${texte} `.includes(` ${mot} `);
// « lardons végétaux », « lait de soja » : pas un produit animal.
const vegetal = (t: string) => /\b(vegetal|vegetale|vegetau|vegetarien|vegetarienne|vegan|soja|avoine|coco|tofu)\b/.test(t);
const citesDans = (texte: string) => {
  const premier = infoAliment(texte);
  return [...(premier ? [premier] : []), ...alimentsDans(texte)];
};

function contreRegime(texte: string, r: (typeof REGIMES)[number]): boolean {
  const t = norm(texte);
  if (vegetal(t)) return false;
  if (r.id === 'sans-porc' && /\b(volaille|poulet|dinde|boeuf|veau|canard|agneau)\b/.test(t)) return false; // « jambon de dinde »
  if (r.id !== 'sans-porc' && /\bbouillon\b.*\b(volaille|poulet|boeuf|viande)\b/.test(t)) return true;
  return citesDans(texte).some((i) => r.familles.includes(norm(i.famille)) || r.noms.split('|').includes(norm(i.nom)))
    || r.noms.split('|').some((n) => dans(t, n));
}

// Mots qui désignent tout un groupe d'aliments.
const GROUPES: Record<string, { familles: string[]; noms?: string; dit: string }> = {
  fruit: { familles: ['fruit'], dit: 'tous les fruits' },
  legume: { familles: ['legume'], dit: 'tous les légumes' },
  salade: { familles: ['salade'], dit: 'toutes les salades' },
  viande: { familles: ['viande', 'volaille'], noms: VIANDE, dit: 'toutes les viandes' },
  volaille: { familles: ['volaille'], dit: 'toutes les volailles' },
  porc: { familles: [], noms: PORC, dit: 'porc, jambon, lardons, saucisse…' },
  poisson: { familles: ['poisson'], noms: MER, dit: 'tous les poissons' },
  'fruit de mer': { familles: ['fruit de mer'], noms: MER, dit: 'tous les fruits de mer' },
  fromage: { familles: ['fromage'], dit: 'tous les fromages' },
  laitage: { familles: ['laitier', 'fromage'], dit: 'lait, beurre, crème, fromages…' },
  'produit laitier': { familles: ['laitier', 'fromage'], dit: 'lait, beurre, crème, fromages…' },
  alcool: { familles: [], noms: 'vin|vin blanc|vin rouge|biere|cidre|armagnac|cognac|rhum|vodka|whisky|kirsch|champagne|prosecco|liqueur|porto|marsala|aperol|martini|gin|tequila', dit: 'vin, bière, rhum…' },
};
// Ingrédients faits à partir d'un aliment (« concentré de tomate »), et ceux qui n'en ont plus le goût.
const TIRES = /^(concentre|sauce|coulis|jus|puree|filet|beurre|farine)\b/;
const LOIN = /^(huile|vinaigre)\b/;

// Le texte d'un ingrédient contient-il cet aliment ? « pomme » n'est pas « pomme de terre », « vin » pas « vinaigre de vin ».
export function contient(texte: string, aliment: string): boolean {
  const t = norm(texte);
  const a = norm(nomExact(aliment) ?? aliment);
  if (!a) return false;
  const g = GROUPES[norm(aliment)];
  const cites = citesDans(texte);
  if (g) return !(vegetal(t) && !['fruit', 'legume', 'salade'].includes(norm(aliment))) && (cites.some((i) => g.familles.includes(norm(i.famille))) || (g.noms ?? '').split('|').some((n) => n && dans(t, n) && !LOIN.test(t)));
  if (cites.some((i) => {
    const x = norm(i.nom);
    return x === a || (x.startsWith(`${a} `) && !/^(de|du|d|a|au)\b/.test(x.slice(a.length + 1)))
      || (x.endsWith(` ${a}`) && !LOIN.test(x) && (TIRES.test(x) || norm(infoAliment(aliment)?.famille ?? '') === norm(i.famille)));
  })) return true;
  // Aliment inconnu du dictionnaire, ou plat tout prêt (« cheesecake ») : on cherche le mot.
  const connu = infoAliment(aliment);
  return (!connu || !!connu.pret) && dans(t, a) && !LOIN.test(t);
}

// Ce que Popote comprend d'un aliment écrit à la main, à montrer tout de suite ; '' = elle ne le connaît pas.
const CONNUS = new Set(mots.map(norm));
export function reconnu(aliment: string): string {
  const n = norm(aliment);
  if (GROUPES[n]) return `Reconnu : ${GROUPES[n].dit}`;
  const nom = nomExact(aliment);
  if (nom) return norm(nom) === n ? 'Reconnu' : `Reconnu : ${nom}`;
  return CONNUS.has(n) ? 'Reconnu' : '';
}

export type Signal = { regime: string[]; evite: string[] };
// Les ingrédients d'une recette qui ne vont pas (son nom, si elle n'a pas encore d'ingrédients).
export function signaler(r: Pick<Recette, 'nom' | 'ingredients'>, g: Gouts): Signal {
  const textes = r.ingredients.length ? r.ingredients.map((i) => i.name) : [r.nom];
  const regimes = REGIMES.filter((x) => g.regimes.includes(x.id));
  const uniques = (l: string[]) => [...new Set(l)];
  return {
    regime: uniques(textes.filter((t) => regimes.some((x) => contreRegime(t, x)) || g.autre.aliments.some((a) => contient(t, a)))),
    evite: uniques(textes.filter((t) => g.evite.some((a) => contient(t, a)))),
  };
}
