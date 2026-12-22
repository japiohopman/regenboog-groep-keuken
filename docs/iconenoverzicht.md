# Eigen iconen — keukenplanner

## Afspraken

- Bewaar eigen SVG-bestanden onder `public/assets/icons/custom/`.
- Gebruik kleine letters en kebab-case voor bestandsnamen.
- Gebruik `viewBox="0 0 512 512"`, een transparante achtergrond en een vierkante uitsnede.
- Gebruik geen scripts, externe fonts, externe afbeeldingen of externe resources.
- Laat de SVG de volledige ruimte gebruiken zonder dat de interface hem vervormt.
- Verwijs in React altijd via de centrale component `CustomIcon`; zet geen losse bestands-URL's verspreid door componenten.
- De component gebruikt `import.meta.env.BASE_URL`, zodat iconen ook onder het GitHub Pages-projectpad laden.

## Aanwezige iconen

| Bestandsnaam | Gebruik |
|---|---|
| `bread.svg` | Brood en bakkerij |
| `citrus-fruit.svg` | Citrusfruit |
| `fish.svg` | Vis en zeevruchten |
| `fruit.svg` | Overig vers fruit |
| `herbs.svg` | Kruiden en specerijen |
| `steak.svg` | Vlees en gevogelte |
| `zuivel.svg` | Zuivel, kaas en melkproducten |
| `example-agenda-icon.svg` | Voorbeeld voor agenda-/interface-iconen |

## Bestellijst: categorieën en koppelingen

De bestellijst toont het passende icoon naast de categorienaam. De categorienaam blijft zichtbaar, zodat de betekenis niet alleen van het plaatje afhankelijk is. De categorie-invoer in de dagplanner biedt suggesties, maar blijft vrij invulbaar.

De centrale koppeling staat in `src/lib/shoppingCategories.ts`. Meerdere schrijfwijzen (zoals “Brood”, “Brood & bakkerij” en “Bakkerij”) kunnen naar hetzelfde icoon verwijzen. Een nieuwe SVG kan later via één mapping worden toegevoegd.

## Nog benodigde besteliconen

Prioriteit 1 — voor de gebruikelijke inkoopgroepen:

1. `groente.svg` — groenten, bladgroente en verse groente.
2. `aardappelen.svg` — aardappelen en knolgewassen.
3. `granen-pasta-rijst.svg` — rijst, pasta, couscous en andere granen.
4. `peulvruchten.svg` — bonen, kikkererwten, linzen en erwten.
5. `eieren.svg` — eieren en eiproducten.
6. `olie-vetten.svg` — olie, bakvet en botervervangers.
7. `conserven.svg` — blikken, potten en houdbare producten.
8. `diepvries.svg` — diepvriesproducten.
9. `noten-zaden.svg` — noten, pitten en zaden.
10. `dranken.svg` — water, sap, koffie en thee.
11. `overig.svg` — neutrale terugval voor artikelen zonder eigen categorie-icoon.

Prioriteit 2 — alleen toevoegen wanneer de bestellijst deze groepen echt gebruikt:

- `sauzen-specerijen.svg` — sauzen, bouillon, smaakmakers en droge specerijen (als dit niet bij kruiden blijft).
- `schoonmaak.svg` — schoonmaak- en hygiëneproducten, wanneer non-food ook in de bestellijst komt.
- `verpakking.svg` — folie, bakjes, zakken en wegwerpmateriaal.

## Later: interface-iconen

Dezelfde centrale component kan later ook gebruikt worden voor Planner/agenda, Bestellijst, Mise-en-place, rekenmachine, capaciteit, back-up, print/export en waarschuwingen. Deze interface-iconen krijgen pas prioriteit wanneer de zeven inkoopiconen en de ontbrekende inkoopgroepen zijn afgerond.
