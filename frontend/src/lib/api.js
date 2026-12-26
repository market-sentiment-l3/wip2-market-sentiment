// Aufrufe der eigenen API (/api/...). Fehler kommen immer als ApiFehler mit Status, Code und deutschem Text.
export class ApiFehler extends Error {
  constructor(status, code, text) {
    super(text);
    this.name = 'ApiFehler';
    this.status = status;
    this.code = code;
  }
}

export async function apiGet(pfad, { signal } = {}) {
  // Ohne gültige Sitzung leitet die Static Web App auf /login um (staticwebapp.config.json). fetch() würde der
  // Umleitung folgen und die HTML-Seite mit Status 200 liefern. Mit "manual" ist die Umleitung erkennbar.
  const antwort = await fetch(`/api/${pfad}`, { signal, redirect: 'manual' });
  if (antwort.type === 'opaqueredirect' || antwort.status === 401) {
    throw new ApiFehler(401, 'NICHT_ANGEMELDET', 'Bitte melde dich an.');
  }
  const daten = await antwort.json().catch(() => null);
  if (!antwort.ok || daten === null) {
    throw new ApiFehler(antwort.status, daten?.code ?? 'SERVERFEHLER', daten?.fehler ?? 'Die Daten konnten nicht geladen werden.');
  }
  return daten;
}
