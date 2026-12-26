// Ermittelt die benutzer_id der angemeldeten Person (LF-04, Pflichtenheft Kap. 6.1).
//
// Die ID kommt immer aus der Anmeldung, nie aus der Adresse oder dem Inhalt der Anfrage.
import { leseAnmeldung } from './anmeldung.js';
import { ohneBenutzer, sql } from './datenbank.js';
import { ApiFehler } from './fehler.js';

function pruefeAktiv(benutzer) {
  if (!benutzer.ist_aktiv) {
    throw new ApiFehler(403, 'KONTO_GESPERRT', 'Dein Konto ist gesperrt. Bitte wende dich an das Projektteam.');
  }
}

/** Legt die Person beim ersten Mal an, sonst wird nur letzter_login_am aktualisiert. Liefert das Profil. */
export async function meldeBenutzerAn(request) {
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
  const { ist_aktiv, ...profil } = ergebnis.recordset[0];
  pruefeAktiv({ ist_aktiv });
  return profil;
}

/**
 * Liefert die benutzer_id für einen persönlichen Endpunkt. Wirft 401 ohne Anmeldung und 403 bei gesperrtem Konto.
 *
 *   const benutzerId = await holeBenutzerId(request);
 *   const liste = await mitBenutzer(benutzerId, async (anfrage) => ...);
 */
export async function holeBenutzerId(request) {
  const { principalId } = leseAnmeldung(request);
  const ergebnis = await ohneBenutzer((anfrage) => anfrage()
    .input('principal', sql.NVarChar(128), principalId)
    .query('SELECT benutzer_id, ist_aktiv FROM dbo.benutzer WHERE principal_id = @principal'));
  const benutzer = ergebnis.recordset[0];
  // Das Frontend ruft /api/me zuerst auf. Kommt ein anderer Aufruf zuvor, wird die Person hier angelegt.
  if (!benutzer) return (await meldeBenutzerAn(request)).benutzer_id;
  pruefeAktiv(benutzer);
  return benutzer.benutzer_id;
}
