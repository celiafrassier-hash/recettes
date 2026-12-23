// Signature des notifications (VAPID, RFC 8292). Pas de texte dans l'envoi : c'est public/sw.js qui l'écrit, donc rien à chiffrer.
export const b64 = (o: Uint8Array | ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ALGO = { name: 'ECDSA', namedCurve: 'P-256' };

export async function creerCles(): Promise<{ publique: string; privee: JsonWebKey }> {
  const k = await crypto.subtle.generateKey(ALGO, true, ['sign', 'verify']);
  return { publique: b64(await crypto.subtle.exportKey('raw', k.publicKey)), privee: await crypto.subtle.exportKey('jwk', k.privateKey) };
}

export async function entete(endpoint: string, publique: string, privee: JsonWebKey, contact: string): Promise<string> {
  const texte = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));
  const corps = `${texte({ typ: 'JWT', alg: 'ES256' })}.${texte({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact })}`;
  const cle = await crypto.subtle.importKey('jwk', privee, ALGO, false, ['sign']);
  const signe = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, new TextEncoder().encode(corps));
  return `vapid t=${corps}.${b64(signe)}, k=${publique}`;
}
