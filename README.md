# Regenbooggroep Keukenplanner

Een praktische, mobiele keukenplanner voor de dagelijkse maaltijden van de Regenbooggroep.

## Stack

- React + TypeScript + Vite.
- Huidige live versie: GitHub Pages.
- Huidige lokale planningopslag: browser-`localStorage`.
- Doelarchitectuur voor gedeeld gebruik: Cloudflare Workers + Workers Static Assets + een eigen Cloudflare D1-database in de EU.

## Planning delen tussen apparaten

De huidige GitHub Pages-versie bewaart planningen lokaal in de browser. Wijzigingen synchroniseren daarom nog niet tussen telefoons en computers.

De migratie naar gedeelde opslag is uitgewerkt in [issue #28](https://github.com/japiohopman/regenboog-groep-keuken/issues/28) en [de architectuurdocumentatie](docs/architecture.md). De afzonderlijke D1-database `regenboog-keukenplanner` is aangemaakt met EU-jurisdictie. De database is nog leeg en wordt nog niet door de planner gebruikt.

De bestaande Pages-versie blijft beschikbaar totdat de Worker/API, PIN-sessies, gecontroleerde gegevensimport en synchronisatie op meerdere apparaten zijn getest. Exporteer en bewaar de huidige planning; wis de browsergegevens niet tijdens deze migratie.

## Lokaal starten

```bash
npm install
npm run dev
```

Productiebouw:

```bash
npm run build
npm run preview
```

## Hosting

De GitHub Pages-workflow staat in `.github/workflows/pages.yml`. Bij iedere push naar `main` bouwt GitHub Actions de React-app en publiceert daarna de inhoud van `dist` automatisch. De GitHub Pages-versie blijft voorlopig de bestaande client-side versie en fungeert tijdens de migratie als test-/fallbackomgeving.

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
