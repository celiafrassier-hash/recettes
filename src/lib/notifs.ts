import { supabase } from './supabase';

// Clé publique du serveur, et si la personne a le droit de prévenir les autres. null = pas de réseau, ou fonction pas encore installée.
export type Serveur = { cle: string; admin: boolean };
export async function lireServeur(): Promise<Serveur | null> {
  const { data } = await supabase.functions.invoke<Serveur>('prevenir', { body: { cle: true } }).catch(() => ({ data: null }));
  return data?.cle ? data : null;
}

// Sur iPhone, seulement si Popote est sur l'écran d'accueil.
export const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function abonnement() {
  if (!possible()) return null;
  return (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;
}
export const actives = async () => Notification.permission === 'granted' && !!(await abonnement());

// À appeler directement au toucher d'un bouton : l'iPhone refuse sinon de poser la question.
export async function activer(cle: string): Promise<'oui' | 'refus' | 'erreur'> {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return 'refus';
    const sw = await navigator.serviceWorker.ready;
    const abo = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle });
    const { error } = await supabase.from('abonnement').upsert({ endpoint: abo.endpoint });
    if (!error) return 'oui';
    await abo.unsubscribe();
    return 'erreur';
  } catch {
    return 'erreur';
  }
}

export async function couper() {
  const abo = await abonnement().catch(() => null);
  if (!abo) return;
  await supabase.from('abonnement').delete().eq('endpoint', abo.endpoint);
  await abo.unsubscribe().catch(() => {});
}
