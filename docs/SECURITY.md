# Sicherheitsprüfung Padel Counter 1.1.0

**Datum:** 2026-10-13  
**Umfang:** Quelltext, Build, GitHub-Actions-Workflow, Abhängigkeiten (`npm audit`), statische Ausgabe in `dist/`. Gegenüber 1.0.0 neu: optionales Aufschlag-Feld und lokales Ereignisprotokoll (Schema 2, höchstens 500 Ereignisse).  
**Art der App:** statische PWA, nur Client, kein Backend, kein Login, keine Cookies, keine Tracker, keine externen Schriftarten oder Skripte.

## Angriffsfläche

| Fläche | Was sie kann | Was sie nicht kann |
| --- | --- | --- |
| Statische Dateien auf GitHub Pages | HTML, CSS, JS, Manifest, Icons, Service Worker unter `/PadelCounter/` | Keine serverseitige Ausführung, keine geheimen Header, die wir selbst setzen könnten |
| `localStorage` (`padel-counter.v1`, `padel-counter.matches`) | Spielstand, Teamnamen, bis zu 500 Ereignisse und höchstens 100 abgeschlossene Matches nur in diesem Browser | Kein Zugriff von anderen Origins; Inhalt ist kein Geheimnis |
| Service Worker | Precache derselben Origin, Navigation-Fallback auf `index.html` | Kein `importScripts` von einem CDN, kein Runtime-Caching fremder Hosts |
| Screen Wake Lock | Bildschirm wach halten, wenn der Browser es erlaubt | Kein Mikrofon, keine Kamera, kein Standort |
| Teamnamen | Freitext, höchstens 20 Zeichen, nur als React-Text | Kein HTML, keine URLs, die die App lädt |

Es gibt keine Formulare mit Server-Ziel, keine Abfrage von `location.search` oder `location.hash`, keine `eval`-Pfade und keine Telemetrie.

## Befunde

