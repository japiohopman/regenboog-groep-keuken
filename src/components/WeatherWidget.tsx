import { useCallback, useEffect, useState } from "react";

type NumericValue = number | string;
interface LiveWeather {
  plaats?: string; time?: string; temp?: NumericValue; gtemp?: NumericValue;
  samenv?: string; windr?: string; windkmh?: NumericValue; windbft?: NumericValue;
  alarm?: number | string; lkop?: string; ltekst?: string; wrschklr?: string; image?: string;
}
interface DailyForecast {
  dag: string; image?: string; min_temp?: NumericValue; max_temp?: NumericValue;
  windbft?: NumericValue; neersl_perc_dag?: NumericValue;
}
interface WeatherQuota { max_verz?: NumericValue; rest_verz?: NumericValue; }
interface WeatherResponse {
  liveweer?: LiveWeather[];
  wk_verw?: DailyForecast[];
  api?: WeatherQuota[];
}
interface WeatherCache { savedAt: number; data: WeatherResponse; }
type WeatherStatus = "loading" | "ready" | "error" | "missing-key" | "cooldown";

const API_ENDPOINT = "https://weerlive.nl/api/weerlive_api_v2.php";
// Een succesvolle respons blijft een uur bruikbaar. Ook mislukte pogingen krijgen
// een uur cooldown, zodat een kapotte sleutel of netwerkfout geen retry-lus vormt.
const CACHE_DURATION = 60 * 60 * 1000;
const MIN_REQUEST_GAP = CACHE_DURATION;
const inFlightRequests = new Map<string, Promise<WeatherResponse>>();
const lastAttemptByKey = new Map<string, number>();

