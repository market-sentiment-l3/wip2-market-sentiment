# Deploymentanleitung

Stand: 28.12.2026 · Ticket MS-83 · Grundlage: Pflichtenheft v0.4, Kap. 3.5

Mit dieser Anleitung richtet eine Person ohne Vorwissen zum Projekt die Anwendung in einem eigenen Azure-Abo ein und
veröffentlicht sie. Wer nur eine Änderung am bestehenden Projekt veröffentlichen will, liest ab
[Abschnitt 7](#7-änderungen-veröffentlichen). Die Einstellungen unserer eigenen Umgebung und die Gründe dafür stehen in
[azure-umgebung.md](azure-umgebung.md).

**Passwörter, Schlüssel und Token gehören nie ins Repository, in Jira oder in einen Chat.** Hier stehen nur ihre Namen.

## Überblick

| Teil | Ordner | Läuft in Azure als | Veröffentlichung |
|---|---|---|---|
| Frontend und API | `frontend`, `api` | Static Web App | automatisch bei jedem Merge in `main` (`swa-deploy.yml`) |
| Importe | `import` | Function App | automatisch bei Änderungen unter `import/` (`import-deploy.yml`) |
| Datenbank | `db` | Azure SQL Database | von Hand, nummerierte Skripte |

Reihenfolge: Ressourcen anlegen → Datenbank einrichten → Zugänge einrichten → GitHub verbinden → veröffentlichen → prüfen.

## 1. Voraussetzungen

**Konten und Rechte**

- Azure-Abo mit der Rolle **Owner**. Contributor reicht nicht, weil Rollen vergeben werden.
- Recht, in Microsoft Entra ID App-Registrierungen anzulegen. Im eigenen Verzeichnis ist das vorhanden.
- GitHub-Repository mit diesem Code und der Rolle **Admin**, um Secrets anzulegen. In einem Fork müssen die Workflows
  unter „Actions“ einmal eingeschaltet werden.
- Kostenlose API-Schlüssel von [Finnhub](https://finnhub.io) und [Alpha Vantage](https://www.alphavantage.co)

**Programme**

- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli), geprüft mit Version 2.94
- [GitHub CLI](https://cli.github.com)
- Git, unter Windows mit Git Bash
- Node.js 22, nur für Testdaten und lokalen Start

Alle Befehle sind für **Bash** geschrieben, unter Windows also für Git Bash und nicht für PowerShell.

## 2. Vorbereiten

Diesen Block in jedem neuen Terminal zuerst ausführen. Die Namen von Function App, SQL Server, Key Vault und Storage Account
müssen **weltweit eindeutig** sein, deshalb eigene Namen eintragen. Beim Storage Account sind nur Kleinbuchstaben und
Ziffern erlaubt, höchstens 24 Zeichen.

```bash
export MSYS_NO_PATHCONV=1            # nur für Git Bash nötig, sonst ohne Wirkung
wert() { az "$@" -o tsv | tr -d '\r'; }   # liest einen einzelnen Wert aus Azure

REPO=<organisation>/<repository>     # GitHub-Repository
G=rg-marketsentiment                 # Ressourcengruppe
REGION=swedencentral
SWA=stapp-marketsentiment            # Frontend und API
SWA_REGION=eastus2
FUNC=<name-function-app>
SQLSERVER=<name-sql-server>
DB=sqldb-marketsentiment
KV=<name-key-vault>
SPEICHER=<namestorageaccount>
LOG=log-marketsentiment
APPI=appi-marketsentiment
IDENT=id-github-import-deploy        # Identität für GitHub Actions
API_APP=app-marketsentiment-api      # Dienstkonto der API
```

Anmelden und das richtige Abo wählen:

```bash
az login
az account set --subscription "<Name oder ID des Abos>"
az account show --query "{Abo:name, Konto:user.name}" -o table
gh auth login
```

Bei einem neuen Abo die Dienste einmalig freischalten. Das dauert einige Minuten:

```bash
for p in Microsoft.Web Microsoft.Sql Microsoft.KeyVault Microsoft.Storage \
         Microsoft.OperationalInsights Microsoft.Insights Microsoft.ManagedIdentity; do
  az provider register --namespace $p --wait
done
```

## 3. Azure-Ressourcen anlegen

| Ressource | Tarif | Region |
|---|---|---|
| Static Web App | Free | East US 2 |
| Function App | Flex Consumption, Node.js 22, 512 MB | Sweden Central |
| SQL Server und Datenbank | Free Tier, Serverless, max. 2 vCores, 32 GB | Sweden Central |
| Key Vault | Standard | Sweden Central |
| Storage Account | Standard LRS | Sweden Central |
| Log Analytics und Application Insights | nach Verbrauch, 30 Tage gespeichert | Sweden Central |

Static Web Apps gibt es nur in wenigen Regionen. Warum wir diese gewählt haben, steht in
[azure-umgebung.md](azure-umgebung.md#abweichungen-vom-pflichtenheft-v03).

**3.1 Ressourcengruppe und Protokolle**

```bash
az group create -n $G -l $REGION -o none
az monitor log-analytics workspace create -g $G -n $LOG -l $REGION --retention-time 30 -o none
az extension add --name application-insights
az monitor app-insights component create --app $APPI -g $G -l $REGION --application-type web \
  --workspace "$(wert monitor log-analytics workspace show -g $G -n $LOG --query id)" -o none
```

**3.2 Datenbank**

Der Server erlaubt nur die Anmeldung über Microsoft Entra ID. Das eigene Konto wird Administrator, ein SQL-Passwort gibt es
nicht.

```bash
az sql server create -n $SQLSERVER -g $G -l $REGION --minimal-tls-version 1.2 \
  --enable-ad-only-auth --external-admin-principal-type User \
  --external-admin-name "$(wert ad signed-in-user show --query userPrincipalName)" \
  --external-admin-sid "$(wert ad signed-in-user show --query id)" -o none

az sql db create -n $DB -s $SQLSERVER -g $G --edition GeneralPurpose --compute-model Serverless \
  --family Gen5 --capacity 2 --min-capacity 0.5 --max-size 32GB --backup-storage-redundancy Local \
  --use-free-limit --free-limit-exhaustion-behavior AutoPause -o none

az sql server firewall-rule create -g $G -s $SQLSERVER -n AllowAllWindowsAzureIps \
  --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0 -o none
```

Die Firewall-Regel lässt Verbindungen aus allen Azure-Diensten zu, auch aus fremden Abos. Der Schutz ist die Anmeldung über
Entra ID.

**3.3 Key Vault, Storage Account und Function App**

```bash
az keyvault create -n $KV -g $G -l $REGION --enable-rbac-authorization true -o none
az storage account create -n $SPEICHER -g $G -l $REGION --sku Standard_LRS \
  --allow-blob-public-access false --min-tls-version TLS1_2 -o none
az functionapp create -n $FUNC -g $G --storage-account $SPEICHER --flexconsumption-location $REGION \
  --runtime node --runtime-version 22 --instance-memory 512 --app-insights $APPI \
  --assign-identity '[system]' --https-only true -o none
```

**3.4 Static Web App**

```bash
az staticwebapp create -n $SWA -g $G -l $SWA_REGION --sku Free -o none
wert staticwebapp show -n $SWA -g $G --query defaultHostname     # Adresse der Anwendung
```

**3.5 Budget-Alarm (empfohlen)**

Portal → Kostenverwaltung → Budgets → Hinzufügen: 5 pro Monat, E-Mail bei 25, 50 und 80 %. Der Alarm warnt nur, er stoppt
nichts.

## 4. Datenbank einrichten

Portal → SQL-Datenbank → **Abfrage-Editor** → mit Microsoft Entra anmelden. Meldet der Editor eine gesperrte IP-Adresse,
diese dort freigeben und die Regel nach der Arbeit unter SQL Server → Netzwerk wieder löschen.

Die Skripte aus dem Ordner `db` in dieser Reihenfolge ausführen, jedes in einer eigenen Abfrage:

| Nr. | Skript | Inhalt |
|---|---|---|
| 1 | `001_schema.sql` | Tabellen, Prüfregeln und Indizes |
| 2 | `002_rls.sql` | Row-Level Security: Jede Person sieht nur ihre eigenen Daten |
| 3 | `003_startwertpapiere.sql` | NVDA, MSFT, SAP, SPY, TSLA |
| 4 | `004_rolle_import.sql` | Rechte der Importe |
| 5 | `005_rolle_api.sql` | Rechte der API |

Alle Skripte lassen sich wiederholen, vorhandene Daten bleiben erhalten. `db/tests/pruefung.sql` **nie** in Azure ausführen.
Kommen später Skripte mit höherer Nummer dazu, folgen sie in der Reihenfolge der Nummern.

Kontrolle, das Ergebnis muss 5 sein:

```sql
SELECT COUNT(*) FROM dbo.wertpapier;
```

Optional: erfundene Testdaten laden, siehe [db/testdaten/README.md](../db/testdaten/README.md).

## 5. Zugänge und Einstellungen

### 5.1 Importe: Datenbank und Key Vault

Die Function App meldet sich mit ihrer eigenen Azure-Identität an, ohne Passwort. Im Abfrage-Editor, mit dem eigenen Namen
der Function App:

```sql
CREATE USER [<name-function-app>] FROM EXTERNAL PROVIDER;
ALTER ROLE rolle_import ADD MEMBER [<name-function-app>];
```

Danach im Terminal. Die Function App darf Schlüssel nur lesen, das eigene Konto darf sie eintragen:

```bash
KV_ID=$(wert keyvault show -n $KV --query id)
az role assignment create --role "Key Vault Secrets User" --scope "$KV_ID" \
  --assignee-principal-type ServicePrincipal \
  --assignee-object-id "$(wert functionapp identity show -n $FUNC -g $G --query principalId)" -o none
az role assignment create --role "Key Vault Secrets Officer" --scope "$KV_ID" \
  --assignee-principal-type User --assignee-object-id "$(wert ad signed-in-user show --query id)" -o none

az functionapp config appsettings set -n $FUNC -g $G -o none --settings \
  "SQL_SERVER=$SQLSERVER.database.windows.net" "SQL_DATABASE=$DB" \
  "FINNHUB_API_KEY=@Microsoft.KeyVault(SecretUri=https://$KV.vault.azure.net/secrets/finnhub-api-key/)" \
  "ALPHAVANTAGE_API_KEY=@Microsoft.KeyVault(SecretUri=https://$KV.vault.azure.net/secrets/alphavantage-api-key/)"
```

Die beiden Schlüssel im Portal eintragen: Key Vault → Geheimnisse → Generieren/Importieren, mit den Namen `finnhub-api-key`
und `alphavantage-api-key`. So landen sie nicht im Verlauf des Terminals. Danach die Function App neu starten:

```bash
az functionapp restart -n $FUNC -g $G
```

### 5.2 API: Datenbank

Die API einer Static Web App kann weder eine eigene Azure-Identität noch den Key Vault nutzen. Sie bekommt deshalb ein
Dienstkonto mit Geheimnis:

```bash
az ad app create --display-name $API_APP --sign-in-audience AzureADMyOrg -o none
APP_ID=$(wert ad app list --display-name $API_APP --query "[0].appId")
az ad sp create --id "$APP_ID" -o none
```

Im Abfrage-Editor:

```sql
CREATE USER [app-marketsentiment-api] FROM EXTERNAL PROVIDER;
ALTER ROLE rolle_api ADD MEMBER [app-marketsentiment-api];
```

Geheimnis erzeugen und direkt eintragen, ohne es anzuzeigen:

```bash
APP_ID=$(wert ad app list --display-name $API_APP --query "[0].appId")
GEHEIMNIS=$(wert ad app credential reset --id "$APP_ID" --years 1 --query password 2>/dev/null)
az staticwebapp appsettings set -n $SWA -g $G -o none --setting-names \
  SQL_AUTH=entra-app "SQL_SERVER=$SQLSERVER.database.windows.net" "SQL_DATABASE=$DB" \
  "SQL_TENANT_ID=$(wert account show --query tenantId)" "SQL_CLIENT_ID=$APP_ID" "SQL_CLIENT_SECRET=$GEHEIMNIS"
unset GEHEIMNIS
```

Das Geheimnis gilt ein Jahr. Zum Erneuern nur diesen letzten Block wiederholen, das alte wird dabei ungültig.

### 5.3 Anmeldung der Nutzer

Hier ist nichts einzurichten. Die Anmeldung über Microsoft ist in Static Web Apps enthalten, die Regeln stehen in
`frontend/public/staticwebapp.config.json`. Anmelden kann sich jede Person mit einem Microsoft-Konto.

### 5.4 Alle Anwendungseinstellungen

| Wo | Name | Inhalt | Geheim |
|---|---|---|---|
| Static Web App | `SQL_AUTH` | `entra-app` | nein |
| Static Web App, Function App | `SQL_SERVER` | Adresse des SQL Servers | nein |
| Static Web App, Function App | `SQL_DATABASE` | Name der Datenbank | nein |
| Static Web App | `SQL_TENANT_ID` | ID des Entra-Verzeichnisses | nein |
| Static Web App | `SQL_CLIENT_ID` | ID des Dienstkontos der API | nein |
| Static Web App | `SQL_CLIENT_SECRET` | Geheimnis des Dienstkontos | **ja** |
| Function App | `FINNHUB_API_KEY`, `ALPHAVANTAGE_API_KEY` | Verweis auf den Key Vault | nein, der Schlüssel liegt im Key Vault |
| Function App | `AzureWebJobsStorage`, `DEPLOYMENT_STORAGE_CONNECTION_STRING`, `APPLICATIONINSIGHTS_CONNECTION_STRING` | legt Azure selbst an, nicht ändern | **ja** |

## 6. GitHub verbinden

| Secret | Wofür | Geheim |
|---|---|---|
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | Frontend und API veröffentlichen | **ja** |
| `AZURE_IMPORT_CLIENT_ID` | Importe veröffentlichen | nein, nur eine ID |
| `AZURE_TENANT_ID` | Importe veröffentlichen | nein, nur eine ID |
| `AZURE_SUBSCRIPTION_ID` | Importe veröffentlichen | nein, nur eine ID |

**6.1 Frontend und API**

```bash
wert staticwebapp secrets list -n $SWA -g $G --query properties.apiKey | tr -d '\n' \
  | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN -R $REPO
```

**6.2 Importe**

GitHub meldet sich ohne gespeichertes Passwort an (OpenID Connect). Die Identität darf nur diese Function App
veröffentlichen, und nur aus dem Branch `main`:

```bash
az identity create -n $IDENT -g $G -l $REGION -o none
PREFIX=$(gh api repos/$REPO/actions/oidc/customization/sub --jq '.sub_claim_prefix // empty' | tr -d '\r')
az identity federated-credential create --name github-main --identity-name $IDENT -g $G \
  --issuer https://token.actions.githubusercontent.com --audiences api://AzureADTokenExchange \
  --subject "${PREFIX:-repo:$REPO}:ref:refs/heads/main" -o none
az role assignment create --role "Website Contributor" --assignee-principal-type ServicePrincipal \
  --assignee-object-id "$(wert identity show -n $IDENT -g $G --query principalId)" \
  --scope "$(wert functionapp show -n $FUNC -g $G --query id)" -o none

wert identity show -n $IDENT -g $G --query clientId | tr -d '\n' | gh secret set AZURE_IMPORT_CLIENT_ID -R $REPO
wert account show --query tenantId | tr -d '\n' | gh secret set AZURE_TENANT_ID -R $REPO
wert account show --query id | tr -d '\n' | gh secret set AZURE_SUBSCRIPTION_ID -R $REPO
```

**6.3 Eigenen Namen eintragen**

Heißt die Function App nicht `func-ms-import`, in `.github/workflows/import-deploy.yml` den Wert bei `app-name` ändern. Der
Merge dieser Änderung veröffentlicht die Importe zum ersten Mal.

**6.4 Schutz für `main`**

Die Regeln für Pull Requests einrichten, siehe [repo-einstellungen.md](repo-einstellungen.md).

## 7. Änderungen veröffentlichen

**Frontend, API und Importe** werden nur über einen Pull Request veröffentlicht. Den Ablauf beschreibt
[CONTRIBUTING.md](../CONTRIBUTING.md).

1. Pull Request öffnen. Die Tests laufen automatisch. Bei Änderungen an Frontend oder API entsteht eine Vorschau, der Link
   steht als Kommentar im Pull Request. Die Vorschau hat keine Datenbankverbindung.
2. Freigabe durch eine andere Person, dann Merge in `main`.
3. Unter „Actions“ warten, bis der Workflow grün ist: „Frontend deployen“ läuft bei jedem Merge, „Importe deployen“ nur bei
   Änderungen unter `import/`.
4. Prüfen, siehe [Abschnitt 8](#8-nach-dem-deployment-prüfen).

**Datenbank:** Der Merge ändert in Azure nichts. Der Technical Lead führt das neue Skript danach im Abfrage-Editor aus. Braucht
neuer Code eine neue Tabelle oder Spalte, das Skript **vor** dem Merge des Codes ausführen.

### Zurück zur vorherigen Version

**Schnell, Frontend, API oder Importe:** den letzten funktionierenden Lauf des Workflows wiederholen. GitHub veröffentlicht
damit genau den Stand von damals.

```bash
gh run list -R $REPO --workflow swa-deploy.yml --branch main      # Importe: import-deploy.yml
gh run rerun <ID des letzten guten Laufs> -R $REPO
```

Das geht bis 30 Tage nach dem Lauf und hält nur bis zum nächsten Merge. Deshalb danach den Fehler auch in `main` rückgängig
machen:

```bash
git checkout main && git pull
git checkout -b MS-<Nr>-zurueck
git revert --no-commit -m 1 <Merge-Commit>     # bei einem Squash-Merge ohne "-m 1"
git commit -m "MS-<Nr> Änderung aus PR <Nr> zurückgenommen"
git push -u origin MS-<Nr>-zurueck
```

Der Knopf „Revert“ auf GitHub passt hier nicht: Er legt einen Branch ohne Ticketnummer an, und die Prüfung schlägt fehl.

**Datenbank:** Es gibt keinen automatischen Weg zurück. Eine falsche Änderung korrigiert ein neues Skript mit der nächsten
Nummer. Sind Daten verloren, lässt sich im Portal ein Stand der letzten 7 Tage **in eine neue Datenbank** wiederherstellen
(SQL-Datenbank → Wiederherstellen). Diese kann Geld kosten, deshalb vorher den Preis prüfen.

## 8. Nach dem Deployment prüfen

| Nr. | Prüfung | Erwartet |
|---|---|---|
| 1 | Adresse in einem privaten Fenster öffnen | Seite zur Anmeldung |
| 2 | Ohne Anmeldung `/api/health` öffnen | Umleitung zur Anmeldung |
| 3 | Mit Microsoft anmelden | Dashboard, der eigene Name steht oben |
| 4 | Danach im selben Browser `/api/health?pruefen=datenbank` öffnen | `"status": "ok"`, die Datenbank ist erreichbar |
| 5 | Danach `/api/me` öffnen | das eigene Profil |
| 6 | Verbindung der Importe prüfen, siehe unten | Datenbank `ok`, beide Schlüssel `vorhanden` |

Prüfung 6 braucht den Hauptschlüssel der Function App. Er wird dabei nicht angezeigt:

```bash
KEY=$(wert functionapp keys list -n $FUNC -g $G --query masterKey)
curl -s -H "x-functions-key: $KEY" https://$FUNC.azurewebsites.net/api/verbindung_pruefen; unset KEY
```

Der erste Zugriff auf die Datenbank kann etwa eine Minute dauern, weil sie nach 15 Minuten ohne Verbindung pausiert.

## 9. Häufige Fehler

| Meldung oder Problem | Ursache | Lösung |
|---|---|---|
| „maximum number of staging environments“ | Im Free-Tarif gibt es höchstens 3 Vorschauen | Einen nicht mehr benötigten Pull Request schließen, dann den Lauf wiederholen. Der Merge bleibt trotzdem möglich. |
| `503 DATENBANK_NICHT_ERREICHBAR` | Die Datenbank wacht gerade auf | Nach einer Minute neu laden. Bleibt der Fehler, prüfen, ob das Freikontingent aufgebraucht ist. |
| `503 DATENBANK_NICHT_KONFIGURIERT` | Einstellungen der API fehlen, in Vorschauen immer | [Abschnitt 5.2](#52-api-datenbank) wiederholen |
| `500 SERVERFEHLER` bei `/api/me` oder `?pruefen=datenbank` | Meist fehlt der Datenbankbenutzer der API oder seine Rolle, oder das Geheimnis ist abgelaufen | `CREATE USER` und `ALTER ROLE` aus [Abschnitt 5.2](#52-api-datenbank) prüfen, sonst das Geheimnis erneuern |
| `verbindung_pruefen` meldet einen Fehler bei der Datenbank | Datenbankbenutzer oder Rolle der Importe fehlt | [Abschnitt 5.1](#51-importe-datenbank-und-key-vault) prüfen |
| Function App neu angelegt, kein Datenbankzugriff | Der Datenbankbenutzer gehört noch zur alten Identität | `DROP USER [<name-function-app>]`, dann [Abschnitt 5.1](#51-importe-datenbank-und-key-vault) wiederholen |
| `verbindung_pruefen` meldet „fehlt noch“ | Schlüssel fehlt im Key Vault, oder die Function App kennt ihn noch nicht | Namen im Key Vault prüfen, Function App neu starten |
| `verbindung_pruefen` antwortet mit 401 | Falscher Schlüssel | Den Hauptschlüssel `_master` verwenden, nicht den Funktionsschlüssel |
| „AADSTS700213: No matching federated identity record found“ | Repository oder Branch passt nicht zur Identität | `--subject` aus Abschnitt 6.2 mit dem Wert in der Fehlermeldung vergleichen |
| „AuthorizationFailed“ direkt nach einer Rollenvergabe | Neue Rollen gelten erst nach einigen Minuten | Kurz warten und wiederholen |
| „Provisioning is restricted“ | Die Region nimmt für dieses Abo keine neuen Datenbanken an | Andere Region wählen |
| „MissingSubscriptionRegistration“ | Dienst im Abo nicht freigeschaltet | `az provider register` aus Abschnitt 2 |
| Name des Key Vaults ist vergeben, obwohl er gelöscht ist | Gelöschte Vaults bleiben 90 Tage gesperrt | Mit `az keyvault recover` wiederherstellen oder anderen Namen wählen |
| Pfad beginnt mit `C:/Program Files/Git/subscriptions` | Git Bash wandelt Azure-Pfade um | Block aus Abschnitt 2 ausführen |

Technische Details zu Fehlern der Importe stehen im Portal unter Application Insights → Fehler.

## 10. Kosten und Abbau

Mit den Tarifen aus Abschnitt 3 bleibt der Betrieb in den Freikontingenten oder kostet wenig. Ist das Kontingent der
Datenbank aufgebraucht, pausiert sie bis zum Monatsende.

Nach Projektende entfernt dieser Befehl **alle Ressourcen und alle Daten endgültig**:

```bash
az group delete -n $G
```

Die App-Registrierung liegt außerhalb der Ressourcengruppe und wird getrennt gelöscht:

```bash
az ad app delete --id "$(wert ad app list --display-name $API_APP --query '[0].appId')"
```

## KI-Protokoll

Claude (Claude Code) hat diese Anleitung am 28.12.2026 im Auftrag von Ewa Posnjak nach den Abnahmekriterien aus Jira
geschrieben. Grundlage waren die Workflows, die vorhandene Dokumentation und die Einstellungen unserer Azure-Umgebung.
