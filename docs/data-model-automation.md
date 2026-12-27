# Ontwerpvoorstel — geautomatiseerde keukenplanner en gegevensmodel

**Status:** ontwerpvoorstel, nog niet geïmplementeerd  
**Doel:** één betrouwbare gegevens- en rekenbasis voor de planner, bestellijst, recepten en Tools.  
**Scope:** Regenbooggroep Keukenplanner. Buurtboerderij blijft een afzonderlijke app met eigen gegevensopslag, toegang en infrastructuur.

## 1. Ontwerpbesluit

De app moet meer doen dan gegevens opslaan. Als een medewerker een menu of recept plant, moet de app op basis van de vastgelegde keukenafspraken automatisch porties, hoeveelheden, bestellijsten en besteladviezen kunnen berekenen.

Daarvoor scheiden we drie verantwoordelijkheden:

1. **Database (D1):** bewaart keukenkennis, brongegevens, instellingen, planning en bevestigde bestelgegevens.
2. **Rekenmotor (TypeScript):** voert alle berekeningen uit met expliciete invoer, regels en eenheden. De functies zijn zuiver, deterministisch en voorzien van tests.
3. **Gebruikersinterface:** toont de berekening, de gebruikte norm en de aannames. De medewerker kan een voorstel controleren en expliciet overnemen of aanpassen.

De database bevat dus de normen en gegevens, maar geen verborgen keukenrekenregels in SQL-triggers. Planner, bestellijst en Tools roepen dezelfde rekenfuncties aan. Daardoor kan een berekening niet ongemerkt per scherm verschillen.

## 2. Wat moet automatisch kunnen?

### 2.1 Van recept naar productiehoeveelheden

Een recept heeft een vaste basisopbrengst, bijvoorbeeld 10 porties. De ingrediënten zijn vastgelegd met hoeveelheid en maateenheid. Bij het plannen kiest de medewerker het gewenste aantal porties. De rekenmotor schaalt de ingrediënten proportioneel op.

De app toont per ingrediënt:
- de oorspronkelijke receptbasis;
- het aantal geplande porties;
- de berekende hoeveelheid;
- de gebruikte eenheid;
- eventuele omzetting naar een inkoop- of serveereenheid.

Een receptwijziging mag een al geplande maaltijd niet stilzwijgend veranderen. Daarom verwijst een geplande maaltijd naar een specifieke, onveranderlijke receptversie en bewaren we de op dat moment gebruikte hoeveelheden als planningssnapshot. Een medewerker kiest bewust wanneer een receptwijziging op een bestaande planning wordt toegepast.

### 2.2 Van planning naar bestellijst

De app verzamelt de ingrediënten van de maaltijden die binnen een bestelronde vallen. De benodigde hoeveelheden van hetzelfde canonieke ingrediënt worden samengevoegd, rekening houdend met de geplande porties en eventuele afwijkingen.

Daarna:
1. wordt het ingrediënt gekoppeld aan een geschikt leveranciersproduct;
2. wordt de benodigde hoeveelheid omgerekend naar de inhoud van de verpakking;
3. wordt het benodigde aantal hele verpakkingen naar boven afgerond;
4. wordt een kostenindicatie berekend op basis van de actuele productprijs;
5. verschijnt een controleerbaar bestelvoorstel.

De medewerker controleert en bevestigt de bestellijst. De app plaatst in deze fase niet zelfstandig een bestelling bij de leverancier.

### 2.3 Tools en conversies

De Tools gebruiken dezelfde eenheden- en conversielogica als recepten en inkopen. De eerste catalogus kan bestaan uit:
- gewone rekenmachine;
- porties en hoeveelheden;
- rijst-, pasta- en aardappelcalculator;
- gewichtsomzettingen, waaronder ounce naar gram en kilogram;
- volumeomzettingen, waaronder liter, milliliter en cups;
- ingrediëntspecifieke cups-naar-gramconversies.

Belangrijk onderscheid:
- Een gewicht-ounce (oz) is niet hetzelfde als een fluid ounce (fl oz).
- Een cup is een volume-eenheid, geen gewicht.
- Een cup naar gram kan daarom niet met één universele factor worden omgerekend. De uitkomst hangt af van het ingrediënt en soms van de bereidingsvorm of de manier van vullen.
- De app vraagt zo nodig welk type cup bedoeld wordt, bijvoorbeeld US cup of metric cup.

