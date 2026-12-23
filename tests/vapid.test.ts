import { expect, it } from 'vitest';
import { b64, creerCles, entete } from '../supabase/functions/prevenir/vapid.ts';

const octets = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

it('signe pour le bon serveur, avec une clé que le téléphone peut vérifier', async () => {
  const { publique, privee } = await creerCles();
  expect(octets(publique)).toHaveLength(65);
  const [, t, k] = (await entete('https://web.push.apple.com/abc', publique, privee, 'https://exemple.fr/')).match(/^vapid t=(.+), k=(.+)$/)!;
  expect(k).toBe(publique);
  const [tete, corps, signature] = t.split('.');
  const dit = JSON.parse(new TextDecoder().decode(octets(corps)));
  expect(dit.aud).toBe('https://web.push.apple.com');
  expect(dit.exp - Date.now() / 1000).toBeLessThan(24 * 3600); // refusé au-delà
  const cle = await crypto.subtle.importKey('raw', octets(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, cle, octets(signature), new TextEncoder().encode(`${tete}.${corps}`))).toBe(true);
  expect(b64(new Uint8Array([251, 255]))).toBe('-_8');
});
