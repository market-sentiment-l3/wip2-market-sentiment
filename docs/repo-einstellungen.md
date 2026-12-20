# Repository-Einstellungen

Diese Einstellungen setzen die Regeln aus [CONTRIBUTING.md](../CONTRIBUTING.md) technisch durch.
Das Repository gehört der GitHub-Organisation [market-sentiment-l3](https://github.com/market-sentiment-l3).
Ändern können die Einstellungen nur die **Owner** der Organisation (Elisabeth und Ewa).

**Stand 19.12.2026:** Die Abschnitte 2 bis 4 sind eingerichtet. In Abschnitt 1 sind noch Einladungen offen.

## 1. Teammitglieder

Einladen: Organisation → People → „Invite member“, Rolle **Member**.
Mitglieder haben automatisch Schreibzugriff auf das Repository (Base permission „Write“).
Die Einladung muss jede Person selbst annehmen, per E-Mail oder unter <https://github.com/market-sentiment-l3>.

| Person | Rolle im Team | GitHub-Name | Rolle in der Organisation |
|---|---|---|---|
| Elisabeth Bezverkha | Projektleitung | ebzvk22 | Owner |
| Ewa Posnjak | Technical Lead | ewaposnjak | Owner |
| Souhaib Boujemoui | Requirements & QA Lead | Souhaib317 | Member |
| L. Cordes | Frontend Lead | luisacordes2002-droid | Member |
| F. Ipkin | Frontend/UX | fatmaipk | Member |
| S. Habtemichael | Sentiment Analyst | Sesinaa | Member |
| N. Keleta | Backend | natnael17 | Member |
| M. Ahmadi | Data Engineer | *per E-Mail eingeladen* | Member |

GitHub-Secrets für das Azure-Deployment legt der Technical Lead an, z. B. mit `gh secret set`.

## 2. Allgemeine Einstellungen

Settings → General → Abschnitt „Pull Requests“:

- [x] Allow merge commits
- [x] Always suggest updating pull request branches
- [x] Automatically delete head branches

## 3. Schutz für `main` (Ruleset)

Das Ruleset `main-schutz` ist aktiv und gilt für alle, auch für die Owner.
Die Regeln liegen versioniert in [`docs/rulesets/main-schutz.json`](rulesets/main-schutz.json):

| Regel | Wirkung |
|---|---|
| Pull Request erforderlich | Kein direkter Push auf `main` |
| 1 Approve | Mindestens ein Review einer anderen Person vor dem Merge |
| Veraltete Reviews verwerfen | Neue Commits nach dem Approve brauchen ein neues Approve |
| Kommentare auflösen | Offene Review-Kommentare blockieren den Merge |
| Statusprüfung „Ticketnummer pruefen“ | Branch, Titel und Commits müssen mit `MS-<Nr>` beginnen |
| Kein Force-Push, kein Löschen | Die Historie von `main` bleibt erhalten |

**Ansehen oder ändern:** Settings → Rules → Rulesets → `main-schutz`.
Bei einer Änderung auch die JSON-Datei per Pull Request anpassen, damit beide gleich bleiben.

**Neu anlegen** (nur falls das Ruleset gelöscht wurde), im Repository-Ordner mit angemeldeter GitHub CLI:

```bash
gh api -X POST repos/market-sentiment-l3/wip2-market-sentiment/rulesets --input docs/rulesets/main-schutz.json
```

## 4. Schlüssel-Schutz

„Secret scanning“ und „Push protection“ sind aktiv. GitHub lehnt damit einen Push ab, der erkennbar einen
Schlüssel enthält (LN-05).

## 5. Prüfen

- Ein direkter Push auf `main` wird abgelehnt.
- In einem Pull Request ist „Merge“ erst nach einem Approve und grüner Prüfung möglich.
- Organisation → People zeigt alle 8 Teammitglieder.

## Lokalen Ordner auf die neue Adresse umstellen

Alte Links leiten weiter. Wer das Repository vor dem Umzug geklont hat, stellt die Adresse trotzdem einmal um:

```bash
git remote set-url origin https://github.com/market-sentiment-l3/wip2-market-sentiment.git
```