## 3. Gegevensdomeinen

### A. Eenheden en ingrediënten

**measurement_units**
- Eenheidscode, naam en symbool.
- Dimensie: massa, volume, aantal of portie.
- Factor naar de basiseenheid binnen die dimensie.
- Voorbeelden: g, kg, oz, ml, l, US cup, metric cup en stuk.

**unit_conversions**
- Vaste omzettingen tussen eenheden van dezelfde dimensie.
- Bijvoorbeeld kg naar g en ounce naar gram.
- Geen vaste volume-naar-gewichtconversie.

**ingredients**
- Eén canonieke registratie per grondstof, bijvoorbeeld basmatirijst, bloem, aardappel of kipdij.
- Naam, categorie, standaard-basiseenheid en actieve status.
- Eventueel later: allergenen, dieetlabels, bereidingsvormen en opslaginformatie.

**ingredient_conversions**
- Ingrediëntspecifieke omzettingen tussen eenheden van verschillende dimensies.
- Van toepassing op bijvoorbeeld cups bloem naar gram bloem of cups droge rijst naar gram droge rijst.
- Bevat de bronhoeveelheid, bron-eenheid, doelhoeveelheid, doel-eenheid, context/toelichting en de herkomst van de waarde.
- Een geschatte conversie wordt herkenbaar als schatting getoond; ze wordt niet als exacte natuurkundige omzetting gepresenteerd.

### B. Recepten

**recipes**
- Receptidentiteit, naam, categorie, beschrijving en actieve status.

**recipe_versions**
- Versienummer, basisopbrengst, opbrengsteenheid, bereidingsstappen en notities.
- Een gepubliceerde versie wordt niet achteraf aangepast; wijzigingen maken een nieuwe versie.

**recipe_ingredients**
- Receptversie, ingrediënt, hoeveelheid, eenheid, volgorde en bereidingsnotitie.
- Optioneel: verlies-/schoonmaakpercentage, optioneel ingrediënt en een expliciete groep/variant.
- De rekenmotor schaalt deze regels naar het gewenste aantal porties.

Receptvarianten voor de reguliere en aparte maaltijd moeten expliciet aan een recept of receptversie gekoppeld kunnen worden. De bestaande tekstvelden voor een regulier en apart menu kunnen tijdens een overgang nog blijven bestaan, maar zijn niet voldoende als definitief receptmodel.

### C. Leveranciers en producten

**suppliers**
- Leverancier, naam en actieve status.

**supplier_products**
- Leveranciersproduct, artikelcode, productnaam, verpakkingsinhoud, verpakkingseenheid, prijs in gehele minor currency units (voor EUR: eurocenten), valutacode en actieve status.
- Prijzen worden niet als binaire floating-point eurobedragen opgeslagen. De UI formatteert de minor units naar de juiste valutaweergave.
- Prijs en verpakkingsinhoud worden niet als vaste eigenschap van het ingrediënt opgeslagen: leveranciers kunnen meerdere producten en verpakkingen voor hetzelfde ingrediënt aanbieden.

**ingredient_supplier_products**
- Koppelt een canoniek ingrediënt aan één of meer leveranciersproducten.
- Bevat de voorkeurskeuze en zo nodig een productspecifieke omzetting naar de basiseenheid van het ingrediënt.
- Zo kan bijvoorbeeld hetzelfde ingrediënt bij verschillende leveranciers of in verschillende verpakkingsgroottes worden ingekocht.

### D. Planning en productie

**planning_periods**
- Seizoen of planningsperiode met begin, einde en status.

**daily_plans**
- Datum, maaltijdtype, notities en dagstatus.
- De dag blijft de operationele eenheid voor de keuken.

**planned_dishes**
- Eén of meer gerechten op een dag, bijvoorbeeld reguliere maaltijd, aparte maaltijd, bijgerecht of dessert.
- Geselecteerde receptversie (optioneel voor een vrij ingevoerd gerecht), verwacht aantal porties, eventuele productiemarge, berekend productieaantal, naam-/receptsnapshot en status.
- Verwachte porties en marge blijven afzonderlijke waarden; het productieaantal is de uitkomst van de rekenmotor. Zo wordt een marge niet aangezien voor extra bezoekers of dubbel bij de inkoop opgeteld.

