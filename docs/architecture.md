# Architectuur — Regenbooggroep Keukenplanner

## Uitgangspunt

De eerste release is een client-side webapp: React + TypeScript + Vite. Er is geen server nodig voor de dagelijkse planning. De app kan als statische site worden gehost.

## Opbouw

- \`src/App.tsx\`: navigatie en de eerste schermen (overzicht, dagplanning, calculator, bestellijst en mise-en-place).
- \`src/types.ts\`: gedeelde datamodellen voor dagen, portie-instellingen, ingrediënten en taken.
- \`src/data/initialPlan.ts\`: startdata voor de periode 25 december 2026 t/m 4 januari 2027.
- \`src/lib/calculations.ts\`: pure rekenfuncties voor bezetting, porties, rijst en gecombineerde inkoop.
- \`src/styles.css\`: responsive vormgeving voor desktop en mobiel.

De berekeningen staan los van de schermen zodat ze later eenvoudiger getest en hergebruikt kunnen worden.

## Opslag in versie 0.1

De app bewaart de planning in browseropslag onder \`regenbooggroep-keukenplanner-v1\`. Via de JSON-export kan een back-up worden gemaakt en op een ander apparaat worden teruggezet.

Let op: browseropslag synchroniseert niet automatisch tussen apparaten. Een back-up verplaatsen is in deze versie handmatig.

## Hosting

- \`ci.yml\`: voert bij pushes naar \`main\` en pull requests een typecheck en productiebouw uit.
- \`pages.yml\`: handmatig te starten Pages-deployworkflow.
- Vite gebruikt de projectpad-basis \`/regenboog-groep-keuken/\`.

GitHub Pages-publicatie is openbaar. De repository is momenteel privé. Maak hem niet openbaar zonder de gevolgen voor de zichtbaarheid van de app en de keukenplanning te beoordelen.

## Berekeningsregels

De vaste afspraken staan in [keukenregels.md](keukenregels.md). Belangrijk onderscheid:

1. De portieopbouw van 500 g is een serveerrichtlijn.
2. Inkoophoeveelheden zijn gebaseerd op het droge of rauwe ingrediëntgewicht per persoon.
3. Rijst gebruikt een aparte praktijknorm van 2 kg per 30 personen en telt alleen dagen mee waarop het rijst-vinkje aanstaat.
4. De groep 'apart' heeft nog geen dieet- of allergenenprofiel. De app doet daar geen aannames over.

## Vervolg

Issue #1 beschrijft de volgende fase: herbruikbare recepten, bestelrondes, en eventueel gedeelde opslag via een database. De lokale workflow blijft leidend totdat de receptberekeningen en bestelprocessen voldoende zijn getest.