| ID | Bereich | Schwere | Status | Befund |
| --- | --- | --- | --- | --- |
| F-01 | XSS über Teamnamen | Info | Behoben | Namen werden als React-Kinder gerendert. `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML` und `insertAdjacentHTML` sind per ESLint verboten und per Test im Quelltext ausgeschlossen. |
| F-02 | Gespeicherter Spielstand | Info | Behoben | Laden prüft Schema-Version 2 (Basisstand plus Ereignisliste) und übernimmt Version 1 als Stand ohne Aufschlag und ohne Verlauf. UUID, Zeitstempel, Satzstände, Aufschlag (`null` oder Team a/b mit Spieler 1/2) und Namen werden geprüft. Ein ungültiges Ereignis verwirft das ganze Dokument. Unmögliche Scores (z. B. 7:4), zu lange Namen, Steuerzeichen, mehr als 500 Ereignisse und Payloads über 96000 Zeichen werden verworfen. Felder werden in ein neues Objekt kopiert. |
| F-03 | Prototype Pollution | Info | Behoben | `JSON.parse` wird nicht in Prototypen gemischt. Ein Test prüft, dass `__proto__` im Payload `Object.prototype` nicht verändert. Werfer in Gettern liefern `null`. |
| F-04 | Bidi- und Steuerzeichen | Info | Behoben | Beim Speichern und beim Laden gilt `/[\p{Cc}\p{Cf}\u2028\u2029]/gu` (Steuerzeichen inklusive C1, Formatzeichen, Zeilen- und Absatztrenner). Nach dem Kürzen auf 20 Codepoints wird erneut getrimmt und ein einzelnes Surrogate entfernt. Gespeicherte Namen mit diesen Zeichen werden abgelehnt, nicht repariert. |
| F-05 | Content-Security-Policy | Info | Umgesetzt | Meta-CSP: `default-src 'self'` und konkrete Direktiven ohne `unsafe-inline` und ohne `unsafe-eval`. Keine externen Hosts. |
| F-06 | Clickjacking | Niedrig | Akzeptiert | `frame-ancestors` wirkt nicht in einem CSP-Meta-Tag (Browser warnen und ignorieren es). Die Direktive steht deshalb nicht im Meta-Tag. GitHub Pages setzt hier keine Security-Header. Die App hat kein Konto und keine Geheimnisse. |
| F-07 | Fehlende Response-Header | Niedrig | Akzeptiert | `X-Content-Type-Options`, `Referrer-Policy` als Header und eine Header-CSP kann Pages im Workflow-Modus hier nicht setzen. `Referrer-Policy` steht zusätzlich als Meta-Tag (`no-referrer`). Es gibt keine fremden Requests, die einen Referrer tragen würden. |
| F-08 | Geheimnisse | Info | Keine | Keine Tokens, API-Keys oder privaten URLs im Repository. Der Service Worker enthält keine Zugangsdaten. |
| F-09 | GitHub Actions | Info | Umgesetzt | Workflow-Permission ist `contents: read`. `pages: write` und `id-token: write` gelten nur für den Deploy-Job, und nur bei Push auf `main`. Actions sind per Commit-SHA gepinnt. |
| F-10 | Abhängigkeiten | Info | Sauber | `npm audit --audit-level=moderate` am 2026-10-13: 0 Info, 0 Low, 0 Moderate, 0 High, 0 Critical. Direktabhängigkeiten sind exakt gepinnt, der Lockfile wird mit `npm ci` installiert. |
| F-11 | `glob@11.1.0` | Niedrig | Akzeptiert | Transitive Dev-Abhängigkeit von `workbox-build@7.4.1`, vom Maintainer als veraltet markiert. `npm audit` meldet dafür keine Schwachstelle. Das Paket läuft nur beim Build und landet nicht im Browser-Bundle. Ein Override auf glob 13 würde den Build von Workbox riskieren, ohne die ausgelieferte App zu ändern. |
| F-12 | Fehlermeldungen | Info | Umgesetzt | Speicherfehler und Wake-Lock-Fehler werden geschluckt oder als allgemeiner Satz angezeigt. Die Fehlergrenze zeigt keinen Stack und keine Exception-Message. Ungültiger Speicherinhalt wird nicht in die Konsole geschrieben. |
| F-13 | Service Worker | Info | Umgesetzt | Workbox-Runtime ist inline (`inlineWorkboxRuntime: true`). Der Willkommenskommentar mit `goo.gl`-Links wird entfernt. `verify-build` verbietet bekannte CDNs in `dist/`. |
| F-14 | Supply Chain der App | Info | Gering | Produktionsabhängigkeiten sind `react`, `react-dom` und `lottie-web` 5.13.0. Eingebunden wird nur `build/player/lottie_light.js` (SVG, ohne Expression-Laufzeit). Ein Test prüft, dass diese Datei kein `eval(`, kein `new Function` und kein `WebAssembly` enthält. Der Player und die Pokal-JSON liegen im Bundle und im Service-Worker-Precache, nicht auf einem CDN. Rstest is the test runner and is not the app bundler. |
| F-15 | Texte mit URLs im Bundle | Info | Akzeptiert | Der React-Produktionsbuild enthält `https://react.dev/errors/…` nur als Text in Minified-Error-Meldungen. Die App ruft die Adresse nicht auf; `connect-src 'self'` würde einen Abruf blockieren. `xmlns="http://www.w3.org/2000/svg"` ist ein XML-Namensraum, kein Request. Der Workbox-Hinweis `bit.ly` wird beim Build aus `sw.js` entfernt. |
| F-16 | Aufschlag | Info | Behoben | `serve` ist `null` oder `{ team: a\|b, player: 1\|2 }`. Freitext gibt es dort nicht. Ein halbes Paar (Team ohne Spieler) wird weder angewendet noch geladen. Die Ziffer am Ball setzt React als Text. Die Folge hängt vom Team ab, das zuerst aufschlägt. |
| F-17 | Ereignisprotokoll und Rückgängig | Info | Behoben | Es werden nur bekannte Ereignistypen mit geprüften Feldern gespeichert. «Rückgängig» entfernt das letzte gespeicherte Ereignis und spielt die Liste neu ab; es gibt keinen Index und keinen Typ aus der Oberfläche, der Code ausführt. Die Verlaufsliste rendert feste Sätze und den bereits geprüften Teamnamen als Text. Die Liste ist auf 500 Ereignisse und 96000 Zeichen begrenzt. |
| F-18 | Match-Archiv | Info | Behoben | Abgeschlossene Matches liegen unter `padel-counter.matches` (Schema 1, höchstens 100, älteste zuerst weg, Rohtext höchstens 1,5 MB). Ein ungültiger Eintrag verwirft das ganze Archiv, nicht den laufenden Stand. Namen und Ereignisse durchlaufen dieselbe Prüfung wie der Spielstand und werden als Text gezeigt. Die History-Ansicht schreibt keinen Hash und liest `location.search` nicht; Zurück nutzt `history.back`. |
| P1-01 | Namensfilter | Info | Behoben | `sanitizeTeamName` und `isValidStoredName` nutzen dieselbe Klasse `/[\p{Cc}\p{Cf}\u2028\u2029]/gu`. Tests prüfen C0, C1, Formatzeichen und U+2028/U+2029, und dass `lastIndex` die zweite Prüfung nicht überspringt. |
| P1-02 | Kürzung | Info | Behoben | Nach dem Schnitt auf 20 Codepoints wird getrimmt und ein halbes Surrogate entfernt, danach noch einmal getrimmt. Ein fast-check-Lauf (200 Zeichenketten, auch einzelne Surrogates) erwartet, dass das Ergebnis die Ladeprüfung besteht. |
| P1-04 | Längenmaß | Info | Behoben | Die Grenze ist 20 Codepoints. Das Eingabefeld erlaubt 40 UTF-16-Einheiten, damit 20 Emoji hineinpassen, und schneidet danach nach Codepoints. Roh-Namen im Ereignisprotokoll sind auf 80 Codepoints begrenzt. |
| P1-05 | Basis-Pfad | Info | Behoben | `index.html` setzt die Links über `assetPrefix`, der aus `PAGE_BASE` kommt. Das ausgelieferte Manifest bekommt `id`, `start_url`, `scope` und Icon-Pfade aus `PAGE_BASE`. Die Service-Worker-Ausnahme maskiert denselben Pfad. `verify-build` liest `PAGE_BASE` aus `src/base.ts`. |
| P1-06 | Dependabot | Info | Umgesetzt | `.github/dependabot.yml` prüft npm und GitHub Actions wöchentlich. Updates laufen durch dieselbe CI; der Pages-Deploy bleibt auf `main` beschränkt. |
| P2-03 | Icon 1024 | Info | Behoben | `icon-1024.png` bleibt im Manifest und in `dist/`, wird aber vom Service Worker nicht precacht (`globIgnores`). `verify-build` verlangt die Datei und verbietet sie in `sw.js`. |
| P2-04 | iOS-Statusleiste | Info | Behoben | `apple-mobile-web-app-status-bar-style` ist `black-translucent`. Zusammen mit `viewport-fit=cover` und `env(safe-area-inset-*)` liegt die Leiste über dem dunklen Seitenhintergrund, der Kopf bleibt darunter frei. |
| P2-05 | Guillemets | Info | Behoben | Die englische Oberfläche enthält keine deutschen Anführungszeichen `«` `»`. Aufschlagtexte sind `Serve open` und `Serve A1`. |
| P4-02 | Regeltext | Info | Behoben | Der Fusszeilentext beschreibt diesen Zähler («This counter ends a set…», «Tap a set to select it») und behauptet kein offizielles Reglement. |
| P4-03 | Service-Worker-Update | Info | Behoben | `controllerchange` zeigt «Update ready», wenn die Seite schon einen Controller hatte. Die erste Installation löst keinen Hinweis und kein Neuladen aus. Neuladen passiert einmal, nur nach Antippen. |
| P4-04 | Tiebreak und Korrektur | Info | Behoben | Ein Tiebreak ist ein Game in der Aufschlagfolge; Punkte werden nicht rotiert. Nach diesem Game und nach `set/select` wird ein gesetzter Aufschlag geleert und «Choose the server» erscheint. `game/decrement` geht einen Schritt in derselben Folge zurück. Ein Spiel ohne gesetzten Aufschlag fragt nicht. |
| P5-01 | Regeltext Aufschlag | Info | Behoben | Der Satz zum Aufschlag lautet «Serve is optional and rotates between teams and partners.» |
| P5-02 | Tiebreak-Spieler | Info | Behoben | Nach dem Tiebreak-Game ist das Team gegenüber dem Starter vorausgewählt (`serveAsk`). Die Oberfläche fragt «Choose the player». Ein Aufschlag für das andere Team wird ignoriert. Ohne gesetzten Aufschlag bleibt die Frage aus. |
| P5-03 | Satz antippen | Info | Behoben | `set/select` ändert den Aufschlag nicht. |
| P6-01 | Tiebreak-Vorauswahl | Info | Behoben | Solange nach dem Tiebreak nur das Team vorausgewählt ist, wechselt `serveAsk` beim nächsten gewonnenen Game auf das andere Team. Welches Team das Game gewinnt, ändert den Schritt nicht. Der Spieler bleibt offen. | |