**planned_dish_ingredients**
- De voor deze geplande maaltijd berekende hoeveelheden per ingrediënt, gebaseerd op het productieaantal.
- Verwijst waar mogelijk naar de gebruikte receptregel, maar bewaart ook de concrete hoeveelheid en eenheid van deze planning.
- Handmatige aanpassingen zijn expliciet gemarkeerd; de oorspronkelijke berekende hoeveelheid blijft inzichtelijk.
- De rekenmotor verwerkt de marge precies één keer via het productieaantal; de ingrediënt- en bestelhoeveelheden tellen die marge niet nogmaals op.

**prep_tasks**
- Mise-en-place-taken gekoppeld aan een dag en waar zinvol aan een specifiek gerecht.
- Afvinkstatus en volgorde.

Dit model vervangt op termijn het huidige patroon waarin ingrediënten direct als losse dagregels worden opgeslagen met een gram-per-persoonwaarde. Het maakt duidelijk verschil tussen een ingrediënt in de catalogus, een ingrediënt in een recept en de benodigde hoeveelheid voor een concrete productiedag.

### E. Keukenafspraken en rekenprofielen

**kitchen_rule_sets**
- Een benoemde set keukenafspraken, gekoppeld aan een planningsperiode of geldigheidsperiode.
- Wijzigingen in normen zijn traceerbaar; oude berekeningen blijven te verklaren.

**service_profiles**
- Leg per groep de verwachte porties en eventuele productiemarge afzonderlijk vast, inclusief scenario's zoals koude dagen.
- Een marge kan een vast aantal porties of een percentage zijn. De toepasselijke regel en eventuele dagafwijking zijn expliciete configuratie, geen verborgen code.
- De rekenmotor berekent hieruit het productieaantal. Dat productieaantal wordt gebruikt voor receptopschaling en inkoop; de verwachte porties en marge blijven daarnaast zichtbaar.
- **Bevestigde invoer voor de werkweek 28 december 2026 t/m 1 januari 2027:** regulier 75 verwachte porties + 7 porties marge = 82 reguliere productieporties; aparte groep 28 porties; totaal 110 te bereiden porties. De marge geldt in deze afspraak voor de reguliere groep.
- Andere profielen, waaronder het koude-dagprofiel en de zaterdagafwijking, blijven afzonderlijke instellingen en moeten los van deze weekbevestiging worden gevalideerd.

**portion_profiles** en **portion_profile_components**
- Serveerrichtlijnen zoals eiwitcomponent, groente en zetmeel, met hoeveelheid en eenheid per persoon.
- Dit zijn richtlijnen en niet automatisch de exacte recept- of inkoophoeveelheden.
- Een vegetarische maaltijd mag bijvoorbeeld een andere eiwitbron hebben; de rekenmotor leidt geen product af uit alleen het woord 'eiwit'.

**supplier_order_schedules**
- Besteldag, verwachte leverdag en het datumbereik dat die levering moet dekken.
- Cut-off tijden, feestdagafwijkingen en bijzondere levervensters kunnen later als uitzonderingen worden toegevoegd.
- De huidige Sligro-cyclus (zondag → maandag, maandag → dinsdag/woensdag, woensdag → donderdag t/m zondag) wordt als configureerbare werkafspraak opgeslagen en niet hard gecodeerd.

### F. Bestelrondes

**order_rounds**
- Leverancier, besteldatum, verwachte leverdatum, dekkingsperiode en status (concept, gecontroleerd, besteld, ontvangen of geannuleerd).

**order_round_items**
- Geselecteerd leveranciersproduct, benodigde hoeveelheid, verpakkingsaantal, prijs in minor units en berekende kosten in minor units.
- Bewaart een snapshot van productnaam, verpakking, valuta en prijs op het moment van het bestelvoorstel/bevestiging.
- Herkomst naar de betreffende planning/ingrediënten blijft waar mogelijk navolgbaar.

Een latere prijswijziging bij de leverancier mag een eerder bevestigde bestelronde niet achteraf veranderen.

## 4. Centrale rekenmotor

