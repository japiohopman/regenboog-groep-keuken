import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const API_ENDPOINT = "https://weerlive.nl/api/weerlive_api_v2.php";
const CACHE_DURATION_MS = 60 * 60 * 1000;
const STALE_FALLBACK_MS = 6 * 60 * 60 * 1000;
const location = (process.env.WEERLIVE_LOCATION || process.env.VITE_WEERLIVE_LOCATION || "Amsterdam").trim() || "Amsterdam";
const apiKey = (process.env.WEERLIVE_API_KEY || process.env.VITE_WEERLIVE_API_KEY || "").trim();
const cacheFile = resolve(".weather-cache/weather.json");
const publicFile = resolve("public/weather.json");
const now = Date.now();
const nowIso = new Date(now).toISOString();

async function readPreviousSnapshot() {
  try {
    return JSON.parse(await readFile(cacheFile, "utf8"));
  } catch {
    return null;
  }
}

async function publishSnapshot(snapshot) {
  await mkdir(dirname(cacheFile), { recursive: true });
  await mkdir(dirname(publicFile), { recursive: true });
  const json = JSON.stringify(snapshot, null, 2) + "\n";
  await writeFile(cacheFile, json, "utf8");
  await writeFile(publicFile, json, "utf8");
}

function amsterdamDayKey(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function hasRecentData(snapshot) {
  const generatedAt = Date.parse(snapshot?.generatedAt ?? "");
  return Boolean(
    snapshot?.location?.toLowerCase() === location.toLowerCase() &&
    snapshot?.data?.liveweer?.length &&
    Number.isFinite(generatedAt) &&
    now - generatedAt < STALE_FALLBACK_MS
  );
}

const previous = await readPreviousSnapshot();
const todayKey = amsterdamDayKey(now);
const previousGeneratedAt = Date.parse(previous?.generatedAt ?? "");
const previousAttempt = Date.parse(previous?.lastAttemptAt ?? "");
const previousAttemptDay = amsterdamDayKey(previousAttempt);
const remainingRequests = Number(previous?.data?.api?.[0]?.rest_verz);
const quotaIsExhaustedToday =
  previous?.location?.toLowerCase() === location.toLowerCase() &&
  Number.isFinite(remainingRequests) &&
  remainingRequests <= 0 &&
  amsterdamDayKey(previousGeneratedAt) === todayKey;

if (quotaIsExhaustedToday) {
  await publishSnapshot({
    ...previous,
    status: "quota-exhausted",
    error: "daily_quota_exhausted"
  });
  console.log("Weerlive daily quota is exhausted. No more API requests will be sent until tomorrow.");
  process.exit(0);
}

const hasRecentAttempt = previous?.location?.toLowerCase() === location.toLowerCase() &&
  previousAttemptDay === todayKey &&
  Number.isFinite(previousAttempt) &&
  previousAttempt > 0 &&
  now - previousAttempt < CACHE_DURATION_MS;

if (hasRecentAttempt) {
  // All GitHub Pages builds share this cached snapshot. A push, page reload or
  // extra workflow run inside the same hour does not call Weerlive again.
  await publishSnapshot(previous);
  console.log("Reusing the shared Weerlive snapshot; no API request was sent.");
  process.exit(0);
}

if (!apiKey) {
  const snapshot = hasRecentData(previous)
    ? { ...previous, status: "stale", error: "api_key_missing" }
    : {
        status: "missing-key",
        generatedAt: null,
        lastAttemptAt: null,
        location,
        data: null,
        error: "api_key_missing"
      };
  await publishSnapshot(snapshot);
  console.warn("WEERLIVE_API_KEY is missing. The planner will deploy without a fresh weather snapshot.");
  process.exit(0);
}

const url = new URL(API_ENDPOINT);
url.searchParams.set("key", apiKey);
url.searchParams.set("locatie", location);

try {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    throw new Error(`Weerlive returned HTTP ${response.status}`);
  }
  const data = await response.json();
  if (!Array.isArray(data?.liveweer) || data.liveweer.length === 0) {
    throw new Error("Weerlive did not return current weather data");
  }

  await publishSnapshot({
    status: "ok",
    generatedAt: nowIso,
    lastAttemptAt: nowIso,
    location,
    data
  });
  console.log(`Updated the shared weather snapshot for ${location}.`);
} catch {
  const snapshot = hasRecentData(previous)
    ? {
        ...previous,
        status: "stale",
        lastAttemptAt: nowIso,
        error: "upstream_unavailable"
      }
    : {
        status: "error",
        generatedAt: null,
        lastAttemptAt: nowIso,
        location,
        data: null,
        error: "upstream_unavailable"
      };
  await publishSnapshot(snapshot);
  console.warn("Weerlive could not be reached. The previous snapshot was kept when available.");
}