Keine Befunde mit Schwere Hoch oder Kritisch.

## Eingabevalidierung

- **Teamname:** Unicode NFC, Trim, keine Zeichen aus `/[\p{Cc}\p{Cf}\u2028\u2029]/gu`, höchstens 20 Codepoints. Nach dem Kürzen wird erneut getrimmt und ein einzelnes Surrogate entfernt. Leer wird zu „Team A“ oder „Team B“. Das Eingabefeld begrenzt auf 40 UTF-16-Einheiten und schneidet auf 20 Codepoints. Zeichen wie `<` bleiben erlaubt, weil React sie als Text escaped; ein Test speichert `<b>Hi</b>` und erwartet genau diese Zeichenkette.
- **Satzstand:** nur ganze Zahlen, plausibel für Padel (0–6 beliebig, 7 nur neben 5 oder 6). 7:0, 7:4, 8:6 und Brüche werden weder erzeugt noch aus dem Speicher geladen.
- **Ereignisse:** der Reducer ignoriert ungültige Zeitstempel, Teams, Satzindizes, Aufschlag-Paare und Match-IDs. Er wirft dabei nicht. Beim Laden gilt dasselbe: ein unbekanntes oder unvollständiges Ereignis verwirft den gespeicherten Stand.
- **Aufschlag:** nur die Paare A1, A2, B1, B2 oder ausdrücklich offen (`null`). Die Rotation leitet den nächsten Aufschlag daraus ab und nimmt keinen Text entgegen.
- **Spielende:** `ended` ist ein Boolean. Fehlt das Feld in einem älteren Stand, gilt das Spiel als laufend. `match/end` und `match/resume` haben keinen Freitext. Solange `ended` wahr ist, ignoriert der Reducer Zähl-, Aufschlag- und Namensereignisse.
- **Match-ID:** UUID. `crypto.randomUUID`, sonst 16 Bytes aus `crypto.getRandomValues`.
- **Protokoll:** höchstens 500 Ereignisse. Ältere Ereignisse werden in den Basisstand gerechnet, nicht verworfen ohne Faltung. «Rückgängig» kann nur Ereignisse entfernen, die noch in der Liste stehen.

