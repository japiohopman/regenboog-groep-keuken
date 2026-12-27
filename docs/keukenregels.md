# Keukenregels en rekenmodel

## Periode

De winteropvang loopt jaarlijks van **1 december t/m 31 maart**. De opvang sluit op **1 april**; die datum is de exclusieve eindgrens van de planning. De eerste voorbeeldperiode is vervangen door de actuele werkweekplanning van maandag 28 december 2026 t/m vrijdag 1 januari 2027. De winteropvangkalender blijft de volledige periode tonen; nog niet ingevulde dagen blijven beschikbaar om later te plannen. De planner bevat de volledige opvangperiode en kan ook andere start- en sluitingsdatums aan.

## Bezetting en productiemarge

De keuken rekent voor de reguliere groep met 82 porties (75 verwachte bezoekers plus 7 extra porties marge) en daarnaast met 28 aparte porties.

| Situatie | Regulier | Apart | Totaal koken |
|---|---:|---:|---:|
| Basisdag | 82 | 28 | **110** |
| Basis-zaterdag | 82 | 0 | **82** |
| Koude dag (verwachting ≤ 0°C) | 222 | 28 | **250** |
| Koude zaterdag | 222 | 0 | **222** |

Op zaterdag vervallen de 28 aparte porties. Voor deze periode zijn dat 26 december 2026 en 2 januari 2027. De basisplanning telt 1.154 porties: 9 dagen × 110 plus 2 zaterdagen × 82.

De planner heeft geen globale knop Normaal/Vorst meer. Zodra de vijfdaagse verwachting voor een kookdag een minimumtemperatuur van 0°C of lager aangeeft, rekent alleen die datum automatisch met de koude-dagverdeling. De 28 aparte porties blijven voorlopig gelijk; verhoog ze wanneer ook die groep groeit. De totale periodeberekening past zich aan de voorspelde koude dagen aan.

## Portieopbouw

| Component | Richtlijn per persoon |
|---|---:|
| Vlees / eiwit | 100 g |
| Groente | 200 g |
| Pasta / rijst / aardappel | 200 g |
| **Totaal** | **500 g** |

Dit is een portie-opbouw voor de planning. Het is geen automatische inkoopnorm voor elk product: rijst, pasta en aardappelen kunnen tijdens bereiding vocht opnemen of verliezen. Gebruik voor bestellingen de droge of rauwe receptuurhoeveelheden. De aparte groep wordt als eigen menu/ingrediëntenberekening bijgehouden wanneer die maaltijd afwijkt van het reguliere menu.

## Rijst

Startnorm: 2.000 g droge rijst voor 30 personen.

- 2.000 / 30 = 66,7 g droge rijst per persoon.
- 82 reguliere porties = circa 5,47 kg.
- 110 porties als iedereen dezelfde rijst eet = circa 7,33 kg.
- 222 reguliere porties bij vorst = circa 14,80 kg.
- 250 porties als iedereen dezelfde rijst eet bij vorst = circa 16,67 kg.

In de dagplanning kan per rijstdag worden ingesteld of de rijst voor de reguliere groep, de aparte groep of iedereen wordt berekend. Zo telt de calculator de aparte 28 niet automatisch mee wanneer zij een ander gerecht krijgen.

## Zaterdagen

De aparte groep wordt op zaterdag automatisch op nul gezet. Voor deze planning zijn dat 26 december 2026 en 2 januari 2027. De standaardproductie is dan 82 porties.

## Maaltijdsoep

Zondag 27 december staat als werkplanning op Harira met linzen, kikkererwten, Turks brood en yoghurt-tahindip voor circa 110 personen. Richtopbrengst: 55 liter afgewerkte soep (500 ml p.p.). Voor Turks brood zijn 28 grote broden het rekenkundige minimum bij vier stukken per brood; 29 geeft een kleine marge. Voor de dip is 8 kg yoghurt een ruime startinschatting; 10 kg is ook mogelijk. Zie de actuele werkversie en open verpakkingsvragen in docs/recepten-kerstperiode.md.

Voor zondag 3 januari is in de actuele werkplanning nog geen maaltijd ingepland.

## Vaste Sligro-bestelcyclus

De keuken werkt met drie terugkerende bestelmomenten en drie leverdagen:

| Bestellen | Levering | Dekt de maaltijden van |
|---|---|---|
| Zondag | Maandag | Maandag |
| Maandag | Dinsdag | Dinsdag en woensdag |
| Woensdag | Donderdag | Donderdag t/m zondag |

De woensdagbestelling is de grote bestelling voor het lange venster van donderdag tot en met zondag. De bestellijst groepeert ingrediënten automatisch in deze drie vensters; de koude-dagporties worden per voorspelde kookdag meegerekend.

Als de vijfdaagse verwachting op woensdag vorst op de daaropvolgende zondag laat zien (minimum 0°C of lager), toont de dagplanning een vroege waarschuwing met weersymbool en uitroepdriehoek. Zo kan de zondagbezetting nog in de grote woensdagbestelling worden opgenomen.

De exacte bestelsluitingen, afwijkingen in feestweken en de bevestigde bezorgvensters moeten met de actuele Sligro-afspraken worden gecontroleerd. De bovenstaande cyclus is de door de keuken opgegeven werkafspraak.

## Voedselveiligheid

De app is een productie- en inkoopplanner, geen voedselveiligheidsprotocol. Controleer allergenen, dieetwensen, kruisbesmetting, bewaartemperaturen, kerntemperaturen, terugkoelen, houdbaarheid en lokale HACCP-afspraken volgens de geldende werkwijze van de keuken. De aanduiding "apart" is nog niet gekoppeld aan een specifiek dieet of allergenenprofiel.

## Gegevens

De eerste versie bewaart de planning lokaal in de browser. Maak regelmatig een JSON-export via **Export back-up**. Gegevens worden niet automatisch gesynchroniseerd tussen apparaten.