function iconFor(code?: string): string {
  const icons: Record<string, string> = {
    zonnig: "clear-day", bliksem: "thunderstorms", regen: "rain", buien: "rain",
    hagel: "hail", mist: "fog", sneeuw: "snow", bewolkt: "overcast",
    lichtbewolkt: "partly-cloudy-day", halfbewolkt: "partly-cloudy-day",
    halfbewolkt_regen: "partly-cloudy-day-rain", zwaarbewolkt: "overcast",
    nachtmist: "fog", helderenacht: "clear-night", nachtbewolkt: "overcast-night",
  };
  return icons[(code ?? "").toLowerCase()] ?? "cloudy";
}
function iconUrl(code?: string): string {
  return `https://cdn.meteocons.com/latest/svg/fill/${iconFor(code)}.svg`;
}
function formatDay(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric" });
}
function readCache(key: string): WeatherCache | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherCache;
    if (!parsed?.data?.liveweer?.length || !Number.isFinite(parsed.savedAt)) return null;
    return parsed;
  } catch { return null; }
}
function storeCache(key: string, data: WeatherResponse): WeatherCache {
  const cache: WeatherCache = { savedAt: Date.now(), data };
  try { localStorage.setItem(key, JSON.stringify(cache)); } catch { /* browseropslag is optioneel */ }
  return cache;
}
function requestWeatherOnce(apiKey: string, location: string, cacheKey: string): Promise<WeatherResponse> {
  const pending = inFlightRequests.get(cacheKey);
  if (pending) return pending;

  const request = requestWeather(apiKey, location).finally(() => {
    if (inFlightRequests.get(cacheKey) === request) inFlightRequests.delete(cacheKey);
  });
  inFlightRequests.set(cacheKey, request);
  return request;
}
function requestWeather(apiKey: string, location: string): Promise<WeatherResponse> {
  return new Promise((resolve, reject) => {
    const callbackName = `weerliveCallback_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const callbackHost = window as unknown as Record<string, unknown>;
    const script = document.createElement("script");
    const url = new URL(API_ENDPOINT);
    url.searchParams.set("key", apiKey);
    url.searchParams.set("locatie", location);
    url.searchParams.set("callback", callbackName);
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      script.remove();
      delete callbackHost[callbackName];
    };
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("De weerdienst reageert niet. Probeer het later opnieuw."));
    }, 15000);
    callbackHost[callbackName] = (payload: WeatherResponse) => {
      cleanup();
      if (!payload?.liveweer?.length) {
        reject(new Error("Weerlive gaf geen actuele weergegevens terug."));
        return;
      }
      resolve(payload);
    };
    script.async = true;
    script.src = url.toString();
    script.onerror = () => {
      cleanup();
      reject(new Error("De verbinding met Weerlive is mislukt."));
    };
    document.head.appendChild(script);
  });
}

export default function WeatherWidget() {
  const apiKey = (import.meta.env.VITE_WEERLIVE_API_KEY ?? "").trim();
  const location = (import.meta.env.VITE_WEERLIVE_LOCATION ?? "Amsterdam").trim() || "Amsterdam";
  const cacheKey = `regenbooggroep-weather-${location.toLowerCase()}`;
  const lastRequestKey = `${cacheKey}-last-request`;
  const initialCache = readCache(cacheKey);
  const [weather, setWeather] = useState<WeatherResponse | null>(initialCache?.data ?? null);
  const [savedAt, setSavedAt] = useState<number | null>(initialCache?.savedAt ?? null);
  const [status, setStatus] = useState<WeatherStatus>(apiKey ? "loading" : "missing-key");
  const [error, setError] = useState("");

  const refresh = useCallback(async (force = false) => {
    if (!apiKey) { setStatus("missing-key"); return; }

    const cached = readCache(cacheKey);
    const now = Date.now();

    // Gebruik de lokale uurcache standaard. Alleen de handmatige knop mag
    // een verse cache negeren, maar ook dan blijft de uurcooldown gelden.
    if (!force && cached && now - cached.savedAt < CACHE_DURATION) {
      setWeather(cached.data);
      setSavedAt(cached.savedAt);
      setStatus("ready");
      setError("");
      return;
    }

    // React StrictMode en meerdere componentinstanties delen dezelfde aanvraag.
    const pending = inFlightRequests.get(cacheKey);
    if (pending) {
      setStatus("loading");
      setError("");
      try {
        const result = await pending;
        const nextCache = storeCache(cacheKey, result);
        setWeather(result);
        setSavedAt(nextCache.savedAt);
        setStatus("ready");
      } catch (requestError) {
        setStatus("error");
        setError(requestError instanceof Error ? requestError.message : "Het weer kon niet worden opgehaald.");
      }
      return;
    }

    // De laatste poging wordt óók na een fout onthouden. Herladen, opnieuw
    // openen of herhaald klikken veroorzaakt daardoor geen nieuwe API-call.
    let lastRequest = lastAttemptByKey.get(cacheKey) ?? 0;
    try {
      lastRequest = Math.max(lastRequest, Number(localStorage.getItem(lastRequestKey) ?? 0));
    } catch { /* geheugenbeveiliging blijft actief als localStorage uitstaat */ }

    const elapsed = now - lastRequest;
    if (lastRequest > 0 && elapsed < MIN_REQUEST_GAP) {
      if (cached) {
        setWeather(cached.data);
        setSavedAt(cached.savedAt);
      }
      const minutes = Math.max(1, Math.ceil((MIN_REQUEST_GAP - elapsed) / 60000));
      setStatus("cooldown");
      setError(`Om onnodige API-aanvragen te voorkomen wordt maximaal één keer per uur ververst. Probeer over circa ${minutes} min opnieuw.`);
      return;
    }

    setStatus("loading");
    setError("");
    lastAttemptByKey.set(cacheKey, now);
    try { localStorage.setItem(lastRequestKey, String(now)); } catch { /* optioneel */ }

    try {
      const result = await requestWeatherOnce(apiKey, location, cacheKey);
      const nextCache = storeCache(cacheKey, result);
      setWeather(result);
      setSavedAt(nextCache.savedAt);
      setStatus("ready");
    } catch (requestError) {
      setStatus("error");
      setError(requestError instanceof Error ? requestError.message : "Het weer kon niet worden opgehaald.");
    }
  }, [apiKey, cacheKey, lastRequestKey, location]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(true), CACHE_DURATION);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const live = weather?.liveweer?.[0];
  const forecasts = weather?.wk_verw ?? [];
  const frostDays = forecasts.filter((day) => Number(day.min_temp) <= 0);

  return (
    <section className="weather-panel" aria-label={`Weerbericht ${location}`}>
      <div className="weather-panel-head">
        <div><p className="eyebrow">WEER IN DE GATEN HOUDEN</p><h3>{location}</h3></div>
        <div className="weather-panel-actions">
          <span className="weather-updated">
            {savedAt ? `Bijgewerkt ${new Date(savedAt).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}` : "KNMI-weerbericht"}
          </span>
          <button className="weather-refresh" type="button" onClick={() => void refresh(true)} disabled={status === "loading" || status === "missing-key" || status === "cooldown"}>
            ↻ <span>Vernieuwen</span>
          </button>
        </div>
      </div>

      {status === "missing-key" && (
        <div className="weather-message">
          <strong>Weer-API nog niet gekoppeld</strong>
          <p>Voor lokaal gebruik staat de sleutel in .env.local. Voor GitHub Pages moet dezelfde sleutel als Actions-secret VITE_WEERLIVE_API_KEY of WEERLIVE_API_KEY zijn ingesteld. De huidige publicatie heeft geen sleutel ontvangen.</p>
        </div>
      )}
      {status === "error" && (
        <div className="weather-message weather-message-error">
          <strong>Weerbericht tijdelijk niet beschikbaar</strong>
          <p>{error}{live ? " De laatst opgehaalde gegevens blijven hieronder zichtbaar." : ""}</p>
        </div>
      )}
      {status === "cooldown" && (
        <div className="weather-message">
          <strong>{live ? "We tonen de laatst bekende meting" : "Even geen nieuw weerverzoek"}</strong>
          <p>{error}{live ? " De gegevens worden vanzelf bijgewerkt zodra de uurcache verloopt." : ""}</p>
        </div>
      )}
      {!live && status === "loading" && <div className="weather-loading" role="status">Weer in {location} ophalen…</div>}

      {live && (
        <>
          <div className="weather-current">
            <img className="weather-main-icon" src={iconUrl(live.image)} alt={live.samenv ?? "Actueel weer"} />
            <div className="weather-current-copy">
              <strong className="weather-temperature">{Math.round(Number(live.temp))}°</strong>
              <span>{live.samenv ?? "Actueel weer"}</span>
              <small>Gevoelstemperatuur {Math.round(Number(live.gtemp))}°C</small>
            </div>
            <div className="weather-current-stats">
              <div><span>Wind</span><strong>{live.windr ?? "—"} · {live.windkmh ?? "—"} km/u</strong></div>
              <div><span>Windkracht</span><strong>{live.windbft ?? "—"} Bft</strong></div>
            </div>
          </div>

          {frostDays.length > 0 && (
            <div className="weather-frost-note">
              <span aria-hidden="true">❄</span>
              <div><strong>Vorst in de verwachting</strong><small>
                {frostDays.map((day) => `${formatDay(day.dag)}: ${Math.round(Number(day.min_temp))}°C`).join(" · ")}
              </small></div>
            </div>
          )}

          <div className="weather-alert">
            <span className={Number(live.alarm) === 1 ? "weather-alert-dot warning" : "weather-alert-dot"} />
            <div>
              <strong>{Number(live.alarm) === 1 ? (live.lkop || "KNMI-waarschuwing actief") : "Geen actieve KNMI-waarschuwing"}</strong>
              {Number(live.alarm) === 1 && live.ltekst && live.ltekst !== "-" && <small>{live.ltekst}</small>}
            </div>
          </div>

          <div className="weather-forecast">
            {forecasts.slice(0, 5).map((day) => (
              <div className="weather-forecast-day" key={day.dag}>
                <span>{formatDay(day.dag)}</span>
                <img src={iconUrl(day.image)} alt="" loading="lazy" />
                <strong>{Math.round(Number(day.max_temp))}° <small>{Math.round(Number(day.min_temp))}°</small></strong>
                <small className="weather-rain">Regen {day.neersl_perc_dag ?? 0}%</small>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="weather-credit">
        Weergegevens via <a href="https://weerlive.nl/delen.php" target="_blank" rel="noreferrer">Weerlive.nl</a> · Iconen <a href="https://github.com/basmilius/meteocons" target="_blank" rel="noreferrer">Meteocons</a>
        {weather?.api?.[0]?.rest_verz !== undefined && weather.api[0].max_verz !== undefined && (
          <span> · {weather.api[0].rest_verz} van {weather.api[0].max_verz} aanvragen over vandaag</span>
        )}
      </div>
    </section>
  );
}
