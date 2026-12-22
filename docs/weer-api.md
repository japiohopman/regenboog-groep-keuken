# Weer in de keukenplanner

De dashboardkaart gebruikt de Weerlive KNMI API v2 voor de actuele meting en de 5-daagse verwachting.

## Configuratie

- Lokaal: kopieer `.env.example` naar `.env.local`. De fetchscript leest `VITE_WEERLIVE_API_KEY` en `VITE_WEERLIVE_LOCATION` uit dat bestand.
- GitHub Pages: stel een Actions-secret in met bij voorkeur de naam `VITE_WEERLIVE_API_KEY`. De workflow accepteert voor bestaande configuraties ook `WEERLIVE_API_KEY`. Voeg het secret toe bij Settings → Secrets and variables → Actions of aan de `github-pages` environment.
- De sleutel wordt alleen tijdens de GitHub Actions-fetch gebruikt. Hij wordt niet als `VITE_*` in de openbare JavaScript-bundel opgenomen.
- Locatie: `VITE_WEERLIVE_LOCATION`, standaard Amsterdam.

## Eén gedeelde aanvraag per uur

GitHub Actions haalt het weer centraal op, maximaal één keer per uur voor alle bezoekers samen. De workflow draait op het hele uur plus 17 minuten. Bij extra commits of handmatige publicaties binnen dat uur hergebruikt de workflow dezelfde Actions-cache en wordt Weerlive niet opnieuw aangeroepen.

De respons wordt als `public/weather.json` in de Pages-build opgenomen. De browser leest alleen dat kleine statische bestand; pagina herladen, meerdere tabbladen of verschillende bezoekers veroorzaken dus geen nieuwe Weerlive-aanvragen. De knop Vernieuwen haalt alleen de laatst gepubliceerde snapshot op.

De lokale ontwikkelserver voert eerst `npm run weather:fetch` uit. Het fetchscript gebruikt dezelfde uurcache onder `.weather-cache/`; een mislukte aanvraag wordt ook onthouden zodat er geen retry-lus ontstaat. Bij een tijdelijke storing blijft een eerdere succesvolle meting maximaal zes uur beschikbaar.

Weerlive hanteert maximaal 300 dataverzoeken per dag. Met de centrale uurcache blijft het normale verbruik rond 24 verzoeken per dag, plus een eventuele eerste testaanvraag wanneer er nog geen cache bestaat. Als Weerlive `rest_verz` op nul zet, stopt het script met verdere aanvragen tot de volgende kalenderdag in de tijdzone Europe/Amsterdam.

## Gegevens en signaleringen

De API levert:
- `liveweer`: actuele temperatuur, gevoelstemperatuur, wind en KNMI-waarschuwing.
- `wk_verw`: de komende vijf dagen met minimum-/maximumtemperatuur en neerslagkans.
- `api`: de resterende en maximale dagverzoeken; de widget toont die statistiek als Weerlive die meestuurt.

Als de minimumtemperatuur in de vijfdaagse verwachting 0°C of lager is, toont de widget een vorstsignaal. Dit is een praktische signalering, geen vervanging voor de officiële KNMI-waarschuwingen.

## Herkomst en beeldrechten

- Weergegevens: [Weerlive.nl / KNMI API v2](https://weerlive.nl/delen.php). Weerlive vraagt om een kleine bronvermelding/link terug; die staat onder de kaart.
- Weericonen: [Meteocons](https://github.com/basmilius/meteocons), MIT-licentie. De iconen worden vanaf de officiële Meteocons-CDN geladen.