## XSS und Injection

Die Oberfläche besteht aus React-Elementen und Textknoten. SVG-Icons sind JSX, kein HTML-String. Es gibt kein `dangerouslySetInnerHTML`. CSS liegt in `src/app.css` und wird als Datei ausgeliefert, nicht als Inline-Style. Die CSP blockt Inline-Skripte und fremde Origins. Ein Test liest `src/` und `public/` (ohne die Testdateien selbst) und verbietet die typischen Senken und CDN-Hosts.

## Geheimnisse

Im Repository liegen Quelltext, Lockfile, Icons und Workflow. Keine `.env`, keine Schlüssel. `localStorage` enthält nur den Spielstand.

## Berechtigungen

**Browser:** Wake Lock (`navigator.wakeLock.request('screen')`) mit Fallback auf `null`. Service Worker nur für `/PadelCounter/`. Keine anderen Permissions.

**GitHub Actions:** siehe F-09. Der Deploy-Job baut das Artefakt aus `dist/` und lädt es mit den offiziellen Pages-Actions hoch. Pull Requests führen Lint, Typprüfung, Tests, Build, Build-Prüfung und `npm audit` aus, ohne Pages-Schreibrecht.

## Abhängigkeiten

Direkt, exakt, Stand 2026-10-13:

| Paket | Version | Rolle |
| --- | --- | --- |
| react | 19.3.0 | UI |
| react-dom | 19.3.0 | UI |
| lottie-web | 5.13.0 | Pokal-Animation, nur der Light-Build, MIT, Copyright (c) 2015 Bodymovin |
| typescript | 6.0.3 | Typprüfung (6.0.x liegt im Peer-Bereich von typescript-eslint; TypeScript 7 noch nicht) |
| @rsbuild/core | 2.2.13 | Bundler |
| @rsbuild/plugin-react | 2.1.1 | React-Plugin |
| @rstest/core | 0.12.6 | Tests (dev only) |
| workbox-build | 7.4.1 | Service Worker, nur Build |
| eslint | 10.12.0 | Lint |
| typescript-eslint | 8.71.2 | Lint |
| eslint-plugin-react-hooks | 7.1.1 | Hooks |
| fast-check | 4.10.2 | Property-Tests für Teamnamen, nur Testlauf, nicht im Browser-Bundle |

