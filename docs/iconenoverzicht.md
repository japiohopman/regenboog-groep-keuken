# Iconen — keukenplanner

**Status:** vijf navigatie-iconen geïntegreerd; overige iconen staan op de aanleverlijst  
**Doel:** één herkenbare iconenset voor navigatie, Tools, bestellijst en interface.

## 1. Waar iconen staan

Eigen SVG-bestanden staan nu in:

`public/assets/icons/custom/`

Het Regenboog Groep-logo staat apart in `public/assets/brand/`.

De bestaande afspraak is goed: gebruik SVG-bestanden, kleine letters en kebab-case. Houd voor nieuwe iconen deze technische basis aan:

- Vierkante `viewBox="0 0 512 512"`, transparante achtergrond.
- Het pictogram staat gecentreerd en gebruikt de beschikbare ruimte zonder tegen de rand te vallen.
- Geen scripts, externe fonts, externe afbeeldingen of externe resources.
- Gebruik één samenhangende visuele stijl: vergelijkbare lijndikte, detailniveau, uitsnede en kleurgebruik.
- Lever de originele SVG aan, niet alleen een PNG of screenshot.

De bestaande map hoeft niet opnieuw ingericht te worden. De app kan alle iconen via één centrale component en een getypeerde iconenlijst laden. Daardoor staan bestandslocaties niet verspreid door de React-componenten en kan een SVG later worden vervangen zonder de reken- of planningscode aan te passen.

## 2. Wat al aanwezig is

| Bestand | Bedoeld gebruik | Status |
|---|---|---|
| `bread.svg` | Brood en bakkerij | Aanwezig |
| `citrus-fruit.svg` | Citrusfruit | Aanwezig |
| `fish.svg` | Vis en zeevruchten | Aanwezig |
| `fruit.svg` | Overig vers fruit | Aanwezig |
| `herbs.svg` | Kruiden en specerijen | Aanwezig |
| `steak.svg` | Vlees en gevogelte | Aanwezig |
| `zuivel.svg` | Zuivel, kaas en melkproducten | Aanwezig |
| `example-agenda-icon.svg` | Agenda-/plannericoon als voorbeeld | Aanwezig; nog niet in de zichtbare app gebruikt |

De zeven voedseliconen zijn gekoppeld via `src/components/AppIcon.tsx` en `src/lib/shoppingCategories.ts`. Ze worden gebruikt bij de categorie in de bestellijst. Dezelfde centrale component verzorgt nu ook de vijf navigatie-iconen.

Het agenda-voorbeeld zit ook in de centrale mapping, maar wordt nog niet daadwerkelijk getoond. Mogelijk kunnen we dit hergebruiken als Planner-icoon.

## 3. Navigatie-iconen — aanwezig en geïntegreerd

Deze vijf iconen verschijnen in de hoofdnav. Dezelfde iconen kunnen ook op dashboard-snelkoppelingen en lege toestanden worden hergebruikt.

| Bestand | Betekenis | Status |
|---|---|---|
| `overview.svg` | Overzicht / dashboard | Geïntegreerd |
| `planner.svg` | Weekplanner / agenda | Geïntegreerd |
| `shopping-list.svg` | Bestellijst / boodschappen | Geïntegreerd |
| `mise-en-place.svg` | Taken / voorbereiding / afvinken | Geïntegreerd |
| `tools.svg` | Keukenhulpmiddelen / gereedschap | Geïntegreerd |

`example-agenda-icon.svg` blijft als oudere variant in de map staan, maar de app gebruikt nu `planner.svg`. `checklist.svg` is bewust niet gekoppeld: dit is een dubbel van `mise-en-place.svg`.

## 4. Tools-iconen — graag aanleveren

Dezelfde tooliconen worden op twee plekken getoond: in het mobiele Tools-overzicht en in de moduswisselaar van het desktopvenster. We maken dus niet twee versies per tool.

| Gewenste bestandsnaam | Betekenis |
|---|---|
| `calculator.svg` | Gewone rekenmachine |
| `portions.svg` | Porties / weegschaal / hoeveelheid |
| `rice.svg` | Rijstkom / droge rijst |
| `pasta.svg` | Pasta |
| `potatoes.svg` | Aardappelen |
| `unit-conversion.svg` | Eenheden omrekenen / twee maten uitwisselen |
| `cups-to-grams.svg` | Maatbeker naar gewicht |
| `capacity.svg` | Bezetting / groepsgrootte / capaciteit |

Dezelfde `rice.svg`, `pasta.svg` en `potatoes.svg` kunnen we waar passend ook gebruiken in de bestellijst. We hoeven dus geen dubbel artwork te maken.

