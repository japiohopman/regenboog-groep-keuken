export interface LiveWeather {
  plaats?: string;
  time?: string;
  temp?: number | string;
  gtemp?: number | string;
  samenv?: string;
  windr?: string;
  windkmh?: number | string;
  windbft?: number | string;
  alarm?: number | string;
  lkop?: string;
  ltekst?: string;
  image?: string;
}

export interface DailyForecast {
  dag: string;
  image?: string;
  min_temp?: number | string;
  max_temp?: number | string;
  windbft?: number | string;
  neersl_perc_dag?: number | string;
}

export interface WeatherQuota {
  max_verz?: number | string;
  rest_verz?: number | string;
}

export interface WeatherResponse {
  liveweer?: LiveWeather[];
  wk_verw?: DailyForecast[];
  api?: WeatherQuota[];
}

export type PublishedWeatherStatus = "ok" | "stale" | "quota-exhausted" | "missing-key" | "error";

export interface PublishedWeather {
  status: PublishedWeatherStatus;
  generatedAt: string | null;
  lastAttemptAt: string | null;
  location: string;
  data: WeatherResponse | null;
  error?: string;
}

export interface WeatherClientState {
  snapshot: PublishedWeather | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}

export function parseForecastDate(value: string | undefined): Date | null {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const dutch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  const match = iso ?? dutch;
  if (!match) return null;
  const year = Number(iso ? match[1] : match[3]);
  const month = Number(iso ? match[2] : match[2]);
  const day = Number(iso ? match[3] : match[1]);
  const result = new Date(year, month - 1, day, 12);
  return result.getFullYear() === year && result.getMonth() === month - 1 && result.getDate() === day
    ? result
    : null;
}

export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatForecastDay(value: string): string {
  const parsed = parseForecastDate(value);
  return parsed
    ? parsed.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })
    : value;
}

export function getFreezingForecastDates(snapshot: PublishedWeather | null): string[] {
  return (snapshot?.data?.wk_verw ?? []).flatMap((day) => {
    const date = parseForecastDate(day.dag);
    const minimum = Number(day.min_temp);
    return date && Number.isFinite(minimum) && minimum <= 0 ? [dateKey(date)] : [];
  });
}

export interface SundayFrostForecast {
  date: string;
  label: string;
  minimum: number;
  image?: string;
}

function sundayFrostFromForecast(
  snapshot: PublishedWeather | null,
  afterDate: Date,
): SundayFrostForecast | null {
  const after = new Date(afterDate.getFullYear(), afterDate.getMonth(), afterDate.getDate(), 12);
  const matches = (snapshot?.data?.wk_verw ?? [])
    .map((day) => ({ day, date: parseForecastDate(day.dag) }))
    .filter((entry): entry is { day: DailyForecast; date: Date } => Boolean(entry.date))
    .filter(({ date, day }) =>
      date.getDay() === 0 &&
      date.getTime() >= after.getTime() &&
      Number.isFinite(Number(day.min_temp)) &&
      Number(day.min_temp) <= 0
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const match = matches[0];
  if (!match) return null;
  return {
    date: dateKey(match.date),
    label: match.date.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }),
    minimum: Number(match.day.min_temp),
    image: match.day.image,
  };
}

export function getUpcomingSundayFrost(snapshot: PublishedWeather | null, from = new Date()): SundayFrostForecast | null {
  return sundayFrostFromForecast(snapshot, from);
}

export function getSundayFrostForWednesday(
  snapshot: PublishedWeather | null,
  wednesdayDate: string,
): SundayFrostForecast | null {
  const date = parseForecastDate(wednesdayDate);
  if (!date || date.getDay() !== 3) return null;
  const followingSunday = new Date(date);
  followingSunday.setDate(followingSunday.getDate() + 4);
  const warning = sundayFrostFromForecast(snapshot, followingSunday);
  return warning?.date === dateKey(followingSunday) ? warning : null;
}
