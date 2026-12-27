import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, Dispatch, FormEvent, SetStateAction } from "react";
import { initialDays, initialSettings } from "./data/initialPlan";
import {
  formatDate,
  ingredientQuantityGrams,
  kgLabel,
  peopleForDay,
  periodPortions,
  portionsForScope,
  riceNeededGrams,
  shoppingTotals,
} from "./lib/calculations";
import type { AppState, DailyPlan, Ingredient, IngredientScope, PlanningPeriod } from "./types";
import PlanningPeriodManager from "./components/PlanningPeriodManager";
import type { CreatePlanningPeriodInput } from "./components/PlanningPeriodManager";
import CustomIcon from "./components/CustomIcon";
import { getShoppingCategoryIcon, SHOPPING_CATEGORY_SUGGESTIONS } from "./lib/shoppingCategories";
import WeatherWidget from "./components/WeatherWidget";
import CalculatorWidget from "./components/CalculatorWidget";
import ToolWindow from "./components/ToolWindow";
import WeatherIcon from "./components/WeatherIcon";
import { usePublishedWeather } from "./hooks/usePublishedWeather";
import {
  dateKey,
  getFreezingForecastDates,
  getSundayFrostForWednesday,
} from "./lib/weather";
import type { SundayFrostForecast, PublishedWeather } from "./lib/weather";
import {
  getNextSligroOrder,
  getOrderGroupForMealDate,
  SLIGRO_ORDER_GROUPS,
} from "./lib/sligro";
import type { SligroOrderGroupId } from "./lib/sligro";

type Tab = "dashboard" | "planning" | "shopping" | "prep" | "tools";
type ToolId = "calculator" | "portions" | "capacity";
type PlannerView = "day" | "week" | "month";
const STORAGE_KEY = "regenbooggroep-keukenplanner-v1";
const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "dashboard", label: "Overzicht", icon: "◫" },
  { id: "planning", label: "Planner", icon: "▦" },
  { id: "shopping", label: "Bestellijst", icon: "☷" },
  { id: "prep", label: "Mise-en-place", icon: "✓" },
  { id: "tools", label: "Tools", icon: "⚙" },
];

function downloadCsvFile(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((row) =>
    row.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(";")
  ).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printPage(scope: "planner" | "prep") {
  const className = "printing-" + scope;
  document.body.classList.add(className);
  const cleanup = () => {
    document.body.classList.remove(className);
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
}

function defaultPlanningPeriod(settings: AppState["settings"]): PlanningPeriod {
  return {
    id: "winteropvang-2026-2027",
    name: "Winteropvang 2026–2027",
    startDate: "2026-12-01",
    endDate: "2027-04-01",
    status: "active",
    settings: { ...settings, portions: { ...settings.portions } },
  };
}

function blankDay(date: string, periodId: string): DailyPlan {
  const parsed = new Date(date + "T12:00:00");
  const weekday = parsed.toLocaleDateString("nl-NL", { weekday: "long" });
  return {
    periodId,
    date,
    weekday: weekday.charAt(0).toLocaleUpperCase("nl-NL") + weekday.slice(1),
    mealType: "daghap",
    usesRice: false,
    riceScope: "regular",
    menu: "Nog in te vullen",
    separateMenu: "",
    dessert: "",
    note: "",
    status: "idee",
    ingredients: [],
    prepTasks: [],
  };
}

function fillPeriodDays(existingDays: DailyPlan[], period: PlanningPeriod): DailyPlan[] {
  const byDate = new Map(existingDays.map((day) => [day.date, { ...day, periodId: period.id }]));
  const result: DailyPlan[] = [];
  const cursor = new Date(period.startDate + "T12:00:00");
  const end = new Date(period.endDate + "T12:00:00");
  while (cursor < end) {
    const date = dateKey(cursor);
    result.push(byDate.get(date) ?? blankDay(date, period.id));
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

function normalizeAppState(value: AppState): AppState {
  const settings = value.settings ?? initialSettings;
  const periods = Array.isArray(value.periods) && value.periods.length > 0
    ? value.periods.map((period) => ({ ...period, settings: period.settings ?? settings }))
    : [defaultPlanningPeriod(settings)];
  const activePeriodId = value.activePeriodId && periods.some((period) => period.id === value.activePeriodId)
    ? value.activePeriodId
    : periods[0].id;
  const originalDays = Array.isArray(value.days) ? value.days : initialDays;
  const normalizedDays = originalDays.map((day) => ({
    ...day,
    periodId: day.periodId ?? periods[0].id,
    ingredients: day.ingredients ?? [],
    prepTasks: day.prepTasks ?? [],
  }));
  const knownIds = new Set(periods.map((period) => period.id));
  const periodDays = periods.flatMap((period) =>
    fillPeriodDays(normalizedDays.filter((day) => day.periodId === period.id), period)
  );
  const orphanDays = normalizedDays.filter((day) => !knownIds.has(day.periodId ?? ""));
  return { settings, periods, activePeriodId, days: [...periodDays, ...orphanDays] };
}

const WORKWEEK_MENU_MIGRATION_KEY = "regenbooggroep-keukenplanner-workweek-2026-12-28-v1";

function migrateCurrentWorkweekPlan(value: AppState): AppState {
  try {
    if (localStorage.getItem(WORKWEEK_MENU_MIGRATION_KEY) === "done") return value;

    const activeDates = new Set(
      value.days.filter((day) => day.periodId === value.activePeriodId).map((day) => day.date),
    );
    if (!activeDates.has("2026-12-28") || !activeDates.has("2026-12-29")) return value;

    const replacements: Record<string, {
      previousMenu: string;
      menu: string;
      usesRice: boolean;
      status: "idee" | "bevestigd";
    }> = {
      "2026-12-28": {
        previousMenu: "Hachee met aardappelpuree en rode kool",
        menu: "Vega zuurkool met bataat, jus en komkommer in zuur",
        usesRice: false,
        status: "bevestigd",
      },
      "2026-12-29": {
        previousMenu: "Kip-kerrie met rijst en groenten",
        menu: "Moksi alesi met Surinaamse kipdijen",
        usesRice: true,
        status: "bevestigd",
      },
      "2026-12-30": {
        previousMenu: "Aardappel-preischotel met gehakt",
        menu: "Nog in te vullen",
        usesRice: false,
        status: "idee",
      },
      "2026-12-31": {
        previousMenu: "Hutspot met gehaktbal en jus",
        menu: "Nog in te vullen",
        usesRice: false,
        status: "idee",
      },
      "2027-01-01": {
        previousMenu: "Chili con carne met rijst",
        menu: "Nog in te vullen",
        usesRice: false,
        status: "idee",
      },
      "2027-01-02": {
        previousMenu: "Gehaktballen in jus met aardappelen en sperziebonen",
        menu: "Nog in te vullen",
        usesRice: false,
        status: "idee",
      },
      "2027-01-03": {
        previousMenu: "Erwtensoep – maaltijdsoep",
        menu: "Nog in te vullen",
        usesRice: false,
        status: "idee",
      },
      "2027-01-04": {
        previousMenu: "Pasta met tomaten-groentesaus en kip",
        menu: "Nog in te vullen",
        usesRice: false,
        status: "idee",
      },
    };

    let changed = false;
    const days = value.days.map((day) => {
      const replacement = replacements[day.date];
      if (day.periodId !== value.activePeriodId || !replacement || day.menu !== replacement.previousMenu) {
        return day;
      }

      changed = true;
      const previousIngredients = day.ingredients.length > 0
        ? day.ingredients.map((ingredient) =>
            `${ingredient.name} (${ingredient.gramsPerPerson} g p.p., ${ingredient.scope})`,
          ).join("; ")
        : "";
      const note = previousIngredients
        ? [day.note, `Oude ingrediënten van het eerdere menu ter referentie: ${previousIngredients}. Controleer en vul de ingrediënten voor het nieuwe menu opnieuw in.`]
            .filter(Boolean).join("\n\n")
        : day.note;

      return {
        ...day,
        menu: replacement.menu,
        usesRice: replacement.usesRice,
        status: replacement.status,
        ingredients: [],
        note,
      };
    });

    localStorage.setItem(WORKWEEK_MENU_MIGRATION_KEY, "done");
    return changed ? { ...value, days } : value;
  } catch {
    return value;
  }
}

function loadState(): AppState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as AppState;
      if (parsed?.settings && Array.isArray(parsed.days) && parsed.days.length > 0) {
        if (parsed.settings.standardPeople === 75 && parsed.settings.separatePeople === 28) {
          parsed.settings.standardPeople = 82;
        }
        parsed.days = parsed.days.map((day) => {
          const defaults = initialDays.find((item) => item.date === day.date);
          if (!defaults) return day;
          const existingIds = new Set((day.prepTasks ?? []).map((task) => task.id));
          const missingTasks = defaults.prepTasks.filter((task) => !existingIds.has(task.id));
          return { ...day, prepTasks: [...missingTasks, ...(day.prepTasks ?? [])] };
        });
        delete parsed.settings.scenario;
        return migrateCurrentWorkweekPlan(normalizeAppState(parsed));
      }
    }
  } catch {
    // Een onleesbare lokale back-up overschrijft de startplanning niet.
  }
  const period = defaultPlanningPeriod(initialSettings);
  const seededDays = initialDays.map((day) => ({ ...day, periodId: period.id }));
  return {
    settings: initialSettings,
    periods: [period],
    activePeriodId: period.id,
    days: fillPeriodDays(seededDays, period),
  };
}

function NumberField({
  label,
  value,
  suffix = "g",
  onChange,
}: {
  label: string;
  value: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="number-field">
      <span>{label}</span>
      <span className="number-input-wrap">
        <input type="number" min="0" step="any" value={value}
          onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} />
        <small>{suffix}</small>
      </span>
    </label>
  );
}


function getWeekDateKeys(value: string): string[] {
  const start = new Date(value + "T12:00:00");
  const weekdayOffset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - weekdayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return dateKey(day);
  });
}

function getWorkweekFocusDate(value: string): string {
  const focus = new Date(value + "T12:00:00");
  if (focus.getDay() === 6) focus.setDate(focus.getDate() + 2);
  if (focus.getDay() === 0) focus.setDate(focus.getDate() + 1);
  return dateKey(focus);
}

function getMonthDateKeys(value: string): string[] {
  const selected = new Date(value + "T12:00:00");
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1, 12);
  const weekdayOffset = (first.getDay() + 6) % 7;
  first.setDate(first.getDate() - weekdayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(first);
    day.setDate(first.getDate() + index);
    return dateKey(day);
  });
}

function PlannerDateLabel({ date, view }: { date: string; view: PlannerView }) {
  const selected = new Date(date + "T12:00:00");
  if (view === "month") {
    return <>{selected.toLocaleDateString("nl-NL", { month: "long", year: "numeric" })}</>;
  }
  if (view === "week") {
    const week = getWeekDateKeys(date);
    const start = new Date(week[0] + "T12:00:00");
    const end = new Date(week[4] + "T12:00:00");
    return <>{start.toLocaleDateString("nl-NL", { day: "numeric", month: "short" })} – {end.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" })}</>;
  }
  return <>{selected.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</>;
}

function PagesPlannerApp() {
  const [data, setData] = useState<AppState>(loadState);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  return <PlannerWorkspace data={data} setData={setData} />;
}

interface PlannerSnapshot {
  initialized: boolean;
  revision: number;
  updatedAt: string | null;
  data: AppState | null;
}

type CloudApiError = Error & {
  status?: number;
  code?: string;
  revision?: number;
};

async function cloudRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const error = new Error(typeof payload.error === "string" ? payload.error : "request_failed") as CloudApiError;
    error.status = response.status;
    error.code = typeof payload.error === "string" ? payload.error : undefined;
    error.revision = typeof payload.revision === "number" ? payload.revision : undefined;
    throw error;
  }
  return payload as T;
}

