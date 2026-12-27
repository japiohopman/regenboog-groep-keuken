# Regenbooggroep Keukenplanner

Een praktische, mobiele keukenplanner voor de dagelijkse maaltijden van de Regenbooggroep.

## Stack

- React + TypeScript + Vite.
- Huidige live versie: GitHub Pages.
- Huidige lokale planningopslag: browser-`localStorage`.
- Doelarchitectuur voor gedeeld gebruik: Cloudflare Workers + Workers Static Assets + een eigen Cloudflare D1-database in de EU.

## Planning delen tussen apparaten

De huidige GitHub Pages-versie bewaart planningen lokaal in de browser. Wijzigingen synchroniseren daarom nog niet tussen telefoons en computers.

De migratie is uitgewerkt in [issue #28](https://github.com/japiohopman/regenboog-groep-keuken/issues/28) en [de architectuurdocumentatie](docs/architecture.md). De afzonderlijke D1-database `regenboog-keukenplanner` is aangemaakt met EU-jurisdictie. De database is nog leeg en wordt nog niet door de planner gebruikt.

De bestaande Pages-versie blijft beschikbaar totdat de Worker/API, PIN-sessies, gecontroleerde gegevensimport en synchronisatie op meerdere apparaten zijn getest. Je hoeft geen oud JSON-bestand te hebben: open de huidige Pages-planner op hetzelfde apparaat en in dezelfde browser waarin de planning staat. Ga naar Tools → Back-upbeheer → Download back-up (.json). Daarmee maak je nu een export van de bestaande planning. Bewaar dit bestand en wis de browsergegevens niet tijdens de migratie.

## Lokaal starten

Voor de bestaande GitHub Pages/client-only versie:

```powershell
npm.cmd run dev:pages
```

Voor de Cloudflare Worker-versie:

```powershell
Copy-Item .dev.vars.example .dev.vars
notepad .dev.vars
npm.cmd install
npx cf d1 migrations apply 6910f533-ecb1-4402-9aa8-0dab054ed3c9 --local
npm.cmd run dev
```

Vul in `.dev.vars` een eigen viercijferige `APP_ACCESS_PIN` en twee afzonderlijke willekeurige secrets in. Genereer elke secret met:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Gebruik de uitvoer van de eerste run als `APP_SESSION_SECRET` en van de tweede run als `APP_PIN_LIMITER_SECRET`. Bewaar beide waarden lokaal. Commit `.dev.vars` nooit.

## Cloudflare-omgeving

De Worker heet `regenboog-keukenplanner` en gebruikt de aparte D1-database met dezelfde naam. De database is met EU-jurisdictie aangemaakt. Buurtboerderij gebruikt een eigen, niet-gedeelde Worker, database en secrets.

De eerste schema-migratie staat in `migrations/0001_initial_schema.sql`. De migratie is in CI succesvol op een lokale D1-testdatabase toegepast. De echte Cloudflare-database is nog leeg. **Voer de volgende opdracht pas uit wanneer je bewust de productie-database wilt initialiseren.** Zonder `--local` wijzigt deze opdracht de echte Cloudflare D1-database:

```powershell
npx cf d1 migrations apply 6910f533-ecb1-4402-9aa8-0dab054ed3c9
```

De Cloudflare Worker gebruikt drie productie-secrets. Stel ze na de eerste Worker-deploy één voor één in via de gemaskeerde CLI-prompts:

```powershell
npx cf workers secrets update APP_ACCESS_PIN --worker regenboog-keukenplanner
npx cf workers secrets update APP_SESSION_SECRET --worker regenboog-keukenplanner
npx cf workers secrets update APP_PIN_LIMITER_SECRET --worker regenboog-keukenplanner
```

Gebruik voor deze productiegeheimen dezelfde drie waarden als in je lokale `.dev.vars`, maar typ ze rechtstreeks in de CLI-prompt. Plak ze niet in GitHub of chat.

Build en deploy van de Worker:

```powershell
npm.cmd run build:worker
npm.cmd run deploy:worker
```

De productie-Worker wordt pas de hoofdversie nadat de API, import van de zojuist gemaakte JSON-export, synchronisatie op meerdere apparaten en gelijktijdige bewerking zijn getest. De GitHub Pages-versie blijft tot die tijd bestaan.

## Keukenafspraken (eerste uitgangspunten)

- Standaard daghap: circa 500 gram per persoon.
- Rekenmodel: 100 g vlees, 200 g groente en 200 g pasta/rijst/aardappel. Dit zijn instelbare planningswaarden.
- Rijst: startnorm 2 kg droge rijst voor 30 personen (ongeveer 66,7 g p.p.).
- Basisbezetting: 82 reguliere porties + 28 aparte porties = 110; zaterdag 82 porties.
- Op zaterdag worden de aparte 28 porties niet meegerekend.
- Koude-dagverdeling: 250 porties (222 regulier + 28 apart), automatisch toegepast op dagen waarop de weersverwachting 0°C of lager aangeeft.

De aantallen en menu's zijn uitgangspunten en voorstellen. Controleer en bevestig aantallen, aparte menu's, recepturen, allergenen en bestellingen vóór uitvoering.

## Wat zit in de eerste versie

- De actuele keukenplanning staat op werkdagen; de eerste werkweek loopt van 28 december 2026 t/m 1 januari 2027. Zie [de actuele werkplanning](docs/planning-2026-12-28-to-2027-01-01.md).
- Regulier en apart menu per dag, plus een optioneel toetje en keukennotities.
- Basisbezetting (110, zaterdag 82) en automatische koude-dagopschaling (250, zaterdag 222) op basis van de weersverwachting.
- Portiecalculator, rijstcalculator en berekening op basis van gemarkeerde rijstdagen.
- Ingrediënten per persoon, gegroepeerd naar de drie Sligro-bestelvensters: zondag→maandag, maandag→dinsdag/woensdag en woensdag→donderdag t/m zondag.
- CSV-export, printweergave en dagelijkse mise-en-place-checklist.

## Sligro en vorstwaarschuwing

De vaste bestelmomenten zijn zondag, maandag en woensdag; Sligro levert op maandag, dinsdag en donderdag. De bestellijst groepeert ingrediënten automatisch per levervenster. Bij verwachte vorst (minimumtemperatuur 0°C of lager) worden de koude-dagporties automatisch toegepast. Op woensdag verschijnt in de dagplanning een waarschuwing als de komende zondag vorst wordt verwacht, zodat de grote bestelling voor donderdag t/m zondag op tijd kan worden opgeschaald.

## Kwaliteitscontrole

Bij elke push naar `main` en bij pull requests voert GitHub Actions een TypeScript-controle en productiebouw uit. Bij iedere push naar `main` wordt na de build ook automatisch de nieuwe versie op GitHub Pages gepubliceerd.

## Projectstructuur

Zie [Architectuur](docs/architecture.md), [Keukenregels en rekenmodel](docs/keukenregels.md), [de actuele werkplanning](docs/planning-2026-12-28-to-2027-01-01.md) en [recepten kerstperiode](docs/recepten-kerstperiode.md).

## Weer in de planner

Het dashboard toont actuele KNMI-gegevens en de 5-daagse verwachting voor Amsterdam via [Weerlive.nl](https://weerlive.nl/delen.php). De weersymbolen komen van [Meteocons](https://github.com/basmilius/meteocons) (MIT-licentie).

### API instellen

1. Kopieer `.env.example` naar `.env.local` en vul lokaal je Weerlive API-key in.
2. Voeg bij GitHub **Settings → Secrets and variables → Actions** een secret toe met de naam `VITE_WEERLIVE_API_KEY`. De workflow accepteert ook de oudere naam `WEERLIVE_API_KEY`.
3. De Pages-build haalt het weer op en publiceert een gedeeld `weather.json`-bestand. Lokaal voert `npm run dev` dezelfde fetch uit.

De weerupdate wordt centraal maximaal één keer per uur uitgevoerd voor alle bezoekers samen. Extra commits, herladen, meerdere tabbladen of verschillende apparaten maken geen extra Weerlive-aanvragen. De browser leest alleen het gepubliceerde JSON-bestand; de API-key komt niet in de openbare JavaScript-bundel terecht. Mislukte pogingen worden ook een uur gecachet en een eerdere meting blijft bij een tijdelijke storing maximaal zes uur beschikbaar.

Weerlive staat maximaal 300 aanvragen per dag toe. De centrale cache beperkt het normale gebruik tot ongeveer 24 aanvragen per dag en stopt automatisch met aanvragen zodra de API meldt dat er geen resterend dagquotum is.

## Bewaren van gegevens

De huidige Pages-versie bewaart wijzigingen lokaal in de browser. Gebruik **Export** regelmatig om een JSON-back-up te maken. Browsergegevens worden nog niet automatisch gedeeld tussen apparaten en worden nog niet centraal opgeslagen.

Zie [Keukenregels en rekenmodel](docs/keukenregels.md) en [de migratie-architectuur](docs/architecture.md).
