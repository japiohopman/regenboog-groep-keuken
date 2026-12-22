import WeatherIcon from "./WeatherIcon";
import type { WeatherClientState } from "../lib/weather";
import { dateKey, parseForecastDate } from "../lib/weather";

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

function temperature(value: number | string | undefined): string {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? `${Math.round(parsed)}°` : "—";
}

function getWeekDates(from: Date): Date[] {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const daysUntilSunday = (7 - start.getDay()) % 7;
  return Array.from({ length: daysUntilSunday + 1 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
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
  const forecastsByDate = new Map(
    forecasts.flatMap((forecast) => {
      const parsed = parseForecastDate(forecast.dag);
      return parsed ? [[dateKey(parsed), forecast] as const] : [];
    }),
  );
  const todayKey = dateKey(new Date());
  const weekDates = getWeekDates(new Date());
  const statusMessage = snapshot?.status === "missing-key"
    ? "Weerbericht wacht op de eerste geldige Weerlive-snapshot."
    : snapshot?.status === "quota-exhausted"
      ? "Daglimiet bereikt; de laatst beschikbare verwachting blijft staan."
      : snapshot?.status === "stale"
        ? "Laatste bekende verwachting; verversen is tijdelijk niet gelukt."
        : error || (loading ? "Weerverwachting ophalen…" : "Weerverwachting nog niet beschikbaar.");

  return (
    <section className="weather-panel weather-header-panel" aria-label={`Weersverwachting voor ${location}`}>
      <div className="weather-panel-head">
        <div className="weather-heading-copy">
          <p className="eyebrow">WEER · {location}</p>
          <span className="weather-updated">{formatTime(snapshot?.generatedAt)}</span>
        </div>
        <div className="weather-panel-actions">
          {Number(live?.alarm) === 1 && (
            <span className="weather-strip-alert" title={live?.ltekst && live.ltekst !== "-" ? live.ltekst : "KNMI-waarschuwing actief"}>
              KNMI-waarschuwing
            </span>
          )}
          <button
            className="weather-refresh"
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            title="Haal de laatst gepubliceerde weergegevens op"
            aria-label="Weerverwachting vernieuwen"
          >
            ↻ <span>Vernieuwen</span>
          </button>
        </div>
      </div>

      <div className="weather-forecast weather-header-forecast" aria-label="Verwachting vanaf vandaag tot en met zondag">
        {weekDates.map((dayDate, index) => {
          const key = dateKey(dayDate);
          const forecast = forecastsByDate.get(key);
          const isToday = key === todayKey;
          const minimum = Number(forecast?.min_temp);
          const hasFrost = Number.isFinite(minimum) && minimum <= 0;
          const condition = isToday ? (live?.image ?? forecast?.image) : forecast?.image;
          return (
            <div className={`weather-forecast-day weather-strip-day${isToday ? " is-today" : ""}${hasFrost ? " has-frost" : ""}`} key={key}>
              <span>{isToday ? "Vandaag" : dayDate.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric" })}</span>
              {condition ? <WeatherIcon condition={condition} size={32} /> : <i className="weather-no-icon">—</i>}
              <strong>{forecast ? temperature(forecast.max_temp) : "—"} <small>{forecast ? temperature(forecast.min_temp) : "—"}</small></strong>
              <small className="weather-rain">{forecast ? `Regen ${forecast.neersl_perc_dag ?? 0}%` : "Nog geen verwachting"}</small>
              {isToday && live?.temp !== undefined && <em>Nu {temperature(live.temp)}</em>}
              {hasFrost && <b className="weather-frost-marker" title="Minimumtemperatuur 0°C of lager">❄</b>}
              {index === 0 && <span className="weather-today-marker">Vandaag</span>}
            </div>
          );
        })}
      </div>

      {(!weather || snapshot?.status === "error") && (
        <div className="weather-message weather-header-message" role="status">{statusMessage}</div>
      )}
      <div className="weather-credit">
        Weer via <a href="https://weerlive.nl/delen.php" target="_blank" rel="noreferrer">Weerlive</a>
        {" · Iconen "}
        <a href="https://github.com/basmilius/meteocons" target="_blank" rel="noreferrer">Meteocons</a>
      </div>
    </section>
  );
}