function CloudPlannerApp() {
  const [status, setStatus] = useState<"checking" | "locked" | "setup" | "ready" | "error">("checking");
  const [data, setData] = useState<AppState | null>(null);
  const [pin, setPin] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [syncMessage, setSyncMessage] = useState("Verbonden met de gedeelde planner");
  const [conflictRevision, setConflictRevision] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const dataRef = useRef<AppState | null>(null);
  const revisionRef = useRef(0);
  const syncedJsonRef = useRef("");
  const dirtyRef = useRef(false);
  const skipSaveRef = useRef(false);
  const sequenceRef = useRef(0);
  const savePromiseRef = useRef<Promise<void> | null>(null);
  const conflictRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function applySnapshot(snapshot: PlannerSnapshot) {
    revisionRef.current = snapshot.revision;
    conflictRef.current = false;
    setConflictRevision(null);

    if (!snapshot.initialized || !snapshot.data) {
      dataRef.current = null;
      syncedJsonRef.current = "";
      dirtyRef.current = false;
      setData(null);
      setStatus("setup");
      setSyncMessage("De gedeelde planner is nog niet gevuld");
      return;
    }

    const nextData = snapshot.data;
    const serialized = JSON.stringify(nextData);
    dataRef.current = nextData;
    syncedJsonRef.current = serialized;
    dirtyRef.current = false;
    skipSaveRef.current = true;
    setData(nextData);
    setStatus("ready");
    setSyncMessage("Alle wijzigingen zijn opgeslagen");
  }

  async function loadPlannerSnapshot() {
    const snapshot = await cloudRequest<PlannerSnapshot>("/api/planner");
    applySnapshot(snapshot);
  }

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        const session = await cloudRequest<{ authenticated: boolean }>("/api/auth/session");
        if (cancelled) return;
        if (!session.authenticated) {
          setStatus("locked");
          return;
        }
        const snapshot = await cloudRequest<PlannerSnapshot>("/api/planner");
        if (!cancelled) applySnapshot(snapshot);
      } catch (error) {
        if (cancelled) return;
        const apiError = error as CloudApiError;
        if (apiError.status === 401) {
          setStatus("locked");
        } else {
          setErrorMessage("De planner kon niet worden geladen. Controleer je verbinding en probeer opnieuw.");
          setStatus("error");
        }
      }
    }
    void initialize();
    return () => { cancelled = true; };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setErrorMessage("Vul de viercijferige toegangscode in.");
      return;
    }
    setBusy(true);
    setErrorMessage("");
    try {
      await cloudRequest<{ authenticated: boolean }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      setPin("");
      await loadPlannerSnapshot();
    } catch (error) {
      const apiError = error as CloudApiError;
      setErrorMessage(apiError.code === "invalid_pin"
        ? "De toegangscode klopt niet."
        : apiError.code === "too_many_attempts"
          ? "Te veel mislukte pogingen. Probeer het later opnieuw."
          : "Aanmelden is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setBusy(true);
    setErrorMessage("");
    try {
      if (file.size > 900_000) {
        throw new Error("De back-up is groter dan 900 KB. Maak eerst een compactere JSON-back-up.");
      }
      const parsed = JSON.parse(await file.text()) as { data?: AppState };
      if (!parsed.data?.settings || !Array.isArray(parsed.data.days)) {
        throw new Error("Dit bestand bevat geen geldige Keukenplanner-back-up.");
      }

      const backupState = {
        ...parsed.data,
        settings: { ...parsed.data.settings },
      };
      delete backupState.settings.scenario;
      const normalized = normalizeAppState(backupState);
      const current = await cloudRequest<PlannerSnapshot>("/api/planner");
      if (current.initialized) {
        applySnapshot(current);
        throw new Error("De gedeelde planner is intussen door een ander apparaat gevuld. De bestaande gedeelde planning is geladen; je back-up is niet overschreven.");
      }

      const result = await cloudRequest<{ saved: boolean; revision: number; updatedAt: string }>("/api/planner", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedRevision: current.revision, data: normalized }),
      });
      revisionRef.current = result.revision;
      const serialized = JSON.stringify(normalized);
      syncedJsonRef.current = serialized;
      dirtyRef.current = false;
      dataRef.current = normalized;
      skipSaveRef.current = true;
      setData(normalized);
      setStatus("ready");
      setSyncMessage("Back-up veilig overgezet naar de gedeelde planner");
    } catch (error) {
      const apiError = error as CloudApiError;
      if (apiError.status === 409) {
        try {
          const latest = await cloudRequest<PlannerSnapshot>("/api/planner");
          applySnapshot(latest);
        } catch {
          // Keep the original import error visible if the follow-up read fails.
        }
        setErrorMessage("Een ander apparaat heeft de gedeelde planner al gevuld. De bestaande planning is geladen; je back-up is niet overschreven.");
      } else {
        setErrorMessage(error instanceof Error ? error.message : "De back-up kon niet worden geïmporteerd.");
      }
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (status !== "ready" || !data) return;
    dataRef.current = data;

    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    if (conflictRef.current) return;

    dirtyRef.current = true;
    setSyncMessage("Wijzigingen worden opgeslagen…");
    const sequence = ++sequenceRef.current;
    const timeout = window.setTimeout(async () => {
      const activeSave = savePromiseRef.current;
      if (activeSave) await activeSave.catch(() => undefined);
      if (sequence !== sequenceRef.current || conflictRef.current) return;

      const snapshotToSave = dataRef.current;
      if (!snapshotToSave) return;
      const serialized = JSON.stringify(snapshotToSave);
      if (serialized === syncedJsonRef.current) {
        dirtyRef.current = false;
        setSyncMessage("Alle wijzigingen zijn opgeslagen");
        return;
      }

      const promise = (async () => {
        try {
          const result = await cloudRequest<{ saved: boolean; revision: number; updatedAt: string }>("/api/planner", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ expectedRevision: revisionRef.current, data: snapshotToSave }),
          });
          revisionRef.current = result.revision;
          syncedJsonRef.current = serialized;
          dirtyRef.current = JSON.stringify(dataRef.current) !== serialized;
          setSyncMessage(dirtyRef.current ? "Nieuwe wijzigingen wachten op synchronisatie" : "Alle wijzigingen zijn opgeslagen");
          if (dirtyRef.current) setSaveAttempt((value) => value + 1);
        } catch (error) {
          const apiError = error as CloudApiError;
          if (apiError.status === 409) {
            conflictRef.current = true;
            setConflictRevision(apiError.revision ?? null);
            dirtyRef.current = true;
            setSyncMessage("Een ander apparaat heeft intussen ook wijzigingen opgeslagen");
          } else if (apiError.status === 401) {
            setStatus("locked");
            setSyncMessage("Je sessie is verlopen. Meld je opnieuw aan.");
          } else {
            dirtyRef.current = true;
            setSyncMessage("Opslaan is niet gelukt. Je wijzigingen staan nog in dit scherm.");
          }
        }
      })();
      savePromiseRef.current = promise;
      try {
        await promise;
      } finally {
        if (savePromiseRef.current === promise) savePromiseRef.current = null;
      }
    }, 650);

    return () => window.clearTimeout(timeout);
  }, [data, status, saveAttempt]);

  useEffect(() => {
    if (status !== "ready") return;

    async function checkForRemoteChanges() {
      if (dirtyRef.current || conflictRef.current || savePromiseRef.current) return;
      try {
        const snapshot = await cloudRequest<PlannerSnapshot>("/api/planner");
        if (snapshot.revision > revisionRef.current && snapshot.initialized) {
          applySnapshot(snapshot);
          setSyncMessage("Planning bijgewerkt vanaf een ander apparaat");
        }
      } catch (error) {
        if ((error as CloudApiError).status === 401) {
          setStatus("locked");
          setData(null);
          dataRef.current = null;
        }
      }
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void checkForRemoteChanges();
    }, 30_000);
    const handleFocus = () => { void checkForRemoteChanges(); };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void checkForRemoteChanges();
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [status]);

  async function reloadSharedVersion() {
    if (!window.confirm("De lokale, nog niet opgeslagen wijzigingen worden vervangen door de gedeelde versie. Doorgaan?")) return;
    setBusy(true);
    try {
      const snapshot = await cloudRequest<PlannerSnapshot>("/api/planner");
      applySnapshot(snapshot);
      setSyncMessage("De gedeelde planning is opnieuw geladen");
    } catch {
      setErrorMessage("De gedeelde planning kon niet opnieuw worden geladen.");
    } finally {
      setBusy(false);
    }
  }

  async function keepMyVersion() {
    if (!dataRef.current) return;
    if (!window.confirm("Hiermee vervang je de volledige gedeelde planning door jouw versie. Wijzigingen van het andere apparaat worden daarmee overschreven. Doorgaan?")) return;
    setBusy(true);
    try {
      const current = await cloudRequest<PlannerSnapshot>("/api/planner");
      const localVersion = dataRef.current;
      const result = await cloudRequest<{ saved: boolean; revision: number }>("/api/planner", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedRevision: current.revision, data: localVersion }),
      });
      revisionRef.current = result.revision;
      syncedJsonRef.current = JSON.stringify(localVersion);
      dirtyRef.current = false;
      conflictRef.current = false;
      setConflictRevision(null);
      setSyncMessage("Jouw versie is opgeslagen als de gedeelde planning");
      if (JSON.stringify(dataRef.current) !== syncedJsonRef.current) setSaveAttempt((value) => value + 1);
    } catch (error) {
      const apiError = error as CloudApiError;
      if (apiError.status === 409) {
        setConflictRevision(apiError.revision ?? null);
        setSyncMessage("Er is opnieuw een wijziging binnengekomen. Controleer de versies opnieuw.");
      } else {
        setSyncMessage("Jouw versie kon niet worden opgeslagen. Je wijzigingen zijn behouden.");
      }
    } finally {
      setBusy(false);
    }
  }

  function updateWorkspaceData(action: SetStateAction<AppState>) {
    setData((current) => {
      if (!current) return current;
      return typeof action === "function" ? action(current) : action;
    });
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await cloudRequest<{ authenticated: boolean }>("/api/auth/logout", { method: "POST" });
    } catch {
      // The next session check will reject an expired or invalid cookie.
    } finally {
      conflictRef.current = false;
      dirtyRef.current = false;
      dataRef.current = null;
      setData(null);
      setStatus("locked");
      setBusy(false);
    }
  }

  if (status === "checking") {
    return <CloudGate><p className="cloud-gate-eyebrow">GEDEELDE KEUKENPLANNER</p><h1>Verbinden…</h1><p>De beveiligde planner wordt geopend.</p></CloudGate>;
  }

  if (status === "error") {
    return <CloudGate><p className="cloud-gate-eyebrow">GEDEELDE KEUKENPLANNER</p><h1>Even geen verbinding</h1><p>{errorMessage}</p><button className="button button-primary" type="button" onClick={() => window.location.reload()}>Opnieuw proberen</button></CloudGate>;
  }

  if (status === "locked") {
    return (
      <CloudGate>
        <p className="cloud-gate-eyebrow">GEDEELDE KEUKENPLANNER</p>
        <h1>Welkom bij de keukenplanner</h1>
        <p>Vul de gedeelde toegangscode in om de actuele planning op alle apparaten te openen.</p>
        <form className="cloud-login-form" onSubmit={handleLogin}>
          <label htmlFor="planner-pin">Toegangscode</label>
          <input id="planner-pin" className="text-input" type="password" inputMode="numeric" autoComplete="current-password"
            maxLength={4} pattern="[0-9]{4}" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="Vier cijfers" required />
          {errorMessage && <p className="cloud-error" role="alert">{errorMessage}</p>}
          <button className="button button-primary" type="submit" disabled={busy || pin.length !== 4}>{busy ? "Bezig…" : "Planner openen"}</button>
        </form>
      </CloudGate>
    );
  }

  if (status === "setup") {
    return (
      <CloudGate>
        <p className="cloud-gate-eyebrow">EENMALIGE OVERZET</p>
        <h1>Planning koppelen</h1>
        <p>Je hoeft geen eerder gemaakte back-up te hebben. Open de oude Keukenplanner op hetzelfde apparaat en in dezelfde browser waarin je huidige planning staat. Ga daar naar Tools → Back-upbeheer en kies Download back-up (.json). Daarmee maak je nu een export van je bestaande browserplanning. Selecteer dat bestand hier; het origineel blijft bewaard.</p>
        <div className="cloud-import-actions">
          <button className="button button-primary" type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}>
            {busy ? "Back-up controleren…" : "Selecteer de zojuist gedownloade export (.json)"}
          </button>
          <input ref={fileInputRef} className="cloud-file-input" type="file" accept="application/json,.json" onChange={handleImport} />
        </div>
        {errorMessage && <p className="cloud-error" role="alert">{errorMessage}</p>}
        <p className="cloud-gate-footnote">Je bestaande browsergegevens worden niet gewist. De planning wordt pas gedeeld nadat de import is geslaagd.</p>
      </CloudGate>
    );
  }

  return (
    <div className="cloud-runtime">
      <div className={conflictRevision !== null ? "cloud-sync-bar cloud-sync-conflict" : "cloud-sync-bar"} role="status" aria-live="polite">
        <span>{syncMessage}</span>
        <div className="cloud-sync-actions">
          {conflictRevision !== null ? (
            <>
              <button type="button" className="cloud-sync-button" disabled={busy} onClick={reloadSharedVersion}>Laad gedeelde versie</button>
              <button type="button" className="cloud-sync-button" disabled={busy} onClick={keepMyVersion}>Gebruik mijn versie</button>
            </>
          ) : syncMessage.startsWith("Opslaan is niet gelukt") ? (
            <button type="button" className="cloud-sync-button" disabled={busy} onClick={() => setSaveAttempt((value) => value + 1)}>Opnieuw proberen</button>
          ) : null}
          <button type="button" className="cloud-sync-button cloud-logout-button" disabled={busy} onClick={handleLogout}>Afmelden</button>
        </div>
      </div>
      {errorMessage && <p className="cloud-inline-error" role="alert">{errorMessage}</p>}
      {data && <PlannerWorkspace data={data} setData={updateWorkspaceData} />}
    </div>
  );
}

