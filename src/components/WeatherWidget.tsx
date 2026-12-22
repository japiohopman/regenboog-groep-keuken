import { useCallback, useEffect, useState } from "react";

type NumericValue = number | string;
interface LiveWeather {
  plaats?: string;
  time?: string;
  temp?: NumericValue;
  gtemp?: NumericValue;
  samenv?: string;
  windr?: string;
  windkmh?: NumericValue;
  windbft?: NumericValue;
  alarm?: number | string;
  lkop?: string;
  ltekst?: string;
  wrschklr?: string;
  image?: string;
}
interface DailyForecast {
  dag: string;
  image?: string;
  min_temp?: NumericValue;
  max_temp?: NumericValue;
  windbft?: NumericValue;
  neersl_perc_dag?: NumericValue;
}
interface WeatherQuota {
  max_verz?: NumericValue;
  rest_verz?: NumericValue;
}
interface WeatherResponse {
  liveweer?: LiveWeather[];
  wk_verw?: DailyForecast[];
  api?: WeatherQuota[];
}
type PublishedStatus = "ok" | "stale" | "quota-exhausted" | "missing-key" | "error";
interface PublishedWeather {
  status: PublishedStatus;
  generatedAt: string | null;
  lastAttemptAt: string | null;
  location: string;
  data: WeatherResponse | null;
  error?: string;
}
interface ClientCache {
  savedAt: number;
  snapshot: PublishedWeather;
}
type WeatherStatus = "loading" | "ready" | "stale" | "quota-exhausted" | "error" | "missing-key";

const CLIENT_CACHE_DURATION = 5 * 60 * 1000;
const inFlightSnapshots = new Map<string, Promise<PublishedWeather>>();

function iconFor(code?: string): string {
  const icons: Record<string, string> = {
    zonnig: "clear-day",
    bliksem: "thunderstorms",
    regen: "rain",
    buien: "rain",
    hagel: "hail",
    mist: "fog",
    sneeuw: "snow",
    bewolkt: "overcast",
    lichtbewolkt: "partly-cloudy-day",
    halfbewolkt: "partly-cloudy-day",
    halfbewolkt_regen: "partly-cloudy-day-rain",
    zwaarbewolkt: "overcast",
    nachtmist: "fog",
    helderenacht: "clear-night",
    nachtbewolkt: "overcast-night",
  };
  return icons[(code ?? "").toLowerCase()] ?? "cloudy";
}

function iconUrl(code?: string): string {
  return `https://cdn.meteocons.com/latest/svg/fill/${iconFor(code)}.svg`;
}

function formatDay(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("nl-NL", {
    weekday: "short",
    day: "numeric",
  });
}

function formatTime(value: string | null | undefined): string {
  if (!value) return "Nog niet bijgewerkt";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Nog niet bijgewerkt";
  return date.toLocaleString("nl-NL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function readClientCache(key: string): ClientCache | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ClientCache;
    if (!Number.isFinite(parsed?.savedAt) || !parsed?.snapshot) return null;
    return parsed;
  } catch {
    return null;
  }
}

function storeClientCache(key: string, snapshot: PublishedWeather): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), snapshot } satisfies ClientCache),
    );
  } catch {
    // De gepubliceerde JSON blijft ook zonder localStorage beschikbaar.
  }
}

function requestPublishedSnapshot(
  cacheKey: string,
  location: string,
): Promise<PublishedWeather> {
  const pending = inFlightSnapshots.get(cacheKey);
  if (pending) return pending;

  const url = `${import.meta.env.BASE_URL}weather.json`;
  const request = fetch(url, { cache: "no-store" }).then(async (response) => {
    if (!response.ok) {
      throw new Error("De gepubliceerde weergegevens zijn nog niet beschikbaar.");
    }
    const snapshot = (await response.json()) as PublishedWeather;
    if (snapshot.location?.toLowerCase() !== location.toLowerCase()) {
      throw new Error("De weergegevens horen bij een andere locatie.");
    }
    return snapshot;
  }).finally(() => {
    if (inFlightSnapshots.get(cacheKey) === request) {
      inFlightSnapshots.delete(cacheKey);
    }
  });

  inFlightSnapshots.set(cacheKey, request);
  return request;
}