## 5. Bestellijst-iconen — nog nodig

De categorieën die de planner al aanbiedt zijn breder dan de zeven aanwezige SVG's. Deze iconen ontbreken nog:

| Gewenste bestandsnaam | Gebruik |
|---|---|
| `groente.svg` | Groenten en bladgroente |
| `granen.svg` | Rijst, pasta, couscous en andere granen |
| `peulvruchten.svg` | Bonen, kikkererwten, linzen en erwten |
| `eieren.svg` | Eieren en eiproducten |
| `olie-vetten.svg` | Olie, bakvet en boter |
| `conserven.svg` | Blikken, potten en houdbare producten |
| `diepvries.svg` | Diepvriesproducten |
| `noten-zaden.svg` | Noten, pitten en zaden |
| `dranken.svg` | Water, sap, koffie en thee |
| `overig.svg` | Neutraal icoon voor overige artikelen |

`potatoes.svg` uit de Tools-lijst kan ook de categorie aardappelen afbeelden. Daardoor is een apart `aardappelen.svg` niet nodig, tenzij je daarvoor bewust een ander ontwerp wilt.

De bestellijst behoudt altijd de categorienaam als tekst. Het icoon is aanvullend en draagt dus niet in zijn eentje de betekenis.

## 6. Kleine interface-iconen — optioneel

Dit zijn bedieningstekens die nu als tekstkarakters worden getoond. Ze mogen gewone tekens blijven; het zijn geen prioritaire illustraties. Wanneer je ze ook in jullie eigen stijl wilt hebben, zijn dit de bestanden:

| Gewenste bestandsnaam | Gebruik |
|---|---|
| `arrow-left.svg` | Terug naar alle Tools |
| `close.svg` | Venster/menu sluiten |
| `minimize.svg` | Venster minimaliseren |
| `drag-handle.svg` | Venster verslepen |
| `warning.svg` | Waarschuwing |

Plus, min, vermenigvuldigen, delen, procent, vinkvakjes en andere reken-/bedieningstekens blijven bij voorkeur tekst of echte HTML-controls. Daarvoor hoeven geen illustraties gemaakt te worden.

## 7. Weer-iconen — aparte bestaande set

Weericonen komen op dit moment uit de dependency `@meteocons/svg-static`, niet uit `public/assets/icons/custom/`. De app gebruikt deze varianten:

- `clear-day.svg`
- `clear-night.svg`
- `partly-cloudy-day.svg`
- `partly-cloudy-night.svg`
- `partly-cloudy-day-rain.svg`
- `overcast.svg`
- `cloudy.svg`
- `rain.svg`
- `hail.svg`
- `fog.svg`
- `fog-night.svg`
- `snow.svg`
- `thunderstorms-day-rain.svg`

Je hoeft deze niet aan te leveren om de algemene iconen te vervangen. We kunnen ze later ook lokaal beheren wanneer je de weerillustraties eveneens zelf wilt aanpassen.

## 8. Professionele implementatie-afspraak

De app gebruikt één centrale iconencomponent `AppIcon`, met vaste namen zoals `overview`, `planner`, `shopping-list` en de bestaande voedselcategorieën. De component is getypeerd en koppelt de iconnaam aan precies één SVG-bestand.

- UI-code vraagt een icoon aan op naam; componenten bevatten geen losse SVG-paden.
- De vijf navigatie-iconen worden gebruikt in de hoofdnav, dashboard-snelkoppelingen en passende lege toestanden.
- De centrale mapping koppelt die naam aan precies één bestand.
- Hetzelfde icoon wordt hergebruikt op mobiel, desktop, dashboard en lege toestanden.
- Nieuwe SVG's worden één keer toegevoegd aan de mapping.
- Een onbekende iconnaam geeft tijdens development een herkenbare fallback, geen stil ontbrekend plaatje.
- Iconen blijven decoratief wanneer de naastliggende tekst de betekenis al vertelt; screenreaders krijgen geen dubbele labels.
- Rekenlogica, planning en bestellijstdata blijven onafhankelijk van de afbeeldingen.

## 9. Aanlevervolgorde

**Eerstvolgende stap:** de acht specifieke Tools-iconen. De vijf navigatie-iconen zijn inmiddels geïntegreerd.

**Daarna:** de tien ontbrekende bestellijsticonen. De bestaande zeven categorie-iconen blijven behouden, tenzij je ze ook wilt vervangen.

**Als laatste en optioneel:** de vijf kleine interface-iconen en eventueel de weericonen.

Je mag bestanden gerust in kleine batches toevoegen. Zolang de bestandsnaam gelijk blijft, kan een SVG later eenvoudig worden vervangen of verfijnd zonder code te herschrijven.