`npm audit` (vollständig, inklusive Dev-Dependencies): **0 Schwachstellen**. Wiederholen mit:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm audit --audit-level=moderate
pnpm run build
pnpm run verify-build
```

## Fehlermeldungen

- Speicher voll oder blockiert: „Speichern auf diesem Gerät ist fehlgeschlagen.“
- Render-Fehler: „Padel Counter could not show the score.“ Der Knopf löscht `padel-counter.v1` und `padel-counter.matches` und lädt neu. Der Hinweis sagt, dass der lokale Spielstand und die gespeicherten Matches dabei gelöscht werden.
- Wake Lock und Service-Worker-Registrierung: stiller Fallback, die Anzeige bleibt bedienbar.


## Nachtrag 16.11.2026: Cloud-Agent-Setup

Nur Agent-Konfiguration (`.cursor/environment.json`, `.cursor/install-dev-tools.sh`, `.cursorignore`, Abschnitt in AGENTS.md, `.gitignore`-Ausnahme für die Setup-Dateien). Kein Anwendungscode, kein Versionsbump (1.2.13 bleibt), keine neuen Laufzeitpakete, keine Secrets. Der Projektinhaber hat diese Einrichtung ausdrücklich verlangt.

Das Install-Skript lädt ripgrep 14.1.1, ast-grep 0.51.2 und codebase-memory-mcp 0.12.1 von offiziellen GitHub-Releases, prüft SHA-256, setzt kein `curl|bash` und kein `sudo` ein, installiert nur nach `~/.local/bin` und ruft nicht `codebase-memory-mcp install` oder `update` auf. `npm ci` läuft mit `--ignore-scripts`. `.codebase-memory/` steht in `.gitignore` und `.cursorignore`.

Keine kritischen, hohen oder mittleren Befunde in diesen Dateien. Lieferkettenrisiko der Dritt-Binaries bleibt trotz Hash-Prüfung (niedrig). `npm audit --audit-level=moderate` ist auf `main` vorbestehend rot; nicht in diesem PR behoben (geplant ab 27.11.2026).

## Nachtrag 20.11.2026: MCP-Allowlist

Geprüft auf Basis main 23de4a9. Nur Konfiguration: `.cursor/environment.json` (neu `mcpServerAllowlist`), Abschnitt in AGENTS.md, STATUS.md. Kein Anwendungscode, keine neuen Abhängigkeiten, keine Secrets, keine Personendaten, keine lokalen Rechnerpfade. Schema-Prüfung der JSON-Datei gegen https://cursor.com/schemas/environment.schema.json bestanden (Negativprobe mit unbekanntem Feld wird abgelehnt).

Wirkung: Agents dieser Umgebung laden nur den gehosteten Graphify-MCP; alle anderen User- und Team-MCP-Server sind gesperrt (weniger Tool-Beschreibungen pro Anfrage, kleinere Angriffsfläche durch fremde MCP-Tools). Keine kritischen, hohen oder mittleren Befunde. (M1, Info) Die Datei wirkt nur, wenn die Umgebung auf cursor.com sie verwendet; sonst gilt die Dashboard-Einstellung. (M2, Info) Passt das URL-Muster nicht, ist Graphify gesperrt und der Agent nutzt `codebase-memory-mcp` (steht in AGENTS.md). Nicht in der Cloud getestet.

## Restrisiko

Jemand mit Zugriff auf das GitHub-Repository oder auf den Rechner des Spielers kann die App beziehungsweise den lokalen Speicher ändern. Das ist die Grenze einer statischen, lokalen PWA. Ein kompromittierter Deploy würde vom Service Worker gecacht, bis der nächste Deploy `skipWaiting` auslöst; deshalb deployed nur `main` nach grüner Prüfung.

Die Prüfung ersetzt kein unabhängiges Pentest-Gutachten. Sie ist die Review des Stands 1.1.0 vom 2026-10-13 gegen den Quelltext und `npm audit` dieses Commits. Gegenüber 1.0.0 ist `lottie-web` 5.13.0 dazugekommen; eingebunden wird der Light-Build ohne `eval`. Die Pokal-Datei steht unter der Lottie Simple License, Text und Quelle in `NOTICE`.

## Nachtrag 22.11.2026: Audit-Fix und Umstellung auf pnpm

Geprüft am Branch `chore/pnpm-audit-fix`, Basis `main` b985b4f. Quelle: `pnpm audit` gegen `pnpm-lock.yaml` (Registry-Daten vom 22.11.2026). Kein Anwendungscode geändert, kein Versionsbump (1.2.13 bleibt), kein neues Laufzeitpaket (lottie-web, react, react-dom unverändert).

Vorher (`npm audit`): 11 Funde, alle moderat. Nachher (`pnpm audit`): 0 Funde.

| Paket | alt | neu | Art | Advisory |
|---|---|---|---|---|
| eslint (nur Dev) | 10.13.0 | 10.15.0 | Minor | GHSA-g3hv-75wg-m249 (minimatch, moderat) |
| typescript-eslint (nur Dev) | 8.71.2 | 8.73.0 | Minor | moderat |
| glob (Override, über workbox-build, nur Build) | 11.1.0 | 14.0.2 | Override | GHSA-3g3m-2fjr-6pw4 (moderat). Entfernt zugleich F-11 (glob@11.1.0 als veraltet markiert) |

Umstellung: `package-lock.json` entfällt, `pnpm-lock.yaml` aus `pnpm import` (Versionen bleiben). `packageManager` pinnt pnpm 10.34.9, `.npmrc` hält `ignore-scripts=true` (CA-3), die CI installiert mit `--frozen-lockfile --ignore-scripts`. `pnpm/action-setup` ist auf den Commit von v6.1.1 gepinnt (73e46992e05b19abd31f2f3c20e0e7370d762115). Keine Phantom-Abhängigkeiten: Lint, Typecheck, 147 Tests, Build und `verify-build` laufen mit dem strikten pnpm-`node_modules` ohne `shamefully-hoist`. Pages-Jobs (`upload`, `deploy`) unverändert ausser der Installation. Der Override gilt nur für das Build-Werkzeug workbox-build, nicht für den ausgelieferten Code.

Mindestalter neuer Paketversionen (Auftrag vom 22.11.2026): `pnpm-workspace.yaml` setzt `minimumReleaseAge: 5760` (4 Tage, Schutz vor kompromittierten Releases). Geprüft: pnpm 10.34.9 lehnt eine jüngere Version beim Auflösen ab (Test mit einem am selben Tag veröffentlichten Paket) und nimmt sie nur über `minimumReleaseAgeExclude`. Alle Pakete im `pnpm-lock.yaml` sind älter als 4 Tage (jüngstes: minimatch 11.0.9, 5,7 Tage), keine Ausnahme war nötig. Ausnahmen künftig nur für nicht anders behebbare Sicherheitslücken, mit Kommentar (CVE/GHSA, Datum) und Rückbau nach 4 Tagen. Dependabot: `cooldown` mindestens 4 Tage (Sicherheits-Updates sind davon nicht betroffen).

Keine kritischen, hohen oder mittleren offenen Befunde. Offen: pnpm 11 und 12 sind erschienen (Major), nicht übernommen. Dependabot-PRs #28, #34–#36 beziehen sich auf das npm-Lockfile und müssen nach dem Merge neu gebaut werden.

## Nachtrag 27.11.2026: Umstellung auf Node 26

Geprüft am Branch `chore/node-26`, Basis `main` 1903b20ab1df212601dc1be36784648510ee98b2. Quelle: `pnpm audit --audit-level=moderate` gegen `pnpm-lock.yaml` (Registry-Daten vom 27.11.2026), plus Prüfung der geänderten Workflow- und Versionspins. Kein Anwendungscode geändert, kein Versionsbump (1.2.13 bleibt), keine neuen Laufzeitpakete, keine Secrets.

LTS-Beleg: Node 26 («Lithium») ist Active LTS laut [nodejs/Release `schedule.json`](https://github.com/nodejs/Release) (LTS seit 2026-10-28, Maintenance ab 2027-10-20, EOL 2029-04-30). Neueste 26.x laut [nodejs.org/dist/index.json](https://nodejs.org/dist/index.json): 26.13.1 (LTS, Security-Release vom 2026-11-10).

Änderungen:
- CI (Jobs `verify` und `upload`): `node-version` 22 → 26. Actions bleiben unverändert per Commit-SHA gepinnt (`actions/checkout` 3d3c42e5 / v7.0.1, `actions/setup-node` 949feb24 / v7.1.0, `pnpm/action-setup` 73e46992 / v6.1.1, Pages-Actions unverändert). Job-Berechtigungen unverändert (`contents: read` global, `pages`/`id-token` nur im Deploy-Job auf `main`).
- `package.json` `engines.node`: `>=22` → `>=26`. `@types/node` 22.20.5 → 26.6.6 (nur Dev, Typen). Transitiv `undici-types` 6.21.0 → 8.9.0 (ebenfalls nur Typen). Neuere `@types/node` 26.6.7–26.6.11 sind jünger als 4 Tage und wurden wegen `minimumReleaseAge` nicht übernommen.
- Fallback in `.cursor/install-dev-tools.sh` und Hinweise in `AGENTS.md` auf Node 26 angeglichen.

Lokal mit Node 26.13.1: Lint, Typecheck, 147 Tests, Build, `verify-build` und Audit sind grün. `pnpm audit --audit-level=moderate`: 0 Schwachstellen (kritisch/hoch/mittel/niedrig). Die App bleibt eine statische PWA; Node läuft nur in CI und beim lokalen Build, nicht bei den Nutzern.

Keine kritischen, hohen oder mittleren offenen Befunde. Restrisiko (niedrig, Info): typische Tooling-Unterschiede zwischen Node 22 und 26 können in einer fremden Umgebung auftreten; die CI auf diesem Branch muss das bestätigen. Nach Ablauf der 4-Tage-Frist kann `@types/node` auf 26.6.11 nachgezogen werden.

## Addendum 2026-12-19: Migrate tests to Rstest and clear audit findings

Reviewed on branch `cursor/migrate-rstest-core-8781`, base `main` `228a13caefd37a6353742f708f3bd212bb7d29fb`. No application runtime code changed, no version bump (1.2.13 stays), no new production packages, no secrets.

### Migration
- Replaced `vitest` 5.1.1 with `@rstest/core` 0.12.6 (published 2026-11-03). `vitest.config.ts` became `rstest.config.ts`. Test imports now come from `@rstest/core`; `vi.*` became `rs.*`. The happy-dom file comment is `@rstest-environment happy-dom`.
- `happy-dom` stays at 21.0.4. `@rstest/core` 0.12.6 declares optional peer `happy-dom@^20.8.3`, so `pnpm.peerDependencyRules.allowedVersions` allows `@rstest/core>happy-dom` 21.0.4.
- `vite` and `vitest` are absent from `package.json` and `pnpm-lock.yaml` (0 matches). Removing Vitest also dropped the transitive `vite` 8.3.4 advisory GHSA-p4f5-76q4-ffq7 (critical) that was present on `main`.
- CI still runs `pnpm test`; the script now invokes `rstest`. Workflow permissions and pinned Action SHAs are unchanged.

### Audit
`pnpm audit` on `main` at review time reported 11 findings (2 critical, 3 high, 5 moderate, 1 low). After this branch, `pnpm audit --audit-level=moderate` reports 0 vulnerabilities.

Pre-existing findings whose patched versions were at least 4 days old were raised with pnpm overrides (no major jumps):

| Package | From | To | Advisory |
| --- | --- | --- | --- |
| glob (override, workbox-build, build only) | 14.0.2 | 14.0.9 | GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g |
| cross-spawn (eslint, lint only) | 7.0.6 | 7.1.2 | GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f |
| ws (happy-dom, test only) | 8.22.0 | 8.23.2 | GHSA-37g9-w4hg-h9qr |
| terser (workbox-build, build only) | 5.51.2 | 5.51.4 | GHSA-6jpm-p5cq-9q44 |
| semver 7 (typescript-eslint, lint only) | 7.8.5 | 7.8.6 | GHSA-rfgr-cjwv-66j6 |
| semver 6 (@babel/core, lint only) | 6.3.1 | 6.3.2 | GHSA-rfgr-cjwv-66j6 |
| minimatch 11 (eslint / glob, lint and build) | 11.0.9 | 11.0.13 | GHSA-3924-r96c-gp9w |

`minimumReleaseAge: 5760` stayed in place. No `minimumReleaseAgeExclude`. Every added lockfile package is older than 4 days (`npm view <pkg>@<ver> time --json`). Newer candidates left out because they were younger than 4 days: `ws` 8.23.3+, `minimatch` 11.0.14+, `glob` 15.0.6+.

### Security review of this change
- Input validation and injection: application runtime code is unchanged. Tests still render React text and still forbid HTML injection sinks.
- Secrets: none added. Lockfile and manifests contain package names and versions only.
- Permissions: GitHub Actions permissions unchanged. Rstest and happy-dom run only in CI and local test jobs, not in the shipped PWA.
- Dependencies: `@rstest/core` 0.12.6 is a direct devDependency. Direct production dependencies (`react`, `react-dom`, `lottie-web`) are unchanged.
- Error messages: unchanged.
- New attack surface: none in the shipped app. Residual risk (low): Rstest is a 0.x test runner; a future major may change config or mock APIs.

Local checks on Node 26.13.1: typecheck, lint, 147 tests, build, `verify-build`, and audit all passed. No critical, high, or moderate findings remain open.

## Security review 1 January 2027: dependency audit fixes

Reviewed against base `main` `7446c5388e5ce017c2b9864ed1f99dd8182ba949`. Source: `pnpm audit` on the base and updated lockfiles, plus package metadata from the npm registry.

| Package | Previous | Updated | Published (UTC-3) |
|---|---|---|---|
| `@isaacs/nonrecursive-glob-match` | 1.1.0 | 1.1.13 | 2026-12-25 14:58 |
| `brace-expansion` | 5.1.4 | 5.1.6 | 2026-12-17 06:29 |
| `glob` | 14.0.9 | 15.0.14 | 2026-12-25 18:52 |
| `minimatch` | 11.0.13 | 11.0.28 | 2026-12-26 22:10 |
| `path-scurry` | 3.0.0 | 4.1.6 | 2026-12-26 02:22 |
| `ws` | 8.23.2 | 8.23.4 | 2026-12-18 14:26 |

Removed from the lockfile: `@isaacs/nonrecursive-glob-match@1.1.0`, `brace-expansion@5.1.4`, `glob@14.0.9`, `lru-cache@11.5.3`, `minimatch@11.0.13`, `minipass@7.1.3`, `path-scurry@3.0.0`, `ws@8.23.2`.

All updated versions were checked with `pnpm view <package> time --json` and are at least 4 days old. `minimumReleaseAge` remains 5760; no `minimumReleaseAgeExclude` or audit exception was added. The configured registry is https://registry.npmjs.org/. Every updated lockfile integrity hash matches the npm registry metadata, and all tarballs come from that registry. Maintainers and source repositories match the previous releases; publishers are the same maintainers or their trusted GitHub Actions publishing.

Before the change: 0 critical, 2 high, 5 moderate, 1 low. After the change, `pnpm audit` and `pnpm audit --audit-level=moderate`: no known vulnerabilities.

| Package | Severity | Advisory | Fixed versions | Proposed / applied fix |
|---|---|---|---|---|
| `ws` | high | [GHSA-8862-65x6-997w](https://github.com/advisories/GHSA-8862-65x6-997w) | >=8.23.4 | Update to 8.23.4 (applied). |
| `ws` | high | [GHSA-25qv-j4h4-x525](https://github.com/advisories/GHSA-25qv-j4h4-x525) | >=8.23.4 | Update to 8.23.4 (applied). |
| `@isaacs/nonrecursive-glob-match` | moderate | [GHSA-69rp-mmxg-f33g](https://github.com/advisories/GHSA-69rp-mmxg-f33g) | >=1.1.11 | Update to 1.1.13 (applied). |
| `glob` | moderate | [GHSA-ph72-6qx5-m2gq](https://github.com/advisories/GHSA-ph72-6qx5-m2gq) | >=15.0.5 | Update to 15.0.14 (applied). |
| `minimatch` | moderate | [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) | >=11.0.25 | Update to 11.0.28 (applied). |
| `minimatch` | moderate | [GHSA-69rp-mmxg-f33g](https://github.com/advisories/GHSA-69rp-mmxg-f33g) | >=11.0.23 | Update to 11.0.28 (applied). |
| `minimatch` | moderate | [GHSA-x3pc-7mcg-p4r2](https://github.com/advisories/GHSA-x3pc-7mcg-p4r2) | >=11.0.14 | Update to 11.0.28 (applied). |
| `glob` | low | [GHSA-w4g8-mp59-hhc3](https://github.com/advisories/GHSA-w4g8-mp59-hhc3) | >=15.0.14 | Update to 15.0.14 (applied). |

| Area | Result | Severity |
|---|---|---|
| Input validation and injection | No application code, input handling, or parsing changes. | No finding. |
| Secrets | No keys, tokens, or credential files added. The changed files were scanned with gitleaks and contained no secrets. | No finding. |
| Permissions and attack surface | No new permissions, endpoints, CDN resources, workflow changes, or headers. CSP unchanged. | No finding. |
| Error messages | No error-handling or logging changes. | No finding. |
| Residual dependency risk | No remaining findings reported by `pnpm audit`. | No finding. |
