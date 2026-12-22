import { useCallback, useEffect, useState } from "react";
import type { PublishedWeather, WeatherClientState } from "../lib/weather";

const CLIENT_CACHE_DURATION = 15 * 60 * 1000;
const LOCATION = (import.meta.env.VITE_WEERLIVE_LOCATION ?? "Amsterdam").trim() || "Amsterdam";
const CACHE_KEY = `regenbooggroep-published-weather-${LOCATION.toLowerCase()}`;
const SNAPSHOT_URL = `${import.meta.env.BASE_URL}weather.json`;
let inFlight: Promise<PublishedWeather> | null = null;

interface CachedSnapshot {
  savedAt: number;
  snapshot: PublishedWeather;
}

function readCache(): CachedSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as CachedSnapshot;
    return Number.isFinite(value?.savedAt) && value.snapshot ? value : null;
  } catch {
    return null;
  }
}

function storeCache(snapshot: PublishedWeather): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), snapshot } satisfies CachedSnapshot));
  } catch {
    // De statische snapshot blijft ook zonder lokale browseropslag beschikbaar.
  }
}

async function fetchSnapshot(): Promise<PublishedWeather> {
  if (!inFlight) {
    inFlight = fetch(SNAPSHOT_URL, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("De gepubliceerde weergegevens zijn nog niet beschikbaar.");
        const snapshot = await response.json() as PublishedWeather;
        if (snapshot.location?.toLowerCase() !== LOCATION.toLowerCase()) {
          throw new Error("De weergegevens horen bij een andere locatie.");
        }
        return snapshot;
      })
      .finally(() => { inFlight = null; });
  }
  return inFlight;
}

export function usePublishedWeather(): WeatherClientState {
  const [snapshot, setSnapshot] = useState<PublishedWeather | null>(() => readCache()?.snapshot ?? null);
  const [loading, setLoading] = useState(!snapshot);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const cached = readCache();
    if (cached && Date.now() - cached.savedAt < CLIENT_CACHE_DURATION) {
      setSnapshot(cached.snapshot);
      setError("");
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const next = await fetchSnapshot();
      storeCache(next);
      setSnapshot(next);
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "De weergegevens konden niet worden opgehaald.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      // De JSON is statisch en deze controle verbruikt geen Weerlive-aanvraag.
      const cached = readCache();
      if (!cached || Date.now() - cached.savedAt >= CLIENT_CACHE_DURATION) void refresh();
    }, CLIENT_CACHE_DURATION);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const forceRefresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchSnapshot();
      storeCache(next);
      setSnapshot(next);
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "De weergegevens konden niet worden opgehaald.");
    } finally {
      setLoading(false);
    }
  }, []);

  return { snapshot, loading, error, refresh: forceRefresh };
}
