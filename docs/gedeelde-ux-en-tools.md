# Gedeelde UX- en Tools-ervaring voor de twee keukenapps

**Status:** ontwerpafspraak / startpunt voor implementatie  
**Versie:** 1.0 — 27 december 2026  
**Betrokken apps:** Regenboog Groep Keukenplanner en Buurtboerderij Keukenassistent

Dit document legt het gezamenlijke interactieconcept vast. Beide apps blijven zelfstandige applicaties met een eigen identiteit, navigatie-inhoud, gegevensopslag en toegangscontrole. We delen waar dat voordeel geeft de mobiele interactie, Tools-presentatie en rekenafspraken.

## 1. Wat we van elkaar overnemen

- **Buurtboerderij is het referentiepunt voor mobile-first navigatie.** De vaste mobiele navigatie onderaan, duidelijke iconen, compacte schermopbouw en bruikbare touch-targets vormen de basis voor de verdere mobiele opbouw van de Regenboogplanner.
- **Regenboog Keukenplanner is het referentiepunt voor keukenplanning en bestaande calculatorfunctionaliteit.** De weekplanning, hoeveelheid-/portiecalculatie en bestaande desktop-widget zijn waardevolle onderdelen om te behouden en uit te breiden.
- We kopiëren niet blind de volledige vormgeving of alle schermen. Elke app houdt haar eigen workflow en visuele identiteit.

## 2. Tools: één concept, twee presentaties

### Mobiel — full-screen Tools-laag
1. De gebruiker opent **Tools** vanuit de vaste mobiele hoofdnavigatie.
2. Er verschijnt een schermvullend Tools-overzicht boven op de huidige app-pagina.
3. Het overzicht gebruikt een rustig raster met grote, herkenbare iconen, naam en korte uitleg.
4. Tik op een tool en die tool neemt de beschikbare schermruimte over.
5. Een zichtbare terugactie brengt de gebruiker van de tool naar het Tools-raster; sluiten brengt de gebruiker terug naar exact de pagina en invoer waar die vandaan kwam.
6. De onderliggende app-pagina blijft bestaan en wordt niet opnieuw geladen of gereset.

De volledige schermlaag respecteert safe areas, mobiel toetsenbord, interne scroll, toegankelijke focus en touch-bediening. Dit is geen desktopwidget die op mobiel wordt verkleind.

### Desktop — launcher plus draggable widget
1. Tools opent vanuit een compact launcher-/popovermenu met hetzelfde iconenstelsel en dezelfde toolnamen.
2. Een gekozen tool opent als een zwevend venster in calculatorstijl.
3. De vensters zijn via de titelbalk versleepbaar, blijven binnen het zichtbare scherm en kunnen naar voren worden gehaald, geminimaliseerd en gesloten.
4. De gebruiker kan tijdens een berekening de planner, recepten of bestellijst blijven gebruiken.
5. Widgetposities mogen lokaal in de browser worden onthouden. Berekeningen en resultaten worden niet stilzwijgend als operationele planningsdata opgeslagen.

## 3. Eerste toolcatalogus

De eerste beoogde gereedschappen zijn:

| Tool | Gedrag |
|---|---|
| Gewone rekenmachine | Algemene rekenbewerkingen en resultaatgeschiedenis |
| Portie-/hoeveelheidscalculator | Personen, hoeveelheid per persoon en totaal |
| Pasta-calculator | Droge pasta per persoon en voor de groep |
| Rijst-calculator | Droge rijst per persoon en voor de groep |
| Aardappel-calculator | Aardappelen per persoon en voor de groep |
| Cups naar gram | Ingrediëntspecifieke omzetting |
| Eenheden omrekenen | Onder meer gram, kilo, milliliter, liter en porties |

De catalogus blijft uitbreidbaar. Toon uitsluitend tools die echt werken; geen dode tegels of tijdelijke nepfunctionaliteit.

## 4. Rekenlogica en keukencontext

