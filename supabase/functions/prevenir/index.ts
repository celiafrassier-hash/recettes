// Fonction « prevenir » : notifications « Popote a changé », appelée seulement par l'appli, avec la connexion de la personne.
// { cle: true } : rend la clé publique et si la personne est admin. { prevenir: true } : envoie à tous les téléphones abonnés (admin seulement).
// À déployer dans Supabase : Edge Functions > prevenir > Code, avec les 2 fichiers .ts de ce dossier, « Verify JWT » désactivé
// (la connexion est vérifiée ici). Avant : coller supabase/maj-notifications.sql.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { creerCles, entete } from './vapid.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type' };
const reponse = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const CONTACT = 'https://celiafrassier-hash.github.io/recettes/';

// Créées au premier appel, gardées dans une table que l'appli ne peut pas lire.
async function lireCles() {
  const lire = () => db.from('cle_push').select('publique, privee').maybeSingle();
  let r = await lire();
  if (!r.error && !r.data) {
    await db.from('cle_push').insert(await creerCles()); // deux premiers appels en même temps : la 2e ligne est refusée, on relit
    r = await lire();
  }
  return r.data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: u } = await db.auth.getUser(token);
  const email = u.user?.email?.toLowerCase();
  const { data: m } = email ? await db.from('membre').select('admin').eq('email', email).maybeSingle() : { data: null };
  if (!m) return reponse({ erreur: 'connexion refusée' }, 401);

  const demande = await req.json().catch(() => ({}));
  const cles = await lireCles();
  if (!cles) return reponse({ erreur: 'clés illisibles : coller supabase/maj-notifications.sql' }, 500);
  if (demande.prevenir !== true) return reponse({ cle: cles.publique, admin: m.admin });
  if (!m.admin) return reponse({ erreur: 'réservé' }, 403);

  const { data: abos, error } = await db.from('abonnement').select('endpoint, membre(prenom)');
  if (error) return reponse({ erreur: 'abonnements illisibles' }, 500);
  const prevenus = new Set<string>();
  let rates = 0;
  await Promise.all(abos.map(async (a) => {
    try {
      const r = await fetch(a.endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { authorization: await entete(a.endpoint, cles.publique, cles.privee, CONTACT), ttl: String(3 * 86400), urgency: 'normal', 'content-length': '0' },
      });
      if (r.ok) prevenus.add((a.membre as unknown as { prenom: string }).prenom);
      else if (r.status === 404 || r.status === 410) await db.from('abonnement').delete().eq('endpoint', a.endpoint); // appli désinstallée
      else { rates++; console.error('envoi refusé', r.status, await r.text()); }
    } catch (e) {
      rates++;
      console.error('envoi raté', e);
    }
  }));
  return reponse({ prevenus: [...prevenus], rates });
});