De rekenmotor komt in een zelfstandige TypeScript-domeinlaag, los van React, Worker-handlers en D1-query's. De eerste functies zijn:

1. **ServingsResolver:** bepaalt per groep de verwachte porties, toepasselijke marge en het productieaantal op basis van de gekozen serviceprofielinstellingen, weekdag en eventueel een expliciet gekozen scenario. De uitkomst houdt deze drie waarden afzonderlijk bij.
2. **RecipeScaler:** schaalt receptregels op basis van de basisopbrengst en gewenste porties.
3. **UnitConverter:** converteert binnen dezelfde dimensie via vaste basiseenheden en tussen volume en massa alleen met een passende ingrediëntspecifieke conversie.
4. **IngredientAggregator:** voegt benodigde hoeveelheden van hetzelfde canonieke ingrediënt samen over de geselecteerde kookdagen.
5. **ProductMatcher:** stelt beschikbare leveranciersproducten voor op basis van de ingrediëntkoppeling.
6. **PackageCalculator:** rekent benodigde hele verpakkingen uit en toont eventuele overschotten.
7. **CostCalculator:** berekent zowel verbruikskosten als daadwerkelijke verpakkings-/bestelkosten. Geldbedragen worden intern in gehele minor units berekend om afrondingsfouten met floating-point eurobedragen te voorkomen.
8. **OrderRoundBuilder:** groepeert ingrediënten en producten binnen een geconfigureerde bestelronde.

Iedere functie krijgt expliciete invoer en levert een controleerbaar resultaat terug. Bijvoorbeeld: benodigde hoeveelheid, invoernormen, gebruikte conversie, afrondingsregel, prijsbron en eventuele waarschuwingen.

We gebruiken geen `eval()`, verborgen spreadsheetformules of SQL-triggers voor deze bedrijfsberekeningen. De functies krijgen tests voor normale gevallen, afronding, lege waarden, nul porties, ontbrekende conversies en grensgevallen.

## 5. Veilig automatiseren

Automatisering doet voorstellen, maar mag geen onverwachte wijzigingen veroorzaken.

- Een berekening wijzigt een recept of planning niet automatisch.
- Een nieuw recept kan pas na expliciet opslaan in de bibliotheek worden gebruikt.
- Een receptupdate wijzigt bestaande geplande gerechten niet zonder een expliciete actie.
- Een bestellijst wordt eerst als concept getoond.
- Een medewerker controleert aantallen, producten, verpakkingen en kosten voordat de ronde als besteld wordt gemarkeerd.
- Handmatige afwijkingen blijven zichtbaar naast de oorspronkelijke berekening.
- Als een product, eenheid of conversie ontbreekt, toont de app dat duidelijk in plaats van een getal te verzinnen.

## 6. Voorbeeld van de volledige keten

Een geplande maaltijd gebruikt een recept voor 10 porties. De medewerker plant 110 productieporties: 82 regulier (75 verwacht + 7 marge) en 28 apart.

1. De RecipeScaler schaalt alle receptingrediënten met factor 11.
2. De UnitConverter zet waar nodig hoeveelheden om naar de canonieke inkoopeenheid.
3. De bestellijst verzamelt dezelfde ingrediënten over de maaltijden binnen het levervenster.
4. De ProductMatcher kiest een gekoppeld Sligro-product, of vraagt om een keuze.
5. De PackageCalculator rekent de benodigde verpakkingen naar boven af.
6. De CostCalculator toont het geschatte bedrag en eventueel het verschil tussen verbruik en aangekochte voorraad.
7. De medewerker controleert het bestelconcept en bevestigt het.

Een voorbeeld: bij 110 te bereiden porties (82 regulier inclusief 7 marge en 28 apart) en een ingestelde rijstnorm van 66,7 g per portie is circa 7,34 kg droge rijst nodig als beide groepen hetzelfde rijstgerecht eten. Bij een gekozen verpakking van 5 kg adviseert de app twee zakken. De gebruikte norm, productkeuze en verpakking blijven zichtbaar en aanpasbaar.

## 7. Relatie met het huidige prototype

De bestaande D1-schema-PR #34 is een technische fundering voor gedeelde opslag, authenticatie en revisiecontrole. Het schema is nog niet het definitieve gegevensmodel voor recepten, producten en bestellingen.

