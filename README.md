# Regenbooggroep Keukenplanner

Een praktische, mobiele keukenplanner voor de dagelijkse maaltijden van de Regenbooggroep.

## Stack

- React + TypeScript + Vite
- GitHub Pages (via GitHub Actions)
- Lokale opslag in de browser (\`localStorage\`); nog geen account of database nodig

## Lokaal starten

\`\`\`bash
npm install
npm run dev
\`\`\`

Productiebouw:

\`\`\`bash
npm run build
npm run preview
\`\`\`

## Hosting

De GitHub Pages-workflow staat in \`.github/workflows/pages.yml\`. De repository moet in GitHub Pages op **GitHub Actions** ingesteld zijn. Let op: GitHub Pages-publicatie is openbaar. Voor een persoonlijk GitHub Free-account moet de repository openbaar zijn; maak de repository niet openbaar zonder eerst bewust te kiezen voor publieke hosting.

## Keukenafspraken (eerste uitgangspunten)

- Standaard daghap: circa 500 gram per persoon.
- Rekenmodel: 100 g vlees, 200 g groente en 200 g pasta/rijst/aardappel. Dit zijn instelbare planningswaarden.
- Rijst: startnorm 2 kg droge rijst voor 30 personen (ongeveer 66,7 g p.p.).
- Basisbezetting: 82 reguliere porties + 28 aparte porties = 110; zaterdag 82 porties.
- Op zaterdag worden de aparte 28 porties niet meegerekend.
- Vorstscenario: 250 porties totaal als aanpasbare startverdeling (222 regulier + 28 apart).

De aantallen en menu's zijn uitgangspunten en voorstellen. Controleer en bevestig aantallen, aparte menu's, recepturen, allergenen en bestellingen vóór uitvoering.

## Wat zit in de eerste versie

- Dagplanning voor 25 december 2026 t/m 4 januari 2027, inclusief Surinaamse kip met moksi alesi op 26 december en Harira op 27 december.
- Regulier en apart menu per dag, plus een optioneel toetje en keukennotities.
- Normale bezetting (110, zaterdag 82) en een aanpasbaar vorstscenario (250).
- Portiecalculator, rijstcalculator en berekening op basis van gemarkeerde rijstdagen.
- Ingrediënten per persoon, gecombineerd per periode of voor de kerstorder van 25–27 december.
- CSV-export, printweergave en dagelijkse mise-en-place-checklist.

## Kwaliteitscontrole

Bij elke push naar `main` en bij pull requests voert GitHub Actions een TypeScript-controle en productiebouw uit. De Pages-deployworkflow is handmatig te starten zodra Pages voor deze repository is toegestaan en ingesteld.

## Projectstructuur

Zie [Architectuur](docs/architecture.md), [Keukenregels en rekenmodel](docs/keukenregels.md) en [recepten kerstperiode](docs/recepten-kerstperiode.md).

## Bewaren van gegevens

De eerste versie bewaart wijzigingen lokaal in de browser. Gebruik **Export** regelmatig om een JSON-back-up te maken. Browsergegevens worden niet automatisch gedeeld tussen apparaten en worden niet centraal opgeslagen.

Zie [Keukenregels en rekenmodel](docs/keukenregels.md).
