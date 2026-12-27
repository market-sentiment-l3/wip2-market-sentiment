// Aufrufe der eigenen API (/api/...). Fehler kommen immer als ApiFehler mit Status, Code und deutschem Text.
export class ApiFehler extends Error {
  constructor(status, code, text) {
    super(text);
    this.name = 'ApiFehler';
    this.status = status;
    this.code = code;
  }
}

export async function api(pfad, { signal, method = 'GET', body } = {}) {
  // Ohne gültige Sitzung leitet die Static Web App auf /login um (staticwebapp.config.json). fetch() würde der
  // Umleitung folgen und die HTML-Seite mit Status 200 liefern. Mit "manual" ist die Umleitung erkennbar.
  const antwort = await fetch(`/api/${pfad}`, {
    signal, method, redirect: 'manual', cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body),
  });
  if (antwort.type === 'opaqueredirect' || antwort.status === 401) {
    throw new ApiFehler(401, 'NICHT_ANGEMELDET', 'Bitte melde dich an.');
  }
  if (antwort.status === 204 && method === 'DELETE') return;
  const daten = await antwort.json().catch(() => null);
  if (!antwort.ok || daten === null) {
    const meldungen = method === 'POST' && pfad === 'beobachtungsliste' ? {
      BEREITS_VORHANDEN: 'Das Wertpapier steht bereits auf deiner Beobachtungsliste.',
      LIMIT_ERREICHT: 'Die Beobachtungsliste ist voll (maximal 20 Wertpapiere).',
    } : {};
    if (method === 'POST' && pfad === 'auswertungen' && daten?.code === 'LIMIT_ERREICHT') {
      throw new ApiFehler(antwort.status, daten.code, 'Du hast bereits 50 Auswertungen gespeichert. Lösche eine, um eine neue zu speichern.');
    }
    throw new ApiFehler(antwort.status, daten?.code ?? 'SERVERFEHLER',
      meldungen[daten?.code] ?? daten?.fehler ?? 'Die Anfrage ist fehlgeschlagen.');
  }
  return daten;
}

export function apiGet(pfad, optionen) {
  return api(pfad, optionen);
}