Belangrijke schema-aanpassing voor de volgende fase:
- De huidige tabel `ingredients` in PR #34 bevat feitelijk daggebonden ingevoerde ingrediënten. In het definitieve model wordt `ingredients` de canonieke grondstoffencatalogus.
- Dag- of receptgebonden hoeveelheden komen in aparte koppel-/hoeveelhedentabellen, zoals `recipe_ingredients` en `planned_dish_ingredients`.
- De huidige generieke `menu_templates`-tabel is geen vervanging voor een versieerbare receptenbibliotheek.
- Voer de remote D1-migratie niet uit voordat dit model en de bijbehorende migraties zijn vastgesteld.
- De bestaande Pages/localStorage-planning en browsergegevens blijven intact tot een gecontroleerde migratie en vergelijking zijn afgerond.

De D1-database blijft exclusief voor de Regenbooggroep Keukenplanner. Een eventuele gemeenschappelijke rekenbibliotheek met Buurtboerderij mag later alleen pure functies delen; databases, accounts, PINs, sessies en operationele gegevens blijven gescheiden.

## 8. Retentie, archivering en herstel

De bestaande wens om operationele daggegevens na 30 dagen te verwijderen moet vóór implementatie nader worden uitgewerkt.

- Een opruimtaak mag nooit de ingrediënten-, recepten-, eenheden-, leveranciers- of productcatalogus verwijderen.
- Receptversies die door een geplande maaltijd of bestelling worden gebruikt, moeten herleidbaar blijven.
- Bestelrondes en prijs-/productmomentopnamen hebben mogelijk een andere bewaartermijn dan dagelijkse werknotities.
- Archiveren en kopiëren van planningsperioden moet gescheiden zijn van automatische verwijdering.
- Geen HACCP- of voedselveiligheidsregistraties aan deze operationele planner toevoegen.

De bewaartermijn van bestelgeschiedenis en gearchiveerde planningen is een expliciet beleidsbesluit en wordt niet stilzwijgend uit de huidige 30-dagenregel afgeleid.

## 9. Voorgestelde implementatievolgorde

1. **Keukenregels bevestigen:** porties, groepen, zaterdag, vorst, menuvarianten en bestelcyclus.
2. **Eenheden en ingrediënten vastleggen:** basiseenheden, conversies en ingrediëntcategorieën.
3. **Rekenmotor bouwen en testen:** porties, receptopschaling, conversies, aggregatie en verpakkingsafronding.
4. **Recepten- en productcatalogus bouwen:** versieerbare recepten, leveranciersproducten, inhoud en prijzen.
5. **Nieuwe weekworkflow ontwerpen:** dagmenu's, receptkeuze, productiehoeveelheden, mise-en-place.
6. **Bestelrondes implementeren:** automatische aggregatie, verpakkingen, kosten en bevestiging.
7. **Tools bouwen op dezelfde rekenmotor:** rijst, pasta, aardappelen, hoeveelheden en eenheden.
8. **D1-schema en migratie definitief maken:** pas nadat de echte workflow en rekentests kloppen.
9. **Gecontroleerde gegevensmigratie en multi-device tests:** geen productieomschakeling voordat volledigheid en conflictafhandeling zijn gecontroleerd.

## 10. Te bevestigen vóór het definitieve schema

Dit voorstel maakt de structuur en techniek concreet, maar doet geen alsof alle keukenafspraken al vaststaan. Voor implementatie moeten we met de keuken verifiëren:

- Welke portie- en bezettingsprofielen gelden op welke dagen en bij welke omstandigheden?
- Wat betekenen 'regulier' en 'apart' operationeel, en welke maaltijdvarianten zijn nodig?
- Welke eenheden en verpakkingen worden in de praktijk bij recepten en bestellingen gebruikt?
- Welke leveranciers, producten en Sligro-artikelnummers gebruiken we echt?
- Welke bestelrondes, cut-off tijden en uitzonderingen gelden?
- Welke historische planning en bestelgegevens moeten worden bewaard?

Dit document is het functionele en technische voorstel waarop we de definitieve D1-migratie, TypeScript-modellen en tests gaan baseren. Het wijzigt op zichzelf geen live data, geen productiehosting en geen bestaande browserplanning.
