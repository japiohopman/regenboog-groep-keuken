import WeatherIcon from "./WeatherIcon";
import { formatForecastDay } from "../lib/weather";
import type { WeatherClientState } from "../lib/weather";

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

export default function WeatherWidget({
  weatherState,
}: {
  weatherState: WeatherClientState;
}) {
  const { snapshot, loading, error, refresh } = weatherState;
  const location = snapshot?.location ?? "Amsterdam";
  const weather = snapshot?.data ?? null;
  const live = weather?.liveweer?.[0];
  const forecasts = weather?.wk_verw ?? [];
  const frostDays = forecasts.filter((day) => Number.isFinite(Number(day.min_temp)) && Number(day.min_temp) <= 0);
  const quota = weather?.api?.[0];

  return (
    <section className="weather-panel" aria-label={`Weerbericht ${location}`}>
      <div className="weather-panel-head">
        <div>
          <p className="eyebrow">WEER IN DE GATEN HOUDEN</p>
          <h3>{location}</h3>
        </div>
        <div className="weather-panel-actions">
          <span className="weather-updated">{formatTime(snapshot?.generatedAt)}</span>
          <button
            className="weather-refresh"
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            title="Haal de laatst gepubliceerde weergegevens op"
          >
            ↻ <span>Vernieuwen</span>
          </button>
        </div>
      </div>

      {snapshot?.status === "missing-key" && (
        <div className="weather-message">
          <strong>Weer-API nog niet gekoppeld</strong>
          <p>De gepubliceerde planner heeft nog geen Weerlive-snapshot ontvangen. De volgende automatische update probeert dit opnieuw.</p>
        </div>
      )}
      {snapshot?.status === "quota-exhausted" && (
        <div className="weather-message weather-message-warning">
          <strong>Daglimiet Weerlive bereikt</strong>
          <p>Weerlive heeft geen resterende aanvragen voor vandaag. De laatste beschikbare meting blijft zichtbaar; morgen wordt automatisch opnieuw gecontroleerd.</p>
        </div>
      )}
      {snapshot?.status === "stale" && (
        <div className="weather-message">
          <strong>Laatste bekende weergegevens</strong>
          <p>De meest recente update kon niet worden ververst. De laatst succesvol opgehaalde meting blijft zichtbaar.</p>
        </div>
      )}
      {(snapshot?.status === "error" || (!snapshot && error)) && (
        <div className="weather-message weather-message-error">
          <strong>Weerbericht tijdelijk niet beschikbaar</strong>
          <p>{error || "De weergegevens zijn nog niet beschikbaar."}</p>
        </div>
      )}
      {!live && loading && (
        <div className="weather-loading" role="status">Gepubliceerde weergegevens ophalen…</div>
      )}

      {live && (
        <>
          <div className="weather-current">
            <WeatherIcon className="weather-main-icon" condition={live.image} size={82} />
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
              <span className="weather-frost-icon" aria-hidden="true">❄</span>
              <div>
                <strong>Vorst in de verwachting</strong>
                <small>
                  {frostDays.map((day) => `${formatForecastDay(day.dag)}: ${Math.round(Number(day.min_temp))}°C`).join(" · ")}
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
                <span>{formatForecastDay(day.dag)}</span>
                <WeatherIcon condition={day.image} size={42} />
                <strong>{Math.round(Number(day.max_temp))}° <small>{Math.round(Number(day.min_temp))}°</small></strong>
                <small className="weather-rain">Regen {day.neersl_perc_dag ?? 0}%</small>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="weather-credit">
        Weergegevens via <a href="https://weerlive.nl/delen.php" target="_blank" rel="noreferrer">Weerlive.nl</a>
        {" · Iconen "}
        <a href="https://github.com/basmilius/meteocons" target="_blank" rel="noreferrer">Meteocons</a>
        {quota?.rest_verz !== undefined && quota.max_verz !== undefined && (
          <span> · Nog {quota.rest_verz} van {quota.max_verz} API-aanvragen beschikbaar vandaag</span>
        )}
      </div>
    </section>
  );
}
