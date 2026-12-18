/** Erorile de autentificare Firebase, traduse. */
const ERRORS: Record<string, string> = {
  'auth/unauthorized-domain': 'Domeniul site-ului nu e autorizat în Firebase (Authentication → Settings → Authorized domains).',
  'auth/operation-not-allowed': 'Conectarea cu Google nu e activată în Firebase (Authentication → Sign-in method).',
  'auth/network-request-failed': 'Fără internet — conectarea are nevoie de rețea.',
  'auth/configuration-not-found': 'Authentication nu e activat în proiectul Firebase.',
}
export const authErrorText = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? ''
  return ERRORS[code] ?? `Conectarea a eșuat${code ? ` (${code})` : ''}.`
}