export default function WeatherWidget() {
  const location = (import.meta.env.VITE_WEERLIVE_LOCATION ?? "Amsterdam").trim() || "Amsterdam";
  const cacheKey = `regenbooggroep-published-weather-${location.toLowerCase()}`;
  const initialCache = readClientCache(cacheKey);
  const [snapshot, setSnapshot] = useState<PublishedWeather | null>(initialCache?.snapshot ?? null);
  const [status, setStatus] = useState<WeatherStatus>(
    initialCache?.snapshot?.status === "missing-key" ? "missing-key" :
      initialCache?.snapshot?.status === "quota-exhausted" ? "quota-exhausted" :
        initialCache?.snapshot?.status === "stale" ? "stale" :
          initialCache?.snapshot?.data?.liveweer?.length ? "ready" : "loading",
  );
  const [error, setError] = useState(initialCache?.snapshot?.error ?? "");

  const refresh = useCallback(async (force = false) => {
    const cached = readClientCache(cacheKey);
    if (!force && cached && Date.now() - cached.savedAt < CLIENT_CACHE_DURATION) {
      setSnapshot(cached.snapshot);
      setStatus(
        cached.snapshot.status === "missing-key" ? "missing-key" :
          cached.snapshot.status === "quota-exhausted" ? "quota-exhausted" :
            cached.snapshot.status === "stale" ? "stale" :
              cached.snapshot.data?.liveweer?.length ? "ready" : "error",
      );
      setError(cached.snapshot.error ?? "");
      return;
    }

    setStatus("loading");
    setError("");
    try {
      const next = await requestPublishedSnapshot(cacheKey, location);
      setSnapshot(next);
      storeClientCache(cacheKey, next);
      setStatus(
        next.status === "missing-key" ? "missing-key" :
          next.status === "quota-exhausted" ? "quota-exhausted" :
            next.status === "stale" ? "stale" :
              next.data?.liveweer?.length ? "ready" : "error",
      );
      setError(next.error ?? "");
    } catch (requestError) {
      const message = requestError instanceof Error
        ? requestError.message
        : "De weergegevens konden niet worden opgehaald.";
      setError(message);
      const fallback = readClientCache(cacheKey)?.snapshot ?? null;
      if (fallback) setSnapshot(fallback);
      setStatus(fallback?.data?.liveweer?.length ? "stale" : "error");
    }
  }, [cacheKey, location]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(
      () => void refresh(true),
      CLIENT_CACHE_DURATION,
    );
    return () => window.clearInterval(interval);
  }, [refresh]);

  const weather = snapshot?.data ?? null;
  const live = weather?.liveweer?.[0];
  const forecasts = weather?.wk_verw ?? [];
  const frostDays = forecasts.filter((day) => Number(day.min_temp) <= 0);
  const quota = weather?.api?.[0];

  return (
    <section className="weather-panel" aria-label={`Weerbericht ${location}`}>
      <div className="weather-panel-head">
        <div>
          <p className="eyebrow">WEER IN DE GATEN HOUDEN</p>
          <h3>{location}</h3>
        </div>
        <div className="weather-panel-actions">
          <span className="weather-updated">
            {formatTime(snapshot?.generatedAt)}
          </span>
          <button
            className="weather-refresh"
            type="button"
            onClick={() => void refresh(true)}
            disabled={status === "loading"}
            title="Haal de laatst gepubliceerde weergegevens opnieuw op"
          >
            ↻ <span>Vernieuwen</span>
          </button>
        </div>
      </div>

      {status === "missing-key" && (
        <div className="weather-message">
          <strong>Weer-API nog niet gekoppeld</strong>
          <p>De GitHub Pages-build heeft nog geen Weerlive-key ontvangen. Stel in GitHub Actions de secret VITE_WEERLIVE_API_KEY in; de oudere naam WEERLIVE_API_KEY wordt ook geaccepteerd.</p>
        </div>
      )}
      {status === "error" && (
        <div className="weather-message weather-message-error">
          <strong>Weerbericht tijdelijk niet beschikbaar</strong>
          <p>{error || "De laatste weerupdate kon niet worden opgehaald."}{live ? " De laatst bekende gegevens blijven hieronder zichtbaar." : ""}</p>
        </div>
      )}
      {status === "stale" && (
        <div className="weather-message">
          <strong>Laatste bekende weergegevens</strong>
          <p>{error || "De automatische update is niet gelukt."} {live ? "We tonen de laatst succesvol opgehaalde meting." : ""}</p>
        </div>
      )}
      {(status === "quota-exhausted" || (quota?.rest_verz !== undefined && Number(quota.rest_verz) <= 0)) && (
        <div className="weather-message">
          <strong>Daglimiet Weerlive bereikt</strong>
          <p>Weerlive meldt geen resterende aanvragen voor vandaag. De laatste meting blijft beschikbaar; de planner probeert morgen automatisch opnieuw.</p>
        </div>
      )}
      {!live && status === "loading" && (
        <div className="weather-loading" role="status">
          Gepubliceerde weergegevens ophalen…
        </div>
      )}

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
              <div>
                <strong>Vorst in de verwachting</strong>
                <small>
                  {frostDays.map((day) => `${formatDay(day.dag)}: ${Math.round(Number(day.min_temp))}°C`).join(" · ")}
                </small>
              </div>
            </div>
          )}

          <div className="weather-alert">
            <span className={Number(live.alarm) === 1 ? "weather-alert-dot warning" : "weather-alert-dot"} />
            <div>
              <strong>{Number(live.alarm) === 1 ? (live.lkop || "KNMI-waarschuwing actief") : "Geen actieve KNMI-waarschuwing"}</strong>
              {Number(live.alarm) === 1 && live.ltekst && live.ltekst !== "-" && (
                <small>{live.ltekst}</small>
              )}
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
        {quota?.rest_verz !== undefined && quota.max_verz !== undefined && (
          <span> · Nog {quota.rest_verz} van {quota.max_verz} API-aanvragen beschikbaar vandaag</span>
        )}
      </div>
    </section>
  );
}