- Toon waar relevant zowel de norm per persoon als het totaal voor het opgegeven aantal personen.
- Gebruik metrische eenheden als standaard.
- Toon de gehanteerde norm, eenheid en aannames zichtbaar. Maak instelbare normen herkenbaar als instellingen, niet als universele waarheden.
- **Cups naar gram is ingrediëntafhankelijk.** Gebruik dus geen universele vaste factor. De gebruiker kiest bijvoorbeeld bloem, rijst of suiker en ziet welke conversie is toegepast.
- Prefill waar zinvol het aantal personen of de portiecontext van de geselecteerde dag. Maak duidelijk wanneer een waarde uit de huidige planning komt.
- Een berekening wijzigt de planning, een recept, mise-en-place of voorraad nooit automatisch. Alleen een expliciete actie zoals **Overnemen in dagmenu** mag een waarde doorzetten.
- Dezelfde tool heeft in beide apps dezelfde rekenlogica, labels en uitkomsten. App-specifieke keukeninstellingen mogen als invoer worden doorgegeven.
- De twee applicaties delen geen sessies, wachtwoorden, PINs, databases of opgeslagen operationele gegevens.

## 5. Component- en codegrenzen

Houd drie verantwoordelijkheden uit elkaar:

1. **Toolcatalogus:** stabiele tool-ID, naam, icoon, korte beschrijving en beschikbare component.
2. **Presentatielaag:** mobiel full-screen Tools-raster en toolweergave; desktop launcher en draggable vensters.
3. **Rekenlogica:** onafhankelijke, testbare berekeningen zonder UI- of opslagafhankelijkheid.

Begin met een kleine, geteste set. Introduceer pas een apart gedeeld npm-package of een monorepo wanneer de contracten en formules stabiel zijn. Vermijd nu extra deployment- en releasecomplexiteit. Houd de rekenregels in beide projecten gelijk en test ze met dezelfde voorbeelden.

## 6. Toegankelijkheid en interactie

- Voldoende grote aanraakvlakken en duidelijke labels; niet vertrouwen op iconen alleen.
- Zichtbare terug-, sluit- en minimaliseerknoppen.
- Escape sluit of verlaat de actieve desktop-tool; focus blijft logisch.
- Toetsenbordbediening voor de gewone rekenmachine.
- Respecteer `prefers-reduced-motion`.
- Bij openen en sluiten blijft de onderliggende pagina, geselecteerde datum en niet-verstuurde formulierinvoer behouden.

## 7. Implementatiefasering

1. Bestaande sterke punten behouden en als UX-contract vastleggen.
2. Regenboog: bestaande rekenmachine en draggable widgets uitbreiden naar de volledige gedeelde toolcatalogus en de mobiele Tools-laag verfijnen.
3. Buurtboerderij: Tools toevoegen aan de bestaande mobile-first navigatie en het full-screen mobiele Tools-overzicht realiseren.
4. De desktop launcher en draggable widgetervaring in beide apps op dezelfde manier afronden.
5. Formules, conversies en gedrag testen met dezelfde testgevallen in beide repositories.
6. Pas daarna evalueren of een gedeeld codepackage zinvol is.

## 8. Acceptatiecriteria

- Mobiel: Tools is bereikbaar via de hoofdnavigatie, opent schermvullend en bewaart de onderliggende app-context.
- Mobiel: eerst een iconenoverzicht, daarna een schermvullende tool met duidelijke terugnavigatie.
- Desktop: dezelfde tool opent als versleepbare calculatorachtige widget; de hoofdapp blijft bruikbaar.
- Beide apps tonen dezelfde tools, namen, rekenregels en uitkomsten.
- Elke uitkomst toont relevante eenheden, personen-aantal en aannames.
- Cups-conversies zijn ingrediëntspecifiek.
- Geen automatische wijzigingen in dagmenu, recept, bestelling of voorraad.
- Tests dekken formules, nulwaarden, lege/ongeldige invoer, afronding en responsive interactie.

## 9. Projectissues

- [Regenboog — mobile-first herontwerp (#29)](https://github.com/japiohopman/regenboog-groep-keuken/issues/29)
- [Regenboog — gedeelde Tools-ervaring (#30)](https://github.com/japiohopman/regenboog-groep-keuken/issues/30)
- [Buurtboerderij — gedeelde Tools-ervaring (#9)](https://github.com/japiohopman/buurtboerderij/issues/9)

Dit document wordt als ontwerpcontract in beide repositories bijgehouden. Bij afwijkingen moet eerst de gezamenlijke afspraak worden bijgewerkt, zodat de apps niet uit elkaar gaan lopen.