function CloudGate({ children }: { children: React.ReactNode }) {
  return (
    <main className="cloud-gate">
      <section className="cloud-gate-card">
        <img className="cloud-gate-logo" src="/assets/brand/drg-logo.jpg" alt="De Regenboog Groep" />
        {children}
      </section>
    </main>
  );
}

function App() {
  return import.meta.env.MODE === "pages" ? <PagesPlannerApp /> : <CloudPlannerApp />;
}

function PlannerWorkspace({ data, setData }: {
  data: AppState;
  setData: Dispatch<SetStateAction<AppState>>;
}) {
  const activePeriod = data.periods.find((period) => period.id === data.activePeriodId) ?? data.periods[0];
  const activePeriodId = activePeriod.id;
  const activeDays = useMemo(
    () => data.days.filter((day) => day.periodId === activePeriodId).sort((a, b) => a.date.localeCompare(b.date)),
    [data.days, activePeriodId],
  );
  const weatherState = usePublishedWeather();
  const frostDates = useMemo(
    () => getFreezingForecastDates(weatherState.snapshot),
    [weatherState.snapshot],
  );
  const [tab, setTab] = useState<Tab>("dashboard");
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [openWidgets, setOpenWidgets] = useState<ToolId[]>([]);
  const [minimizedWidgets, setMinimizedWidgets] = useState<ToolId[]>([]);
  const [activeWidget, setActiveWidget] = useState<ToolId | null>(null);
  const todayKey = dateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const initialPeriod = data.periods.find((period) => period.id === data.activePeriodId) ?? data.periods[0];
    const initialPeriodDays = data.days.filter((day) => day.periodId === initialPeriod.id);
    return initialPeriodDays.find((day) => day.date >= todayKey && day.menu !== "Nog in te vullen")?.date
      ?? initialPeriodDays.find((day) => day.date >= todayKey)?.date
      ?? initialPeriodDays[0]?.date
      ?? todayKey;
  });
  const [plannerDate, setPlannerDate] = useState(() => {
    const initialPeriod = data.periods.find((period) => period.id === data.activePeriodId) ?? data.periods[0];
    const initialDays = data.days.filter((day) => day.periodId === initialPeriod.id);
    const workweekFocusDate = getWorkweekFocusDate(todayKey);
    return initialDays.some((day) => day.date === workweekFocusDate)
      ? workweekFocusDate
      : initialDays.some((day) => day.date === todayKey) ? todayKey : selectedDate;
  });
  const [newIngredient, setNewIngredient] = useState({
    name: "", category: "Overig", gramsPerPerson: 0, scope: "regular" as IngredientScope,
  });
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    const nextDate = activeDays.find((day) => day.date >= todayKey && day.menu !== "Nog in te vullen")?.date
      ?? activeDays.find((day) => day.date >= todayKey)?.date
      ?? activeDays[0]?.date
      ?? todayKey;
    setSelectedDate(nextDate);
    const workweekFocusDate = getWorkweekFocusDate(todayKey);
    setPlannerDate(
      workweekFocusDate >= activePeriod.startDate && workweekFocusDate < activePeriod.endDate
        ? workweekFocusDate
        : todayKey >= activePeriod.startDate && todayKey < activePeriod.endDate ? todayKey : nextDate,
    );
  }, [activePeriodId]);

  const selectedDay = activeDays.find((day) => day.date === selectedDate) ?? activeDays[0];
  const settings = activePeriod.settings ?? data.settings;
  const shopping = useMemo(
    () => shoppingTotals(activeDays, settings, frostDates),
    [activeDays, settings, frostDates],
  );
  const portionTotal = settings.portions.meatGrams + settings.portions.vegetableGrams + settings.portions.starchGrams;

  function openWidget(id: ToolId) {
    setOpenWidgets((current) => current.includes(id) ? current : [...current, id]);
    setMinimizedWidgets((current) => current.filter((item) => item !== id));
    setActiveWidget(id);
    setLauncherOpen(false);
  }

  function closeWidget(id: ToolId) {
    const remaining = openWidgets.filter((item) => item !== id);
    setOpenWidgets(remaining);
    setMinimizedWidgets((current) => current.filter((item) => item !== id));
    setActiveWidget((current) => current === id ? (remaining.filter((item) => !minimizedWidgets.includes(item)).at(-1) ?? null) : current);
  }

  function minimizeWidget(id: ToolId) {
    setMinimizedWidgets((current) => current.includes(id) ? current : [...current, id]);
    setActiveWidget((current) => current === id
      ? (openWidgets.filter((item) => item !== id && !minimizedWidgets.includes(item)).at(-1) ?? null)
      : current);
  }

  function restoreWidget(id: ToolId) {
    setMinimizedWidgets((current) => current.filter((item) => item !== id));
    setActiveWidget(id);
  }

  useEffect(() => {
    if (!launcherOpen) return;
    function handleLauncherEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setLauncherOpen(false);
    }
    window.addEventListener("keydown", handleLauncherEscape);
    return () => window.removeEventListener("keydown", handleLauncherEscape);
  }, [launcherOpen]);

  useEffect(() => {
    if (!activeWidget) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpenWidgets((current) => current.filter((item) => item !== activeWidget));
      setMinimizedWidgets((current) => current.filter((item) => item !== activeWidget));
      setActiveWidget(null);
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [activeWidget]);

  function updateSettings(patch: Partial<AppState["settings"]>) {
    setData((current) => ({
      ...current,
      settings: { ...current.settings, ...patch },
      periods: current.periods.map((period) => period.id === activePeriodId
        ? { ...period, settings: { ...period.settings, ...patch } }
        : period),
    }));
  }

  function updateDay(date: string, patch: Partial<DailyPlan>) {
    setData((current) => ({
      ...current,
      days: current.days.map((day) => day.periodId === activePeriodId && day.date === date ? { ...day, ...patch } : day),
    }));
  }

  function updateIngredient(date: string, id: string, patch: Partial<Ingredient>) {
    const day = activeDays.find((item) => item.date === date);
    if (!day) return;
    updateDay(date, {
      ingredients: day.ingredients.map((item) => item.id === id ? { ...item, ...patch } : item),
    });
  }

  function selectPlanningPeriod(id: string) {
    setData((current) => ({ ...current, activePeriodId: id }));
  }

  function archivePlanningPeriod(id: string, archived: boolean) {
    setData((current) => ({
      ...current,
      periods: current.periods.map((period) => period.id === id
        ? { ...period, status: archived ? "archived" : "active" }
        : period),
    }));
  }

  function createPlanningPeriod(input: CreatePlanningPeriodInput) {
    if (input.startDate >= input.endDate) {
      window.alert("De sluitingsdatum moet na de startdatum liggen.");
      return;
    }
    const overlaps = data.periods.some((period) => input.startDate < period.endDate && input.endDate > period.startDate);
    if (overlaps) {
      window.alert("Deze periode overlapt met een bestaande planning. Kies datums die aansluiten of los van elkaar liggen.");
      return;
    }
    const sourcePeriod = data.periods.find((period) => period.id === input.sourcePeriodId) ?? activePeriod;
    const sourceDays = data.days.filter((day) => day.periodId === sourcePeriod.id);
    const id = input.startDate + "-" + Date.now();
    const period: PlanningPeriod = {
      id,
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      status: "active",
      settings: input.copySettings
        ? { ...sourcePeriod.settings, portions: { ...sourcePeriod.settings.portions } }
        : { ...initialSettings, portions: { ...initialSettings.portions } },
    };
    const sourceByWeekday = new Map<string, DailyPlan[]>();
    sourceDays.filter((day) => day.menu !== "Nog in te vullen").forEach((day) => {
      const weekday = day.weekday.toLocaleLowerCase("nl-NL");
      sourceByWeekday.set(weekday, [...(sourceByWeekday.get(weekday) ?? []), day]);
    });
    const templateUseCounts = new Map<string, number>();
    const newDays: DailyPlan[] = [];
    const cursor = new Date(input.startDate + "T12:00:00");
    const end = new Date(input.endDate + "T12:00:00");
    while (cursor < end) {
      const date = dateKey(cursor);
      const blank = blankDay(date, id);
      const weekday = blank.weekday.toLocaleLowerCase("nl-NL");
      const weekdayTemplates = sourceByWeekday.get(weekday) ?? [];
      const useIndex = templateUseCounts.get(weekday) ?? 0;
      const template = weekdayTemplates.length > 0
        ? weekdayTemplates[useIndex % weekdayTemplates.length]
        : undefined;
      templateUseCounts.set(weekday, useIndex + 1);
      const copied: DailyPlan = template ? {
        ...blank,
        ...(input.copyMenus ? {
          mealType: template.mealType,
          usesRice: template.usesRice,
          riceScope: template.riceScope,
          menu: template.menu,
          separateMenu: template.separateMenu,
          dessert: template.dessert,
        } : {}),
        ingredients: input.copyIngredients
          ? template.ingredients.map((ingredient, index) => ({ ...ingredient, id: date + "-ingredient-" + (index + 1) }))
          : [],
        prepTasks: input.copyTasks
          ? template.prepTasks.map((task, index) => ({ ...task, id: date + "-task-" + (index + 1), done: false }))
          : [],
      } : blank;
      newDays.push(copied);
      cursor.setDate(cursor.getDate() + 1);
    }
    setData((current) => ({
      ...current,
      periods: [...current.periods, period],
      activePeriodId: id,
      days: [...current.days, ...newDays],
    }));
    setTab("planning");
    setSelectedDate(input.startDate);
    setPlannerDate(input.startDate);
  }

  function addIngredient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newIngredient.name.trim() || newIngredient.gramsPerPerson <= 0) return;
    const ingredient: Ingredient = {
      ...newIngredient,
      id: selectedDate + "-" + Date.now(),
      name: newIngredient.name.trim(),
    };
    updateDay(selectedDate, { ingredients: [...selectedDay.ingredients, ingredient] });
    setNewIngredient((current) => ({ ...current, name: "", gramsPerPerson: 0 }));
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newTask.trim()) return;
    const task = { id: selectedDate + "-custom-" + Date.now(), text: newTask.trim(), done: false };
    updateDay(selectedDate, { prepTasks: [...selectedDay.prepTasks, task] });
    setNewTask("");
  }

  function exportBackup() {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), app: "De Regenboog Groep · Keukenplanner", data }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "regenbooggroep-keukenplanner-backup.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { data?: AppState };
        if (parsed.data?.settings && Array.isArray(parsed.data.days)) {
          delete parsed.data.settings.scenario;
          const restoredState = normalizeAppState(parsed.data);
          setData(restoredState);
          const today = dateKey(new Date());
          const restoredPeriodDays = restoredState.days
            .filter((day) => day.periodId === restoredState.activePeriodId)
            .sort((a, b) => a.date.localeCompare(b.date));
          const restoredDate = restoredPeriodDays.find((day) => day.date >= today && day.menu !== "Nog in te vullen")?.date
            ?? restoredPeriodDays.find((day) => day.date >= today)?.date
            ?? restoredPeriodDays[0]?.date
            ?? today;
          setSelectedDate(restoredDate);
          setPlannerDate(today);
          window.alert("Back-up geladen.");
        } else {
          window.alert("Dit bestand bevat geen geldige keukenplanner-back-up.");
        }
      } catch {
        window.alert("Het bestand kon niet worden gelezen.");
      }
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  const selectPlannedDay = (date: string) => {
    setSelectedDate(date);
    setPlannerDate(date);
  };

  const navigateToDay = (date: string) => {
    selectPlannedDay(date);
    setTab("planning");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-main">
          <a className="brand" href="#top" onClick={() => setTab("dashboard")}>
            <img className="brand-logo" src={`${import.meta.env.BASE_URL}assets/brand/drg-logo.jpg`} alt="De Regenboog Groep" />
            <span className="brand-copy">
              <strong>De Regenboog Groep</strong>
              <small>Keukenplanner</small>
              <time className="brand-date" dateTime={dateKey(new Date())}>
                {new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </time>
            </span>
          </a>
          <nav className="main-nav" aria-label="Hoofdnavigatie">
            {tabs.map((item) => item.id === "tools" ? (
              <div className="tools-launcher-wrap" key={item.id}>
                <button type="button" className={launcherOpen || tab === "tools" ? "nav-item active" : "nav-item"}
                  aria-expanded={launcherOpen} aria-haspopup="menu" onClick={() => setLauncherOpen((open) => !open)}>
                  <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
                </button>
                {launcherOpen && (
                  <div className="tools-launcher-menu" role="menu" aria-label="Keukenhulpmiddelen">
                    <div className="tools-launcher-menu-heading">
                      <p className="tools-launcher-heading">Hulpmiddelen</p>
                      <button type="button" className="tools-launcher-close"
                        onClick={() => setLauncherOpen(false)} aria-label="Tools sluiten">×</button>
                    </div>
                    <button type="button" className="tool-launcher-item" role="menuitem" onClick={() => openWidget("calculator")}>
                      <span aria-hidden="true">＋</span><span><strong>Rekenmachine</strong><small>Gewoon rekenen</small></span>
                    </button>
                    <button type="button" className="tool-launcher-item" role="menuitem" onClick={() => openWidget("portions")}>
                      <span aria-hidden="true">⚖</span><span><strong>Porties & hoeveelheden</strong><small>Personen, porties en rijstnorm</small></span>
                    </button>
                    <button type="button" className="tool-launcher-item" role="menuitem" onClick={() => openWidget("capacity")}>
                      <span aria-hidden="true">▥</span><span><strong>Bezetting & capaciteit</strong><small>Keukenuitgangspunten</small></span>
                    </button>
                    <div className="tools-launcher-divider" />
                    <button type="button" className="tool-launcher-item tool-launcher-item-backup" role="menuitem" onClick={() => { setTab("tools"); setLauncherOpen(false); }}>
                      <span aria-hidden="true">↗</span><span><strong>Back-upbeheer</strong><small>Planning downloaden of terugzetten</small></span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button key={item.id} type="button" className={tab === item.id ? "nav-item active" : "nav-item"}
                onClick={() => { setTab(item.id); setLauncherOpen(false); }}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
        <WeatherWidget weatherState={weatherState} />
      </header>

      <main id="top" className="main-wrap">

        {tab === "dashboard" && (
          <Dashboard data={{ ...data, days: activeDays, settings }} frostDates={frostDates}
            onOpenDay={navigateToDay} onOpenPlanning={() => setTab("planning")}
            onOpenShopping={() => setTab("shopping")} onOpenPrep={() => setTab("prep")} />
        )}
        {tab === "planning" && (
          <Planning days={activeDays} settings={settings} periods={data.periods} activePeriod={activePeriod} onSelectPeriod={selectPlanningPeriod} onCreatePeriod={createPlanningPeriod} onArchivePeriod={archivePlanningPeriod} frostDates={frostDates}
            weatherSnapshot={weatherState.snapshot}
            calendarDate={plannerDate} onCalendarDateChange={setPlannerDate}
            onSelect={selectPlannedDay} onUpdate={updateDay}
            newIngredient={newIngredient} setNewIngredient={setNewIngredient} onAddIngredient={addIngredient}
            onUpdateIngredient={updateIngredient}
            onDeleteIngredient={(date, id) => {
              const day = activeDays.find((item) => item.date === date);
              if (day) updateDay(date, { ingredients: day.ingredients.filter((item) => item.id !== id) });
            }} />
        )}
        {tab === "tools" && (
          <div className="tools-page page-stack">
            <BackupTools onExport={exportBackup} onImport={importBackup} />
          </div>
        )}
        {tab === "shopping" && <ShoppingList days={activeDays} settings={settings} shopping={shopping} frostDates={frostDates} onOpenDay={navigateToDay} />}
        {tab === "prep" && (
          <PrepBoard day={selectedDay} selectedDate={selectedDate} days={activeDays} onSelect={setSelectedDate}
            onUpdate={updateDay} newTask={newTask} setNewTask={setNewTask} onAddTask={addTask} />
        )}

        <footer className="app-footer">
          <span>Regenbooggroep Keukenplanner <span className="footer-dot">•</span> versie 0.1</span>
          <span>Wijzigingen worden lokaal in deze browser bewaard.</span>
        </footer>
      </main>

      {activeWidget && (
        <button type="button" className="tool-window-backdrop" aria-label="Hulpmiddel sluiten"
          onClick={() => closeWidget(activeWidget)} />
      )}
      <div className="tool-windows-layer">
        {openWidgets.filter((id) => !minimizedWidgets.includes(id)).map((id) => (
          <ToolWindow key={id} id={id} title={
            id === "calculator" ? "Rekenmachine" : id === "portions" ? "Portiecalculator" : "Bezetting & capaciteit"
          } active={activeWidget === id} onFocus={() => setActiveWidget(id)}
            onClose={() => closeWidget(id)} onMinimize={() => minimizeWidget(id)}>
            {id === "calculator" && <CalculatorWidget active={activeWidget === "calculator"} />}
            {id === "portions" && <PortionCalculator settings={settings} days={activeDays} frostDates={frostDates}
              portionTotal={portionTotal} onUpdateSettings={updateSettings} />}
            {id === "capacity" && <CapacityOverview settings={settings} />}
          </ToolWindow>
        ))}
      </div>
      {minimizedWidgets.length > 0 && (
        <div className="minimized-tools-bar" aria-label="Geminimaliseerde hulpmiddelen">
          {minimizedWidgets.map((id) => (
            <button type="button" key={id} onClick={() => restoreWidget(id)}>
              <span aria-hidden="true">▱</span>{id === "calculator" ? "Rekenmachine" : id === "portions" ? "Portiecalculator" : "Capaciteit"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


function Dashboard({
  data, frostDates, onOpenDay, onOpenPlanning, onOpenShopping, onOpenPrep,
}: {
  data: AppState;
  frostDates: readonly string[];
  onOpenDay: (date: string) => void;
  onOpenPlanning: () => void;
  onOpenShopping: () => void;
  onOpenPrep: () => void;
}) {
  const nextOrder = getNextSligroOrder();
  const upcomingDays = data.days.filter((day) => day.date >= dateKey(new Date()) && day.menu !== "Nog in te vullen").slice(0, 4);
  return (
    <div className="page-stack">
      <div className="dashboard-grid">
        <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">VOLGENDE BESTELRONDE</p><h3>Sligro</h3></div><span className="pill pill-warning">{nextOrder.isToday ? "Vandaag bestellen" : "Gepland"}</span></div>
          <div className="order-callout">
            <div className="calendar-chip"><strong>{nextOrder.orderDate.getDate()}</strong><small>{nextOrder.orderDate.toLocaleDateString("nl-NL", { month: "short" }).toUpperCase()}</small></div>
            <div>
              <strong>{nextOrder.orderDay.charAt(0).toUpperCase() + nextOrder.orderDay.slice(1)} bestellen voor {nextOrder.mealWindow}</strong>
              <p>Levering op {nextOrder.deliveryDay}. De bestelling dekt de maaltijden in dit vaste levervenster.</p>
              <small>Vaste bestelmomenten: zondag, maandag en woensdag.</small>
            </div>
          </div>
          <div className="subtle-note">Sligro levert volgens de keukenafspraak op maandag, dinsdag en donderdag. Controleer feestdagafwijkingen en de cut-off.</div>
        </section>

        <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">SNEL NAAR</p><h3>Dagelijks werk</h3></div></div>
          <div className="dashboard-quick-links">
            <button type="button" onClick={onOpenPlanning}><span aria-hidden="true">▦</span><strong>Dagplanning</strong><small>Menu's en ingrediënten</small></button>
            <button type="button" onClick={onOpenShopping}><span aria-hidden="true">☷</span><strong>Bestellijst</strong><small>Ingrediënten en inkoop</small></button>
            <button type="button" onClick={onOpenPrep}><span aria-hidden="true">✓</span><strong>Mise-en-place</strong><small>Voorbereiding en taken</small></button>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="section-heading"><div><p className="eyebrow">EERSTVOLGENDE DAGEN</p><h3>Menu-overzicht</h3></div><button className="text-button" onClick={onOpenPlanning}>Alle dagen bekijken →</button></div>
        <div className="upcoming-list">
          {upcomingDays.length === 0 ? <p className="microcopy">Er zijn nog geen maaltijden ingepland voor de komende dagen.</p> : null}
          {upcomingDays.map((day) => {
            const counts = peopleForDay(day, data.settings, frostDates);
            const d = new Date(day.date + "T12:00:00");
            return (
              <button className="upcoming-row" key={day.date} onClick={() => onOpenDay(day.date)}>
                <span className="date-block"><strong>{d.getDate()}</strong><small>{d.toLocaleDateString("nl-NL", { month: "short" })}</small></span>
                <span className="upcoming-name"><strong>{day.menu}</strong><small>{day.weekday} · {day.mealType === "maaltijdsoep" ? "Maaltijdsoep" : "Daghap"}</small></span>
                <span className="upcoming-count">{counts.total} porties</span><span className="row-arrow">→</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function CapacityOverview({ settings }: { settings: AppState["settings"] }) {
  const standardTotal = settings.standardPeople + settings.separatePeople;
  const frostTotal = settings.frostStandardPeople + settings.frostSeparatePeople;
  const portionTotal = settings.portions.meatGrams + settings.portions.vegetableGrams + settings.portions.starchGrams;
  return (
    <div className="page-stack">
      <PageTitle eyebrow="TOOLS · KEUKENAFSPRAKEN" title="Bezetting & capaciteit" copy="De vaste uitgangspunten en aantallen zijn hier terug te vinden wanneer je ze nodig hebt." />
      <section className="panel">
        <div className="section-heading"><div><p className="eyebrow">PORTIES & BEZETTING</p><h3>Vaste uitgangspunten</h3></div></div>
        <div className="rule-row"><span>Standaard portie</span><strong>{portionTotal} g p.p.</strong></div>
        <div className="rule-row"><span>Vlees / groente / zetmeel</span><strong>{settings.portions.meatGrams} / {settings.portions.vegetableGrams} / {settings.portions.starchGrams} g</strong></div>
        <div className="rule-row"><span>Rijstnorm</span><strong>{kgLabel(settings.riceBatchGrams)} / {settings.riceBatchServings} porties</strong></div>
        <div className="rule-row"><span>Basisbezetting</span><strong>{standardTotal} personen ({settings.standardPeople} regulier + {settings.separatePeople} apart)</strong></div>
        <div className="rule-row"><span>Bij voorspelde vorst</span><strong>{frostTotal} personen ({settings.frostStandardPeople} regulier + {settings.frostSeparatePeople} apart)</strong></div>
        <p className="microcopy">Bij voorspelde minimumtemperatuur van 0°C of lager past de planner automatisch de koude-dagbezetting toe. Op zaterdag blijft de aparte groep op nul.</p>
      </section>
    </div>
  );
}

function BackupTools({
  onExport, onImport,
}: {
  onExport: () => void;
  onImport: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="page-stack">
      <PageTitle eyebrow="TOOLS · GEGEVENSBEHEER" title="Back-up" copy="Download een reservekopie of zet een eerder opgeslagen keukenplanning terug." />
      <section className="panel">
        <div className="section-heading"><div><p className="eyebrow">LOKALE GEGEVENS</p><h3>Back-up beheren</h3></div></div>
        <p className="panel-copy">De planning wordt op dit moment in deze browser bewaard. Met de knop hieronder download je een JSON van de actuele planning op dit apparaat. Voor een eerste overstap hoef je dus geen eerder back-upbestand te hebben: exporteer nu en importeer dat bestand in de gedeelde planner. De lokale planning blijft hier gewoon bewaard.</p>
        <div className="backup-actions">
          <button className="button button-primary" onClick={onExport}>Download back-up (.json)</button>
          <label className="button button-quiet backup-import-button">Back-up terugzetten<input type="file" accept="application/json,.json" onChange={onImport} /></label>
        </div>
      </section>
    </div>
  );
}

type IngredientDraft = { name: string; category: string; gramsPerPerson: number; scope: IngredientScope };


function FrostPrepAlert({ warning, frostPortions }: { warning: SundayFrostForecast | null; frostPortions: number }) {
  if (!warning) return null;
  return (
    <section className="frost-prep-alert" role="alert">
      <WeatherIcon condition={warning.image ?? "sneeuw"} size={38} />
      <span className="frost-prep-alert-symbol" aria-hidden="true">⚠</span>
      <div>
        <strong>Voorbereiden op zondagvorst</strong>
        <p>Voor zondag {warning.label} wordt een minimum van {warning.minimum}°C voorspeld. De planner rekent die zondag automatisch met de vorstbezetting van {frostPortions} porties. Neem dit mee in de grote Sligro-bestelling van woensdag voor donderdag t/m zondag.</p>
      </div>
    </section>
  );
}


function Planning({
  days, settings, periods, activePeriod, onSelectPeriod, onCreatePeriod, onArchivePeriod, frostDates, weatherSnapshot, calendarDate, onCalendarDateChange, onSelect, onUpdate,
  newIngredient, setNewIngredient, onAddIngredient, onUpdateIngredient, onDeleteIngredient,
}: {
  days: DailyPlan[];
  settings: AppState["settings"];
  periods: PlanningPeriod[];
  activePeriod: PlanningPeriod;
  onSelectPeriod: (id: string) => void;
  onCreatePeriod: (input: CreatePlanningPeriodInput) => void;
  onArchivePeriod: (id: string, archived: boolean) => void;
  frostDates: readonly string[];
  weatherSnapshot: PublishedWeather | null;
  calendarDate: string;
  onCalendarDateChange: (date: string) => void;
  onSelect: (date: string) => void;
  onUpdate: (date: string, patch: Partial<DailyPlan>) => void;
  newIngredient: IngredientDraft;
  setNewIngredient: Dispatch<SetStateAction<IngredientDraft>>;
  onAddIngredient: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateIngredient: (date: string, id: string, patch: Partial<Ingredient>) => void;
  onDeleteIngredient: (date: string, id: string) => void;
}) {
  const [filter, setFilter] = useState<"all" | "daghap" | "maaltijdsoep">("all");
  const visibleDays = days.filter((day) => filter === "all" || day.mealType === filter);
  const selectedDay = days.find((day) => day.date === calendarDate);
  const counts = selectedDay ? peopleForDay(selectedDay, settings, frostDates) : null;
  const selectedWednesdayWarning = selectedDay
    ? getSundayFrostForWednesday(weatherSnapshot, selectedDay.date)
    : null;
  const today = new Date();
  const todayWednesdayWarning = today.getDay() === 3
    ? getSundayFrostForWednesday(weatherSnapshot, dateKey(today))
    : null;
  const frostPrepWarning = selectedWednesdayWarning ?? todayWednesdayWarning;
  const weekDates = getWeekDateKeys(calendarDate);
  const workweekDates = weekDates.slice(0, 5);
  const monthDates = getMonthDateKeys(calendarDate);
  const calendarMonth = new Date(calendarDate + "T12:00:00");
  const monthNumber = calendarMonth.getMonth();
  const monthYear = calendarMonth.getFullYear();
  const dateOutsidePeriod = calendarDate < activePeriod.startDate || calendarDate >= activePeriod.endDate;
  const periodLastDate = new Date(activePeriod.endDate + "T12:00:00");
  periodLastDate.setDate(periodLastDate.getDate() - 1);
  const periodRangeLabel = `${formatDate(activePeriod.startDate, { day: "numeric", month: "long", year: "numeric" })} t/m ${formatDate(dateKey(periodLastDate), { day: "numeric", month: "long", year: "numeric" })}`;

  function chooseCalendarDate(date: string) {
    onCalendarDateChange(date);
    if (days.some((day) => day.date === date)) onSelect(date);
  }

  const [calendarView, setCalendarView] = useState<PlannerView>("week");
  const exportDays = calendarView === "day"
    ? (selectedDay ? [selectedDay] : [])
    : calendarView === "week"
      ? days.filter((day) => workweekDates.includes(day.date))
      : days.filter((day) => {
        const plannedDate = new Date(day.date + "T12:00:00");
        return plannedDate.getMonth() === monthNumber && plannedDate.getFullYear() === monthYear;
      });
  const plannerPeriodLabel = calendarView === "day"
    ? formatDate(calendarDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : calendarView === "week"
      ? `Werkweek ${formatDate(workweekDates[0], { day: "numeric", month: "short" })} t/m ${formatDate(workweekDates[4], { day: "numeric", month: "long", year: "numeric" })}`
      : new Date(calendarDate + "T12:00:00").toLocaleDateString("nl-NL", { month: "long", year: "numeric" });

  function exportPlannerCsv() {
    if (exportDays.length === 0) return;
    const rows: Array<Array<string | number>> = [[
      "Datum", "Weekdag", "Maaltijdtype", "Reguliere maaltijd", "Aparte maaltijd", "Toetje",
      "Status", "Porties totaal", "Rijst", "Rijst voor", "Ingrediënt", "Categorie",
      "Gram per persoon", "Groep", "Benodigd kg", "Keukennotities",
    ]];
    exportDays.forEach((day) => {
      const dayCounts = peopleForDay(day, settings, frostDates);
      const ingredients = day.ingredients.length > 0 ? day.ingredients : [null];
      ingredients.forEach((ingredient) => {
        const amount = ingredient ? ingredientQuantityGrams(ingredient, dayCounts) : 0;
        rows.push([
          day.date,
          day.weekday,
          day.mealType === "maaltijdsoep" ? "Maaltijdsoep" : "Daghap",
          day.menu,
          day.separateMenu,
          day.dessert,
          day.status === "bevestigd" ? "Bevestigd" : "Voorstel",
          dayCounts.total,
          day.usesRice ? "Ja" : "Nee",
          day.usesRice
            ? day.riceScope === "regular" ? "Regulier" : day.riceScope === "separate" ? "Apart" : "Iedereen"
            : "",
          ingredient?.name ?? "",
          ingredient?.category ?? "",
          ingredient?.gramsPerPerson ?? "",
          ingredient
            ? ingredient.scope === "regular" ? "Regulier" : ingredient.scope === "separate" ? "Apart" : "Iedereen"
            : "",
          ingredient ? (amount / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 3 }) : "",
          day.note,
        ]);
      });
    });
    const suffix = calendarView === "month"
      ? calendarDate.slice(0, 7)
      : calendarView === "week"
        ? `${workweekDates[0]}-t-m-${workweekDates[4]}`
        : calendarDate;
    downloadCsvFile(`keukenplanner-${calendarView}-${suffix}.csv`, rows);
  }

  function moveCalendar(direction: -1 | 1) {
    const next = new Date(calendarDate + "T12:00:00");
    if (calendarView === "day") next.setDate(next.getDate() + direction);
    if (calendarView === "week") next.setDate(next.getDate() + direction * 7);
    if (calendarView === "month") {
      next.setDate(1);
      next.setMonth(next.getMonth() + direction);
    }
    const nextDate = dateKey(next);
    onCalendarDateChange(nextDate);
    if (days.some((day) => day.date === nextDate)) onSelect(nextDate);
  }

  function goToToday() {
    const today = dateKey(new Date());
    const focusDate = calendarView === "week" ? getWorkweekFocusDate(today) : today;
    onCalendarDateChange(focusDate);
    if (days.some((day) => day.date === focusDate)) onSelect(focusDate);
  }

  return (
    <div className="page-stack">
      <PageTitle eyebrow="KEUKENPLANNER" title="Planner" copy="Plan en bewerk de maaltijden per dag. Wissel tussen dag-, week- en maandweergave." />
      <FrostPrepAlert warning={frostPrepWarning} frostPortions={settings.frostStandardPeople + settings.frostSeparatePeople} />
      <PlanningPeriodManager periods={periods} activePeriod={activePeriod} onSelect={onSelectPeriod} onCreate={onCreatePeriod} onArchive={onArchivePeriod} />

      <div className="planner-toolbar">
        <div className="planner-view-tabs" role="group" aria-label="Agendaweergave">
          {(["day", "week", "month"] as const).map((view) => (
            <button key={view} type="button" className={calendarView === view ? "planner-view-tab active" : "planner-view-tab"}
              aria-pressed={calendarView === view} onClick={() => setCalendarView(view)}>
              {view === "day" ? "Dag" : view === "week" ? "Week" : "Maand"}
            </button>
          ))}
        </div>
        <div className="planner-date-controls">
          <button type="button" className="planner-arrow" aria-label="Vorige periode" onClick={() => moveCalendar(-1)}>‹</button>
          <button type="button" className="planner-today" onClick={goToToday}>Vandaag</button>
          <strong className="planner-date-heading"><PlannerDateLabel date={calendarDate} view={calendarView} /></strong>
          <button type="button" className="planner-arrow" aria-label="Volgende periode" onClick={() => moveCalendar(1)}>›</button>
        </div>
        <div className="planner-output-actions no-print">
          <button type="button" className="button button-quiet" disabled={exportDays.length === 0}
            onClick={() => printPage("planner")}>Print {calendarView === "day" ? "dag" : calendarView === "week" ? "week" : "maand"}</button>
          <button type="button" className="button button-quiet" disabled={exportDays.length === 0}
            onClick={exportPlannerCsv}>CSV export</button>
        </div>
      </div>

      <div className="planning-layout">
        <section className="day-list panel">
          {calendarView === "day" ? (
            <>
              <div className="section-heading"><h3>Dagen in deze periode</h3><span className="count-badge">{days.length}</span></div>
              <div className="filter-row">
                {(["all", "daghap", "maaltijdsoep"] as const).map((value) => (
                  <button key={value} className={filter === value ? "filter-chip active" : "filter-chip"} onClick={() => setFilter(value)}>
                    {value === "all" ? "Alles" : value === "daghap" ? "Daghap" : "Soep"}
                  </button>
                ))}
              </div>
              <div className="day-list-items">
                {visibleDays.map((day) => {
                  const dayCounts = peopleForDay(day, settings, frostDates);
                  const d = new Date(day.date + "T12:00:00");
                  return (
                    <button key={day.date} type="button" className={calendarDate === day.date ? "day-select selected" : "day-select"}
                      onClick={() => chooseCalendarDate(day.date)}>
                      <span className="day-date"><strong>{d.getDate()}</strong><small>{d.toLocaleDateString("nl-NL", { month: "short" })}</small></span>
                      <span className="day-select-copy"><strong>{day.menu}</strong><small>{day.weekday} · {day.mealType === "maaltijdsoep" ? "Maaltijdsoep" : "Daghap"}{day.prepTasks.length > 0 ? ` · ${day.prepTasks.length} voorbereidingstaken` : ""}</small></span>
                      <span className="day-portions">{dayCounts.total}{frostDates.includes(day.date) ? <small className="frost-count-marker"> · vorst</small> : null}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : calendarView === "week" ? (
            <>
              <div className="section-heading"><h3>Werkweekagenda</h3><span className="count-badge">5 werkdagen</span></div>
              <div className="workweek-agenda">
                {workweekDates.map((date) => {
                  const day = days.find((item) => item.date === date);
                  const parsed = new Date(date + "T12:00:00");
                  const dayCounts = day ? peopleForDay(day, settings, frostDates) : null;
                  const completedTasks = day?.prepTasks.filter((task) => task.done).length ?? 0;
                  const taskTotal = day?.prepTasks.length ?? 0;
                  const menuLabel = !day ? "Buiten planningsperiode"
                    : day.menu === "Nog in te vullen" ? "Menu nog in te vullen" : day.menu;

                  return (
                    <button key={date} type="button"
                      aria-label={`${parsed.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}: ${menuLabel}`}
                      className={`workweek-agenda-day${day ? " in-period" : " outside-period"}${day && day.menu !== "Nog in te vullen" ? " has-menu" : ""}${calendarDate === date ? " selected" : ""}`}
                      onClick={() => chooseCalendarDate(date)}>
                      <span className="workweek-agenda-date">
                        <strong>{parsed.getDate()}</strong>
                        <small>{parsed.toLocaleDateString("nl-NL", { weekday: "short", month: "short" })}</small>
                      </span>
                      <span className="workweek-agenda-copy">
                        <strong className="workweek-agenda-title">{menuLabel}</strong>
                        <small>{day ? `${day.weekday} · ${day.mealType === "maaltijdsoep" ? "Maaltijdsoep" : "Daghap"}` : "Geen dagplanning beschikbaar"}</small>
                        {day?.separateMenu ? <small>Aparte maaltijd: {day.separateMenu}</small> : null}
                        <span className="workweek-agenda-tags">
                          {day ? <span className={day.status === "bevestigd" ? "agenda-tag confirmed" : "agenda-tag"}>{day.status === "bevestigd" ? "Menu bevestigd" : "Voorstel"}</span> : <span className="agenda-tag">Buiten periode</span>}
                          {day && taskTotal > 0 ? <span className="agenda-tag">MEP {completedTasks}/{taskTotal}</span> : null}
                          {frostDates.includes(date) ? <span className="agenda-tag frost">❄ Vorst</span> : null}
                        </span>
                      </span>
                      <span className="workweek-agenda-portions">
                        <strong>{dayCounts ? dayCounts.total : "—"}</strong>
                        <small>{dayCounts ? "porties" : ""}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="section-heading"><h3>Maandoverzicht</h3><span className="count-badge">{days.filter((day) => {
                const dayDate = new Date(day.date + "T12:00:00");
                return dayDate.getMonth() === monthNumber && dayDate.getFullYear() === monthYear;
              }).length} geplande dagen</span></div>
              <div className="calendar-scroll">
              <div className="month-calendar-weekdays">
                {["ma", "di", "wo", "do", "vr", "za", "zo"].map((day) => <span key={day}>{day}</span>)}
              </div>
              <div className="month-calendar-grid">
                {monthDates.map((date) => {
                  const day = days.find((item) => item.date === date);
                  const parsed = new Date(date + "T12:00:00");
                  const outsideMonth = parsed.getMonth() !== monthNumber;
                  return (
                    <button key={date} type="button"
                      aria-label={`${parsed.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}${day ? `: ${day.menu}` : ": buiten de actieve planningsperiode"}`}
                      className={`month-calendar-day${outsideMonth ? " outside-month" : ""}${day ? " has-plan" : " outside-period"}${calendarDate === date ? " selected" : ""}`}
                      onClick={() => chooseCalendarDate(date)}>
                      <span className="month-day-number">{parsed.getDate()}</span>
                      {day ? <small>{day.menu === "Nog in te vullen" ? "Nog in te vullen" : day.menu}</small> : <small>Buiten periode</small>}
                      {day && day.prepTasks.length > 0 ? <small className="calendar-day-meta">{day.prepTasks.filter((task) => !task.done).length} open / {day.prepTasks.length} taken</small> : null}
                      {day && frostDates.includes(date) ? <i aria-label="Vorstverwachting">❄</i> : null}
                    </button>
                  );
                })}
              </div>
              </div>
            </>
          )}
        </section>

        <section className="editor-column">
          {selectedDay && counts ? (
            <>
              <div className="panel editor-panel">
                <div className="section-heading">
                  <div><p className="eyebrow">{formatDate(selectedDay.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p><h3>Menu bewerken</h3></div>
                  <span className={selectedDay.status === "bevestigd" ? "pill pill-success" : "pill pill-neutral"}>{selectedDay.status === "bevestigd" ? "Bevestigd" : "Voorstel"}</span>
                </div>
                <label className="field-label">Type maaltijd</label>
                <div className="choice-row">
                  <button className={selectedDay.mealType === "daghap" ? "choice active" : "choice"} onClick={() => onUpdate(selectedDay.date, { mealType: "daghap" })}>Daghap</button>
                  <button className={selectedDay.mealType === "maaltijdsoep" ? "choice active" : "choice"} onClick={() => onUpdate(selectedDay.date, { mealType: "maaltijdsoep" })}>Maaltijdsoep</button>
                </div>
                <label className="confirm-toggle rice-checkbox"><input type="checkbox" checked={selectedDay.usesRice} onChange={(event) => onUpdate(selectedDay.date, { usesRice: event.target.checked })} /> Rijst op het menu</label>
                <label className="field-label" htmlFor="rice-scope">Rijst berekenen voor</label>
                <select id="rice-scope" className="text-input" value={selectedDay.riceScope} disabled={!selectedDay.usesRice} onChange={(event) => onUpdate(selectedDay.date, { riceScope: event.target.value as IngredientScope })}>
                  <option value="regular">Reguliere groep</option>
                  <option value="separate">Aparte groep</option>
                  <option value="everyone">Iedereen (regulier + apart)</option>
                </select>
                <label className="field-label" htmlFor="main-menu">Reguliere maaltijd</label>
                <input id="main-menu" className="text-input" value={selectedDay.menu} onChange={(event) => onUpdate(selectedDay.date, { menu: event.target.value })} />
                <label className="field-label" htmlFor="separate-menu">Aparte maaltijd (28 personen)</label>
                <input id="separate-menu" className="text-input" placeholder="Vul het aparte gerecht in" value={selectedDay.separateMenu} onChange={(event) => onUpdate(selectedDay.date, { separateMenu: event.target.value })} />
                <p className="microcopy">Op zaterdag worden aparte porties automatisch op 0 gezet. De eisen van de aparte groep zijn nog niet vastgelegd.</p>
                <label className="field-label" htmlFor="dessert">Toetje (optioneel)</label>
                <input id="dessert" className="text-input" placeholder="Bijv. yoghurt, fruit of vla" value={selectedDay.dessert} onChange={(event) => onUpdate(selectedDay.date, { dessert: event.target.value })} />
                <label className="field-label" htmlFor="day-note">Keukennotities</label>
                <textarea id="day-note" className="text-area" rows={3} value={selectedDay.note} onChange={(event) => onUpdate(selectedDay.date, { note: event.target.value })} placeholder="Voorbereiding, bijzonderheden of serveerwijze..." />
                <div className="editor-bottom-row">
                  <div className="count-summary"><strong>{counts.total} porties</strong><small>{counts.regular} regulier · {counts.separate} apart</small></div>
                  <label className="confirm-toggle"><input type="checkbox" checked={selectedDay.status === "bevestigd"} onChange={(event) => onUpdate(selectedDay.date, { status: event.target.checked ? "bevestigd" : "idee" })} /> Menu bevestigd</label>
                </div>
              </div>

              <div className="panel">
                <div className="section-heading"><div><p className="eyebrow">RECEPT → BESTELLIJST</p><h3>Ingrediënten per persoon</h3></div><span className="count-badge">{selectedDay.ingredients.length}</span></div>
                <p className="panel-copy">Voeg ingrediënten toe met het aantal gram per persoon. De planner rekent de benodigde kilo's uit voor de gekozen groep en telt dezelfde ingrediënten over alle dagen bij elkaar op.</p>
                {selectedDay.ingredients.length > 0 && (
                  <div className="ingredient-table">
                    {selectedDay.ingredients.map((ingredient) => {
                      const servings = portionsForScope(ingredient.scope, counts);
                      const amount = ingredientQuantityGrams(ingredient, counts);
                      return (
                        <div className="ingredient-row" key={ingredient.id}>
                          <div className="ingredient-name"><strong>{ingredient.name}</strong><small>{ingredient.category} · {servings} porties · {kgLabel(amount)}</small></div>
                          <input aria-label={"Gram per persoon voor " + ingredient.name} type="number" min="0" value={ingredient.gramsPerPerson} onChange={(event) => onUpdateIngredient(selectedDay.date, ingredient.id, { gramsPerPerson: Math.max(0, Number(event.target.value) || 0) })} />
                          <select aria-label={"Groep voor " + ingredient.name} value={ingredient.scope} onChange={(event) => onUpdateIngredient(selectedDay.date, ingredient.id, { scope: event.target.value as IngredientScope })}>
                            <option value="regular">Regulier</option><option value="separate">Apart</option><option value="everyone">Iedereen</option>
                          </select>
                          <button className="icon-button danger" title="Ingrediënt verwijderen" onClick={() => onDeleteIngredient(selectedDay.date, ingredient.id)}>×</button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <form className="ingredient-form" onSubmit={onAddIngredient}>
                  <input className="text-input" aria-label="Ingrediëntnaam" placeholder="Ingrediënt (bijv. kipdijfilet)" value={newIngredient.name} onChange={(event) => setNewIngredient((current) => ({ ...current, name: event.target.value }))} />
                  <input className="text-input" aria-label="Categorie" placeholder="Categorie" list="shopping-category-suggestions" value={newIngredient.category} onChange={(event) => setNewIngredient((current) => ({ ...current, category: event.target.value }))} />
                  <datalist id="shopping-category-suggestions">
                    {SHOPPING_CATEGORY_SUGGESTIONS.map((category) => <option value={category} key={category} />)}
                  </datalist>
                  <input className="text-input grams-input" aria-label="Gram per persoon" type="number" min="0" placeholder="g p.p." value={newIngredient.gramsPerPerson || ""} onChange={(event) => setNewIngredient((current) => ({ ...current, gramsPerPerson: Number(event.target.value) || 0 }))} />
                  <select className="text-input" aria-label="Groep" value={newIngredient.scope} onChange={(event) => setNewIngredient((current) => ({ ...current, scope: event.target.value as IngredientScope }))}>
                    <option value="regular">Regulier</option><option value="separate">Apart</option><option value="everyone">Iedereen</option>
                  </select>
                  <button className="button button-primary" type="submit">+ Ingrediënt</button>
                </form>
                <p className="microcopy">Gebruik de droge inkoophoeveelheid. Voor rijst kun je in de Calculator ook de norm van 2 kg per 30 personen gebruiken.</p>
              </div>
            </>
          ) : (
            <section className="empty-state planner-empty-state">
              <span className="empty-icon">▦</span>
              <h4>{dateOutsidePeriod ? "Buiten deze planningsperiode" : "Geen dagplanning beschikbaar"}</h4>
              <p>{dateOutsidePeriod
                ? `${formatDate(calendarDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} valt buiten ${activePeriod.name}. Deze planning loopt van ${periodRangeLabel}. Selecteer een andere planning of maak een nieuwe periode aan via het blok hierboven.`
                : `Voor ${formatDate(calendarDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} is nog geen dagplanning beschikbaar.`}</p>
              <button type="button" className="button button-quiet" onClick={goToToday}>Terug naar vandaag</button>
            </section>
          )}
        </section>
      </div>

      <article className="print-document planner-print-document" aria-hidden="true">
        <h1>Keukenplanner</h1>
        <p className="print-document-subtitle">{plannerPeriodLabel}</p>
        {exportDays.length === 0 ? (
          <p>Geen maaltijden gepland voor deze selectie.</p>
        ) : exportDays.map((day) => {
          const dayCounts = peopleForDay(day, settings, frostDates);
          return (
            <section className="print-day-section" key={day.date}>
              <header className="print-day-heading">
                <h2>{formatDate(day.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
                <span>{dayCounts.total} porties · {day.status === "bevestigd" ? "Bevestigd" : "Voorstel"}</span>
              </header>
              <p><strong>Maaltijd:</strong> {day.menu}</p>
              {day.separateMenu && <p><strong>Aparte maaltijd:</strong> {day.separateMenu}</p>}
              {day.dessert && <p><strong>Toetje:</strong> {day.dessert}</p>}
              {day.usesRice && <p><strong>Rijst:</strong> Ja · {day.riceScope === "regular" ? "reguliere groep" : day.riceScope === "separate" ? "aparte groep" : "iedereen"}</p>}
              {day.note && <p><strong>Keukennotities:</strong> {day.note}</p>}
              <h3>Ingrediënten</h3>
              <table className="print-data-table">
                <thead><tr><th>Ingrediënt</th><th>Categorie</th><th>Gram p.p.</th><th>Groep</th><th>Benodigd</th></tr></thead>
                <tbody>
                  {day.ingredients.length === 0 ? (
                    <tr><td colSpan={5}>Nog geen ingrediënten toegevoegd.</td></tr>
                  ) : day.ingredients.map((ingredient) => {
                    const amount = ingredientQuantityGrams(ingredient, dayCounts);
                    return (
                      <tr key={ingredient.id}>
                        <td>{ingredient.name}</td>
                        <td>{ingredient.category}</td>
                        <td>{ingredient.gramsPerPerson} g</td>
                        <td>{ingredient.scope === "regular" ? "Regulier" : ingredient.scope === "separate" ? "Apart" : "Iedereen"}</td>
                        <td>{kgLabel(amount)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        })}
      </article>
    </div>
  );
}

function PortionCalculator({
  settings, days, frostDates, portionTotal, onUpdateSettings,
}: {
  settings: AppState["settings"];
  days: DailyPlan[];
  frostDates: readonly string[];
  portionTotal: number;
  onUpdateSettings: (patch: Partial<AppState["settings"]>) => void;
}) {
  const regular = settings.standardPeople;
  const separate = settings.separatePeople;
  const dayTotal = regular + separate;
  const frostTotal = settings.frostStandardPeople + settings.frostSeparatePeople;
  const periodTotal = periodPortions(days, settings, frostDates);
  const coldDays = days.filter((day) => frostDates.includes(day.date));
  const riceDays = days.filter((day) => day.usesRice);
  const riceServings = riceDays.reduce((sum, day) => sum + portionsForScope(day.riceScope, peopleForDay(day, settings, frostDates)), 0);
  const riceForDay = riceNeededGrams(regular, settings.riceBatchGrams, settings.riceBatchServings);
  const riceForPeriod = riceNeededGrams(riceServings, settings.riceBatchGrams, settings.riceBatchServings);
  return (
    <div className="page-stack">
      <PageTitle eyebrow="PORTIES, GRAMMEN & OPSCHALEN" title="Portiecalculator" copy="Pas aantallen en uitgangspunten aan. Alle dagtotalen en de bestellijst rekenen direct mee." />
      <div className="calculator-grid">
        <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">BEZOEKERS</p><h3>Basis- en koude-dagporties</h3></div><span className="pill pill-neutral">{coldDays.length} vorstdagen</span></div>
          <div className="scenario-input-group">
            <div className="subheading">Basisdag · {dayTotal} personen</div>
            <div className="input-grid">
              <NumberField label="Regulier" value={settings.standardPeople} onChange={(value) => onUpdateSettings({ standardPeople: value })} suffix="personen" />
              <NumberField label="Apart" value={settings.separatePeople} onChange={(value) => onUpdateSettings({ separatePeople: value })} suffix="personen" />
            </div>
            <div className="subheading frost-heading">Bij voorspelde vorst · {frostTotal} personen</div>
            <div className="input-grid">
              <NumberField label="Regulier" value={settings.frostStandardPeople} onChange={(value) => onUpdateSettings({ frostStandardPeople: value })} suffix="personen" />
              <NumberField label="Apart" value={settings.frostSeparatePeople} onChange={(value) => onUpdateSettings({ frostSeparatePeople: value })} suffix="personen" />
            </div>
            <div className="total-band"><span>Automatische toepassing</span><strong>{coldDays.length} vorstdagen</strong></div>
            <p className="microcopy">Zodra de weersverwachting voor een kookdag 0°C of lager aangeeft, rekent die dag met de koude-dagporties. Andere dagen blijven op de basisbezetting.</p>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">PORTIEOPBOUW</p><h3>Gram per persoon</h3></div><span className={portionTotal === 500 ? "pill pill-success" : "pill pill-warning"}>{portionTotal} g totaal</span></div>
          <div className="number-stack">
            <NumberField label="Vlees / eiwit" value={settings.portions.meatGrams} onChange={(value) => onUpdateSettings({ portions: { ...settings.portions, meatGrams: value } })} />
            <NumberField label="Groente" value={settings.portions.vegetableGrams} onChange={(value) => onUpdateSettings({ portions: { ...settings.portions, vegetableGrams: value } })} />
            <NumberField label="Pasta / rijst / aardappel" value={settings.portions.starchGrams} onChange={(value) => onUpdateSettings({ portions: { ...settings.portions, starchGrams: value } })} />
          </div>
          <div className="portion-bar">
            <span style={{ width: (portionTotal > 0 ? settings.portions.meatGrams / portionTotal * 100 : 0) + "%" }} />
            <span style={{ width: (portionTotal > 0 ? settings.portions.vegetableGrams / portionTotal * 100 : 0) + "%" }} />
            <span style={{ width: (portionTotal > 0 ? settings.portions.starchGrams / portionTotal * 100 : 0) + "%" }} />
          </div>
          <p className="microcopy">Dit is een richtlijn voor de portie-opbouw. Gebruik bij bestellingen de droge/rauwe hoeveelheid per ingrediënt, niet automatisch 200 g droge rijst of pasta.</p>
        </section>

        <section className="panel rice-panel">
          <div className="section-heading"><div><p className="eyebrow">PRAKTIJKNORM</p><h3>Rijstcalculator</h3></div><span className="pill pill-success">Droog gewicht</span></div>
          <p className="panel-copy">Startpunt: 2 kg droge rijst voor 30 personen. Pas de norm aan als je eigen recept anders uitkomt.</p>
          <div className="input-grid">
            <NumberField label="Rijst (droog)" value={settings.riceBatchGrams} onChange={(value) => onUpdateSettings({ riceBatchGrams: value })} suffix="gram" />
            <NumberField label="Voor aantal personen" value={settings.riceBatchServings} onChange={(value) => onUpdateSettings({ riceBatchServings: value })} suffix="personen" />
          </div>
          <div className="rice-results">
            <div><small>Voor één reguliere maaltijd</small><strong>{kgLabel(riceForDay)}</strong><span>{settings.standardPeople} personen</span></div>
            <div><small>Voor geplande rijstdagen</small><strong>{kgLabel(riceForPeriod)}</strong><span>{riceServings} porties · {riceDays.length} dagen</span></div>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">INKOOP & PRODUCTIE</p><h3>Periode in cijfers</h3></div></div>
          <div className="big-total">{periodTotal.toLocaleString("nl-NL")} <small>porties</small></div>
          <div className="rule-row"><span>Totale portiemassa (richtlijn)</span><strong>{kgLabel(periodTotal * portionTotal)}</strong></div>
          <div className="rule-row"><span>Basisbezetting</span><strong>{dayTotal}</strong></div>
          <div className="rule-row"><span>Koude-dagbezetting</span><strong>{frostTotal}</strong></div>
          <div className="rule-row"><span>Automatisch opgeschaalde dagen</span><strong>{coldDays.length}</strong></div>
          <p className="microcopy">De periodeberekening telt alle dagen in de actieve planning op en zet de aparte groep op zaterdag automatisch op nul.</p>
        </section>
      </div>
    </div>
  );
}

function ShoppingList({
  days, settings, shopping, frostDates, onOpenDay,
}: {
  days: DailyPlan[];
  settings: AppState["settings"];
  shopping: ReturnType<typeof shoppingTotals>;
  frostDates: readonly string[];
  onOpenDay: (date: string) => void;
}) {
  const [selectedGroup, setSelectedGroup] = useState<"all" | SligroOrderGroupId>("all");
  const nextOrder = getNextSligroOrder();
  const selectedDays = selectedGroup === "all"
    ? days
    : days.filter((day) => getOrderGroupForMealDate(day.date) === selectedGroup);
  const rows = selectedGroup === "all"
    ? shopping
    : shoppingTotals(selectedDays, settings, frostDates);
  const allHaveIngredients = selectedDays.length > 0 && selectedDays.every((day) => day.ingredients.length > 0);

  function exportRows() {
    if (rows.length === 0) return;
    const lines = [["Ingrediënt", "Categorie", "Hoeveelheid (kg)", "Dagen"], ...rows.map((item) => [item.name, item.category, (item.grams / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 2 }), item.dates.join(", ")])];
    const csv = lines.map((row) => row.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "regenbooggroep-bestellijst.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page-stack">
      <PageTitle eyebrow="SLIGRO & INKOOP" title="Bestellijst" copy="De ingrediënten worden gegroepeerd per vast Sligro-bestelvenster. Vorstporties tellen automatisch mee op de dagen waarop vorst wordt voorspeld." />
      <section className="order-banner">
        <div className="calendar-chip"><strong>{nextOrder.orderDate.getDate()}</strong><small>{nextOrder.orderDate.toLocaleDateString("nl-NL", { month: "short" }).toUpperCase()}</small></div>
        <div>
          <strong>{nextOrder.isToday ? "Vandaag bestellen" : `Volgende bestelling: ${nextOrder.dateLabel}`}</strong>
          <p>Bestel op {nextOrder.orderDay} voor levering op {nextOrder.deliveryDay}; deze ronde is voor {nextOrder.mealWindow}.</p>
          <small>Vaste bestelcyclus: zondag, maandag en woensdag. Sligro levert maandag, dinsdag en donderdag.</small>
        </div>
        <span className="pill pill-warning">{nextOrder.isToday ? "Actie vandaag" : "Volgende ronde"}</span>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div><p className="eyebrow">GEAGGREGEERDE INKOOP</p><h3>Ingrediënten en hoeveelheden</h3></div>
          <div className="topbar-actions"><button className="button button-quiet" onClick={exportRows} disabled={rows.length === 0}>CSV export</button><button className="button button-quiet" onClick={() => window.print()}>Print lijst</button></div>
        </div>
        <div className="filter-row order-group-filters">
          <button className={selectedGroup === "all" ? "filter-chip active" : "filter-chip"} onClick={() => setSelectedGroup("all")}>Hele periode</button>
          {SLIGRO_ORDER_GROUPS.map((group) => (
            <button key={group.id} className={selectedGroup === group.id ? "filter-chip active" : "filter-chip"} onClick={() => setSelectedGroup(group.id)}>
              {group.orderDay} → {group.mealWindow}
            </button>
          ))}
        </div>
        <p className="order-window-note">
          {selectedGroup === "all"
            ? "Alle geplande dagen samengevoegd."
            : `Deze lijst bevat de maaltijden voor ${SLIGRO_ORDER_GROUPS.find((group) => group.id === selectedGroup)?.mealWindow ?? ""}.`}
        </p>
        {rows.length === 0 ? (
          <div className="empty-state"><span className="empty-icon">☷</span><h4>De bestellijst is nog leeg</h4>
            <p>Open een dag in de dagplanning en voeg ingrediënten toe met gram per persoon. De benodigde kilo's verschijnen hier automatisch.</p>
            <button className="button button-primary" onClick={() => onOpenDay(days[0].date)}>Ingrediënten invoeren</button>
          </div>
        ) : (
          <div className="shopping-table">
            <div className="shopping-head"><span>Ingrediënt</span><span>Categorie</span><span>Benodigd</span><span>Dagen</span></div>
            {rows.map((item) => (
              <div className="shopping-row" key={item.key}>
                <strong>{item.name}</strong>
                <div className="shopping-category-cell">
                  {getShoppingCategoryIcon(item.category) ? (
                    <CustomIcon name={getShoppingCategoryIcon(item.category)!} size={30} />
                  ) : null}
                  <span>{item.category || "Overig"}</span>
                </div>
                <b>{kgLabel(item.grams)}</b>
                <small>{item.dates.map((date) => new Date(date + "T12:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "short" })).join(", ")}</small>
              </div>
            ))}
          </div>
        )}
        <p className="microcopy">
          {allHaveIngredients ? "Alle dagen in dit bestelvenster hebben ingrediënten ingevoerd." : "Niet alle dagen in dit bestelvenster hebben al ingrediënten; deze lijst is dus nog niet compleet."}
          {selectedGroup !== "all" && selectedDays.some((day) => frostDates.includes(day.date)) ? " Vorstporties zijn automatisch meegerekend." : ""}
        </p>
      </section>

      <section className="panel">
        <div className="section-heading"><div><p className="eyebrow">VASTE BESTELCYCLUS</p><h3>Wanneer bestellen we?</h3></div></div>
        <div className="delivery-grid">
          {SLIGRO_ORDER_GROUPS.map((group) => (
            <div className={group.id === "wednesday" ? "delivery-item highlighted" : "delivery-item"} key={group.id}>
              <span>Bestellen op {group.orderDay}</span>
              <strong>Levering {group.deliveryDay}</strong>
              <small>Voor de maaltijden van {group.mealWindow}.</small>
            </div>
          ))}
        </div>
        <p className="microcopy">Rond feestdagen kunnen openingstijden en bestelsluitingen afwijken; controleer dat tijdig bij Sligro.</p>
      </section>
    </div>
  );
}

function PrepBoard({
  day, selectedDate, days, onSelect, onUpdate, newTask, setNewTask, onAddTask,
}: {
  day: DailyPlan;
  selectedDate: string;
  days: DailyPlan[];
  onSelect: (date: string) => void;
  onUpdate: (date: string, patch: Partial<DailyPlan>) => void;
  newTask: string;
  setNewTask: (value: string) => void;
  onAddTask: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const completed = day.prepTasks.filter((task) => task.done).length;

  function exportPrepCsv() {
    const rows: Array<Array<string | number>> = [
      ["Datum", "Weekdag", "Menu", "Taak", "Gereed"],
      ...(day.prepTasks.length > 0
        ? day.prepTasks.map((task) => [
          day.date, day.weekday, day.menu, task.text, task.done ? "Ja" : "Nee",
        ])
        : [[day.date, day.weekday, day.menu, "Nog geen taken toegevoegd", ""]]),
    ];
    downloadCsvFile(`mise-en-place-${day.date}.csv`, rows);
  }

  return (
    <div className="page-stack">
      <PageTitle eyebrow="DAGELIJKSE KEUKENROUTINE" title="Mise-en-place" copy="Een afvinkbare werklijst per kookdag. Gebruik deze op de telefoon of print de lijst voor in de keuken." />
      <div className="prep-layout">
        <section className="panel prep-date-panel">
          <label className="field-label" htmlFor="prep-date">Kies kookdag</label>
          <select id="prep-date" className="text-input" value={selectedDate} onChange={(event) => onSelect(event.target.value)}>
            {days.map((item) => <option key={item.date} value={item.date}>{item.weekday} {new Date(item.date + "T12:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long" })}</option>)}
          </select>
          <div className="prep-date-highlight"><strong>{formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</strong><span>{day.menu}</span></div>
          <div className="progress-track"><span style={{ width: (day.prepTasks.length ? completed / day.prepTasks.length * 100 : 0) + "%" }} /></div>
          <strong className="progress-label">{completed} van {day.prepTasks.length} taken gereed</strong>
        </section>
        <section className="panel">
          <div className="section-heading prep-board-heading">
            <div><p className="eyebrow">WERKLIJST</p><h3>Voorbereiding & uitgifte</h3></div>
            <div className="prep-output-actions no-print">
              <button type="button" className="button button-quiet" onClick={() => printPage("prep")}>Print daglijst</button>
              <button type="button" className="button button-quiet" onClick={exportPrepCsv}>CSV export</button>
            </div>
            <span className="pill pill-neutral">{Math.round(day.prepTasks.length ? completed / day.prepTasks.length * 100 : 0)}%</span>
          </div>
          <div className="task-list">
            {day.prepTasks.map((task) => (
              <label className={task.done ? "task-row done" : "task-row"} key={task.id}>
                <input type="checkbox" checked={task.done} onChange={(event) => onUpdate(day.date, { prepTasks: day.prepTasks.map((item) => item.id === task.id ? { ...item, done: event.target.checked } : item) })} />
                <span>{task.text}</span>
                <button type="button" className="icon-button danger" aria-label="Taak verwijderen" onClick={(event) => {
                  event.preventDefault();
                  onUpdate(day.date, { prepTasks: day.prepTasks.filter((item) => item.id !== task.id) });
                }}>×</button>
              </label>
            ))}
          </div>
          <form className="task-add-form" onSubmit={onAddTask}>
            <input className="text-input" value={newTask} onChange={(event) => setNewTask(event.target.value)} placeholder="Eigen taak toevoegen..." />
            <button className="button button-primary" type="submit">+ Taak</button>
          </form>
        </section>
      </div>

      <article className="print-document prep-print-document" aria-hidden="true">
        <h1>Mise-en-place</h1>
        <p className="print-document-subtitle">{formatDate(day.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        <h2>{day.menu}</h2>
        <p>{completed} van {day.prepTasks.length} taken gereed</p>
        {day.note && <p><strong>Keukennotities:</strong> {day.note}</p>}
        {day.prepTasks.length === 0 ? (
          <p>Er zijn nog geen voorbereidingstaken toegevoegd voor deze dag.</p>
        ) : (
          <ul className="print-task-list">
            {day.prepTasks.map((task) => (
              <li key={task.id}>
                <span className="print-task-check" aria-hidden="true">{task.done ? "☑" : "☐"}</span>
                <span>{task.text}</span>
                <small>{task.done ? "Gereed" : "Open"}</small>
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}

function PageTitle({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return <div className="page-title"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2><p>{copy}</p></div>;
}

export default App;