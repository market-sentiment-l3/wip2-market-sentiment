// Einheitliches Fehlerformat aller Endpunkte.
//
// Jede Fehlerantwort hat denselben Aufbau, damit das Frontend Fehler an einer Stelle behandeln kann:
//   { "fehler": { "code": "NICHT_GEFUNDEN", "meldung": "Text für die Anzeige", "details": { ... } } }
// "details" ist optional. Der HTTP-Statuscode steht nur im Status der Antwort.

/** Ein erwarteter Fehler, den ein Endpunkt bewusst auslöst (z. B. 400, 404, 409). */
export class ApiFehler extends Error {
  constructor(status, code, meldung, details, ursache) {
    super(meldung, ursache === undefined ? undefined : { cause: ursache });
    this.name = 'ApiFehler';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function fehlerAntwort(status, code, meldung, details) {
  const fehler = { code, meldung };
  if (details !== undefined) fehler.details = details;
  return { status, jsonBody: { fehler } };
}

/**
 * Umhüllt einen Endpunkt: Ein ApiFehler wird zur passenden Antwort, jeder andere Fehler zu 500.
 * Bei 500 geht die technische Ursache nur ins Protokoll (Application Insights), nicht an den Browser.
 */
export function mitFehlerbehandlung(handler) {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (err) {
      if (err instanceof ApiFehler) {
        if (err.cause) context.warn(`${err.code} in ${context.functionName}:`, err.cause);
        return fehlerAntwort(err.status, err.code, err.message, err.details);
      }
      context.error(`Unerwarteter Fehler in ${context.functionName}:`, err);
      return fehlerAntwort(500, 'SERVERFEHLER', 'Es ist ein unerwarteter Fehler aufgetreten. Bitte später erneut versuchen.');
    }
  };
}
