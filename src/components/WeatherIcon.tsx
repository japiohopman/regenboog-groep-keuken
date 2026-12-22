import clearDay from "@meteocons/svg-static/fill/clear-day.svg";
import clearNight from "@meteocons/svg-static/fill/clear-night.svg";
import partlyCloudyDay from "@meteocons/svg-static/fill/partly-cloudy-day.svg";
import partlyCloudyNight from "@meteocons/svg-static/fill/partly-cloudy-night.svg";
import partlyCloudyDayRain from "@meteocons/svg-static/fill/partly-cloudy-day-rain.svg";
import overcast from "@meteocons/svg-static/fill/overcast.svg";
import cloudy from "@meteocons/svg-static/fill/cloudy.svg";
import rain from "@meteocons/svg-static/fill/rain.svg";
import hail from "@meteocons/svg-static/fill/hail.svg";
import fog from "@meteocons/svg-static/fill/fog.svg";
import fogNight from "@meteocons/svg-static/fill/fog-night.svg";
import snow from "@meteocons/svg-static/fill/snow.svg";
import thunderstormsDayRain from "@meteocons/svg-static/fill/thunderstorms-day-rain.svg";

const iconBySlug: Record<string, string> = {
  "clear-day": clearDay,
  "clear-night": clearNight,
  "partly-cloudy-day": partlyCloudyDay,
  "partly-cloudy-night": partlyCloudyNight,
  "partly-cloudy-day-rain": partlyCloudyDayRain,
  overcast,
  cloudy,
  rain,
  hail,
  fog,
  "fog-night": fogNight,
  snow,
  "thunderstorms-day-rain": thunderstormsDayRain,
};

const conditionToSlug: Record<string, string> = {
  zonnig: "clear-day",
  helder: "clear-day",
  helderenacht: "clear-night",
  nachtbewolkt: "partly-cloudy-night",
  nachtmist: "fog-night",
  halfbewolkt: "partly-cloudy-day",
  lichtbewolkt: "partly-cloudy-day",
  halfbewolkt_regen: "partly-cloudy-day-rain",
  lichtbewolkt_regen: "partly-cloudy-day-rain",
  bewolkt: "cloudy",
  zwaarbewolkt: "overcast",
  regen: "rain",
  buien: "rain",
  onweer: "thunderstorms-day-rain",
  bliksem: "thunderstorms-day-rain",
  hagel: "hail",
  mist: "fog",
  sneeuw: "snow",
};

export default function WeatherIcon({
  condition,
  size = 48,
  className,
}: {
  condition?: string;
  size?: number;
  className?: string;
}) {
  const key = (condition ?? "").trim().toLowerCase();
  const slug = conditionToSlug[key] ?? "cloudy";
  const src = iconBySlug[slug] ?? overcast;

  return (
    <img
      className={className}
      src={src}
      width={size}
      height={size}
      alt={condition ? `Weer: ${condition}` : "Weersymbool"}
      loading="lazy"
      decoding="async"
    />
  );
}
