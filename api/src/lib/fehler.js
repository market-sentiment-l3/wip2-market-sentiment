// Einheitliches Fehlerformat aller Endpunkte (Pflichtenheft v0.4, Kap. 8).
//
// Jede Fehlerantwort hat denselben Aufbau, damit das Frontend Fehler an einer Stelle behandeln kann:
//   { "fehler": "Text für die Anzeige", "code": "NICHT_GEFUNDEN" }
// Der HTTP-Status steht im Status der Antwort: 400, 401, 403, 404, 409 oder 503 (Datenbank startet).
// Unerwartete Fehler werden zu 500.

/** Ein erwarteter Fehler, den ein Endpunkt bewusst auslöst (z. B. 400, 404, 409). */
export class ApiFehler extends Error {
  constructor(status, code, meldung, ursache) {
    super(meldung, ursache === undefined ? undefined : { cause: ursache });
    this.name = 'ApiFehler';
    this.status = status;
    this.code = code;
  }
}

export function fehlerAntwort(status, code, meldung) {
  return { status, jsonBody: { fehler: meldung, code } };
}

/**
 * Umhüllt einen Endpunkt: Ein ApiFehler wird zur passenden Antwort, jeder andere Fehler zu 500.
 * Technische Ursachen gehen nur ins Protokoll (Application Insights), nicht an den Browser.
 */
export function mitFehlerbehandlung(handler) {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (err) {
      if (err instanceof ApiFehler) {
        if (err.cause) context.warn(`${err.code} in ${context.functionName}:`, err.cause);
        return fehlerAntwort(err.status, err.code, err.message);
      }
      context.error(`Unerwarteter Fehler in ${context.functionName}:`, err);
      return fehlerAntwort(500, 'SERVERFEHLER', 'Es ist ein unerwarteter Fehler aufgetreten. Bitte später erneut versuchen.');
    }
  };
}
