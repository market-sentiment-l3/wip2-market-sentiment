// Adressen der eingebauten Anmeldung von Azure Static Web Apps (LF-01).
// Laut Microsoft braucht das Ziel nach der Anmeldung eine vollständige Adresse.
export const anmeldeAdresse = () => `/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent(`${window.location.origin}/`)}`;
export const abmeldeAdresse = '/.auth/logout?post_logout_redirect_uri=/login';

/** Name aus der Sitzung, z. B. die E-Mail-Adresse. Funktioniert auch, wenn die Datenbank noch startet. */
export async function sitzungsName(signal) {
  const antwort = await fetch('/.auth/me', { signal });
  return (await antwort.json())?.clientPrincipal?.userDetails ?? '';
}
