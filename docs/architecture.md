# Architectuur — Regenbooggroep Keukenplanner

## Uitgangspunt en migratiestatus

De planner wordt gebruikt door meerdere medewerkers en apparaten. De huidige live versie is nog een client-side React + TypeScript + Vite-app op GitHub Pages. Planningsperioden en daggegevens staan momenteel in `localStorage` onder `regenbooggroep-keukenplanner-v1`.

**Belangrijk:** browseropslag synchroniseert niet tussen apparaten. Totdat de Cloudflare-migratie is afgerond, is de GitHub Pages-versie dus nog geen gedeelde live database. Via Tools → Back-upbeheer kun je op elk moment een JSON-export van de actuele browserplanning maken. Je hoeft daarvoor niet al eerder een back-upbestand te hebben aangemaakt.

De gedeelde opslag is vastgelegd in [issue #28](https://github.com/japiohopman/regenboog-groep-keuken/issues/28). De doelarchitectuur is Cloudflare Workers + Workers Static Assets + een eigen Cloudflare D1-database. Dit staat los van de Buurtboerderij-app en haar database.

## Huidige versie 0.1

- React + TypeScript + Vite.
- GitHub Pages publiceert de statische frontend.
- `src/App.tsx` beheert de planningsstatus en schrijft die naar `localStorage`.
- `src/types.ts` bevat de modellen voor `AppState`, `PlanningPeriod`, `DailyPlan`, `Ingredient` en `PrepTask`.
- `src/data/initialPlan.ts` bevat de startplanning en standaard keukeninstellingen.
- `src/lib/calculations.ts` bevat pure rekenfuncties voor bezetting, porties, rijst en gecombineerde inkoop.
- Het weer wordt buiten de browser opgehaald en als gedeeld `weather.json`-bestand gepubliceerd. De Weerlive API-key staat niet in de browserbundle.

## Doelarchitectuur: Cloudflare Worker + D1

### Afzonderlijke infrastructuur

- Eigen Worker: `regenboog-keukenplanner`.
- Eigen D1-database: `regenboog-keukenplanner`.
- D1 is bij aanmaak vastgezet op `jurisdiction: eu`; deze beperking kan achteraf niet aan een bestaande database worden toegevoegd.
- De database gebruikt voorlopig geen read replicas. Alle brondata blijft binnen de EU-jurisdictie.
- De Worker serveert de frontend via Workers Static Assets en de API via dezelfde origin onder `/api/*`.
- De browser praat alleen met de Worker-API. D1 wordt nooit rechtstreeks vanuit de browser benaderd.
- Worker, database, sessies, secrets en rate limiting blijven volledig gescheiden van Buurtboerderij.

De D1-database is aangemaakt in Cloudflare, maar is op dit moment nog leeg en nog niet aan een Worker gekoppeld. De bestaande GitHub Pages-deployment blijft beschikbaar als test-/fallbackomgeving totdat de Worker-versie is gevalideerd.

### Gegevensmodel

De eerste migratie staat in `migrations/0001_initial_schema.sql`.

- `planner_state`: één plannerrecord met globale instellingen, actieve periode, monotone revisie en `updated_at`.
- `planning_periods`: naam, start-/sluitingsdatum, status en periodegebonden keukeninstellingen.
- `daily_plans`: menu, apart menu, maaltijdsoort, dessert, notities, rijstinstellingen en status per datum/periode.
- `ingredients`: ingrediënten en hoeveelheden per persoon, gekoppeld aan een dag.
- `prep_tasks`: mise-en-place-taken en afvinkstatus per dag.
- `planner_sessions`: willekeurige sessietokens worden uitsluitend als HMAC-hash opgeslagen.
- `pin_attempts`: rate-limit administratie op basis van een HMAC-afgeleide client/IP-sleutel; geen rauwe IP-adressen opslaan.
- `menu_templates`: herbruikbare menu- en receptsjablonen. Deze tabel valt buiten de automatische opschoning van operationele daggegevens.

### Meerdere apparaten en gelijktijdige bewerking

- Iedereen met een geldige planner-sessie leest en wijzigt dezelfde D1-data.
- De client haalt de actuele staat op bij openen, bij terugkeer naar de tab en periodiek op de achtergrond.
- Iedere schrijfactie stuurt de laatst gelezen plannerrevisie mee.
- De API verhoogt de revisie atomair. Als een andere gebruiker ondertussen heeft opgeslagen, krijgt de client een conflict (HTTP 409) en wordt de nieuwste staat opnieuw opgehaald. Wijzigingen worden niet stil overschreven.
- De database bewaart daarnaast `updated_at`-tijdstempels.

### Toegang en beveiliging

- De planner krijgt een eigen server-side pincode-/sessiecontrole.
- Eigen secrets en rate limiting; geen Buurtboerderij-sessies, PIN of secrets hergebruiken.
- Sessies via HttpOnly-, Secure- en SameSite-cookies.
- De Worker valideert alle invoer voordat gegevens in D1 worden opgeslagen.
- Geheimen staan uitsluitend als Worker secrets/configuratie aan de serverkant.

### Bewaartermijn en herstel

- Operationele dagmenu's, ingrediënten, MEP-taken en notities worden verwijderd wanneer de kookdatum meer dan 30 dagen verstreken is.
- Een dagelijkse Cloudflare Cron Trigger voert de opschoning uit. Foreign-key-cascades verwijderen de bijbehorende ingrediënten en taken.
- Geen HACCP- of voedselveiligheidsregistraties in deze planningsdatabase.
- Planningperioden, keukeninstellingen en expliciet bewaarde menu-/receptsjablonen blijven behouden.
- Voor de migratie wordt op hetzelfde apparaat en in dezelfde browser een verse JSON-export van de actuele browserplanning gemaakt via Tools → Back-upbeheer. Er is geen eerder aangemaakte back-up nodig. De export wordt daarna eenmalig geïmporteerd in de lege D1-database. De lokale gegevens blijven behouden totdat de gedeelde kopie is gecontroleerd.
- Tests moeten onder meer gelijktijdige edits, retention, import en herstel/back-up afdekken.

## Migratiefasering

1. **D1-fundering:** EU-database aanmaken en SQL-schema vastleggen.
2. **Worker en API:** Worker, statische assets, PIN/sessies en gedeelde lees-/schrijf-API.
3. **Clientkoppeling:** planner laden en opslaan via de API, met conflictbehandeling.
4. **Gecontroleerde import:** bestaande lokale planning overzetten en vergelijken.
5. **Opschoning:** dagelijkse Cron Trigger voor operationele data ouder dan 30 dagen.
6. **Validatie en omschakeling:** tests op meerdere apparaten en behoud van GitHub Pages als fallback totdat de Worker is goedgekeurd.

## Hosting en ontwikkelworkflow

De huidige GitHub Pages-workflow blijft voorlopig bestaan en publiceert de client-side testversie. De Cloudflare Worker krijgt een eigen build-/deploypad. Schakel de productie-ingang pas over nadat Worker, database, authenticatie, import en multi-device synchronisatie aantoonbaar werken.

## Berekeningsregels

De vaste afspraken staan in [keukenregels.md](keukenregels.md). Belangrijk onderscheid:

1. De portieopbouw van 500 g is een serveerrichtlijn.
2. Inkoophoeveelheden zijn gebaseerd op het droge of rauwe ingrediëntgewicht per persoon.
3. Rijst gebruikt een aparte praktijknorm van 2 kg per 30 personen en telt alleen dagen mee waarop het rijst-vinkje aanstaat.
4. De groep 'apart' heeft nog geen dieet- of allergenenprofiel. De app doet daar geen aannames over.

## Relevante vervolgissues

- [#28 — Gedeelde dagplanning in Cloudflare D1](https://github.com/japiohopman/regenboog-groep-keuken/issues/28)
- [#1 — Receptenbibliotheek, bestelrondes en gedeelde opslag](https://github.com/japiohopman/regenboog-groep-keuken/issues/1)
- [#8 — Seizoenen en hergebruik](https://github.com/japiohopman/regenboog-groep-keuken/issues/8)


## Actuele implementatiestatus (27 december 2026)

De feature-branch `feature/issue-28-cloudflare-d1-foundation` bevat inmiddels:
- Cloudflare Worker + Workers Static Assets configuratie, met dezelfde origin voor frontend en API.
- PIN-/sessie-API en server-side D1 lees-/schrijf-endpoints.
- Revisiecontrole voor writes; HTTP 409 bij gelijktijdige wijzigingen.
- Cloud UI met PIN-scherm, eenmalige JSON-backupimport bij een lege database en handmatige conflictkeuze.
- Automatisch verversen op focus en elke 30 seconden; wijzigingen worden na een korte debounce opgeslagen.
- Pages-mode blijft de bestaande localStorage-versie gebruiken.

**Nog niet productie-actief:** de remote D1-migratie is nog niet uitgevoerd en de Worker is nog niet gedeployed. De echte D1-database is dus nog leeg. De bestaande GitHub Pages-app blijft de live versie en is niet automatisch met D1 verbonden.

CI controleert nu drie onderdelen: de Pages-build, de Worker-build en het toepassen van de D1-schema-migratie op een lokale testdatabase. Alle drie zijn groen op de huidige feature-branch.

De eerste JSON-import mag alleen plaatsvinden nadat de actuele browserplanning via Tools → Back-upbeheer naar een nieuw JSON-bestand is geëxporteerd. Dit bestand wordt ter plekke gemaakt; er hoeft dus geen oude back-up klaar te liggen. De import vult uitsluitend een lege gedeelde database. Browsergegevens blijven behouden totdat de gedeelde planning afzonderlijk is gecontroleerd.
