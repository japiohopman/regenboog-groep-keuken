import WeatherIcon from "./WeatherIcon";
import type { WeatherClientState } from "../lib/weather";
import { dateKey, parseForecastDate } from "../lib/weather";

function formatTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString("nl-NL", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function temperature(value: number | string | undefined): string {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? `${Math.round(parsed)}°` : "—";
}

function getNextFiveDays(from: Date): Date[] {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  return Array.from({ length: 5 }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() + index);
    return day;
  });
}

export default function WeatherWidget({
  weatherState,
}: {
  weatherState: WeatherClientState;
}) {
  const { snapshot } = weatherState;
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
  const forecastDays = getNextFiveDays(new Date());
  const updatedAt = formatTime(snapshot?.generatedAt);

  return (
    <section className="weather-panel weather-header-panel" aria-label={`Weersverwachting voor ${location}`}>
      <div className="weather-panel-head">
        <div className="weather-heading-copy">
          <p className="eyebrow">WEER · {location}</p>
          {updatedAt && <span className="weather-updated">Bijgewerkt {updatedAt}</span>}
        </div>
        {Number(live?.alarm) === 1 && (
          <span
            className="weather-strip-alert"
            title={live?.ltekst && live.ltekst !== "-" ? live.ltekst : "KNMI-waarschuwing actief"}
          >
            KNMI-waarschuwing
          </span>
        )}
      </div>

      <div className="weather-forecast weather-header-forecast" aria-label="Weersverwachting voor vandaag en de vier dagen hierna">
        {forecastDays.map((dayDate) => {
          const key = dateKey(dayDate);
          const forecast = forecastsByDate.get(key);
          const isToday = key === todayKey;
          const minimum = Number(forecast?.min_temp);
          const hasFrost = Boolean(forecast) && Number.isFinite(minimum) && minimum <= 0;
          const condition = isToday ? (live?.image ?? forecast?.image) : forecast?.image;
          const currentTemperature = isToday && live?.temp !== undefined && live.temp !== ""
            ? temperature(live.temp)
            : null;
          const dayLabel = isToday
            ? "Vandaag"
            : dayDate.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric" });

          return (
            <div
              className={`weather-forecast-day weather-strip-day${isToday ? " is-today" : ""}${hasFrost ? " has-frost" : ""}`}
              key={key}
              aria-label={`${dayLabel}, ${forecast ? `maximum ${temperature(forecast.max_temp)}, minimum ${temperature(forecast.min_temp)}` : "geen temperatuurverwachting beschikbaar"}`}
            >
              {condition
                ? <WeatherIcon className="weather-strip-icon" condition={condition} size={isToday ? 64 : 48} />
                : <span className="weather-no-icon" aria-hidden="true">—</span>}
              <div className="weather-strip-copy">
                <span className="weather-strip-day-label">{dayLabel}</span>
                {forecast ? (
                  <div className="weather-strip-temperatures">
                    <strong>{temperature(forecast.max_temp)}</strong>
                    <small>{temperature(forecast.min_temp)}</small>
                  </div>
                ) : (
                  <strong className="weather-strip-no-data">{currentTemperature ? `Nu ${currentTemperature}` : "—"}</strong>
                )}
                {forecast && (
                  <small className="weather-rain">Regen {forecast.neersl_perc_dag ?? 0}%</small>
                )}
                {currentTemperature && forecast && (
                  <small className="weather-strip-current">Nu {currentTemperature}</small>
                )}
              </div>
              {hasFrost && (
                <b className="weather-frost-marker" title="Minimumtemperatuur 0°C of lager" aria-label="Vorst verwacht">❄</b>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
