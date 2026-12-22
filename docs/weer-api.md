# Weer in de keukenplanner

De dashboardkaart gebruikt de Weerlive KNMI API v2 voor de actuele meting en de 5-daagse verwachting.

## Configuratie

- Lokaal: kopieer .env.example naar .env.local en vul VITE_WEERLIVE_API_KEY in.
- GitHub Pages: stel repository secret WEERLIVE_API_KEY in via Settings → Secrets and variables → Actions. De Pages-workflow geeft deze waarde door aan Vite tijdens de build.
- Locatie: VITE_WEERLIVE_LOCATION, standaard Amsterdam.

De sleutel is niet opgenomen in Git. Let op: een VITE_-variabele wordt in de openbare JavaScript-build opgenomen en is dus zichtbaar voor bezoekers. Weerlive documenteert direct JavaScript-gebruik met JSONP. Gebruik de sleutel alleen voor deze koppeling en houd de quota in de gaten.

## Aanvragen en caching

De widget ververst automatisch één keer per uur en bewaart de laatste succesvolle respons in localStorage. Handmatig verversen heeft een minimale tussenpoos van vijf minuten. Hiermee beperken we onnodige aanvragen; Weerlive hanteert maximaal 300 aanvragen per dag.

De API levert:
- liveweer: actuele temperatuur, gevoelstemperatuur, wind en KNMI-waarschuwing.
- wk_verw: de komende vijf dagen met minimum-/maximumtemperatuur en neerslagkans.

Als de minimumtemperatuur in de vijfdaagse verwachting 0°C of lager is, toont de widget een vorstsignaal. Dit is een praktische signalering, geen vervanging voor de officiële KNMI-waarschuwingen.

## Herkomst en beeldrechten

- Weergegevens: [Weerlive.nl / KNMI API v2](https://weerlive.nl/delen.php). Weerlive vraagt om een kleine bronvermelding/link terug; die staat onder de kaart.
- Weericonen: [Meteocons](https://github.com/basmilius/meteocons), MIT-licentie. De iconen worden vanaf de officiële Meteocons-CDN geladen.
