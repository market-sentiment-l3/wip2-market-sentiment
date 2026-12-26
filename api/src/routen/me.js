// GET /api/me: Eigenes Profil (LF-01, Pflichtenheft v0.4 Kap. 6.1).
//
// Das Frontend ruft den Endpunkt nach der Anmeldung auf. Beim ersten Mal wird der Benutzer mit der Rolle
// "nutzer" angelegt, danach nur der Zeitpunkt der letzten Anmeldung aktualisiert.
import { leseAnmeldung } from '../lib/anmeldung.js';
import { ohneBenutzer, sql } from '../lib/datenbank.js';
import { ApiFehler } from '../lib/fehler.js';

export async function me(request) {
  const { principalId, anzeigename, anbieter } = leseAnmeldung(request);

  // HOLDLOCK: Zwei gleichzeitige erste Aufrufe (z. B. zwei Tabs) legen den Benutzer nur einmal an.
  const ergebnis = await ohneBenutzer((anfrage) => anfrage()
    .input('principal', sql.NVarChar(128), principalId)
    .input('anbieter', sql.NVarChar(20), anbieter)
    .input('name', sql.NVarChar(100), anzeigename)
    .query(`
      MERGE dbo.benutzer WITH (HOLDLOCK) AS ziel
      USING (SELECT @principal AS principal_id) AS quelle ON ziel.principal_id = quelle.principal_id
      WHEN MATCHED THEN
        UPDATE SET letzter_login_am = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (principal_id, identity_provider, anzeigename, letzter_login_am)
        VALUES (@principal, @anbieter, @name, SYSUTCDATETIME())
      OUTPUT inserted.benutzer_id, inserted.anzeigename, inserted.rolle, inserted.ist_aktiv,
             inserted.erstellt_am, inserted.letzter_login_am;`));
  const { ist_aktiv: istAktiv, ...profil } = ergebnis.recordset[0];
  if (!istAktiv) {
    throw new ApiFehler(403, 'KONTO_GESPERRT', 'Dein Konto ist gesperrt. Bitte wende dich an das Projektteam.');
  }
  return { status: 200, jsonBody: profil, headers: { 'Cache-Control': 'no-store' } };
}
