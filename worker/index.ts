import type {
  AppSettings, AppState, DailyPlan, Ingredient, IngredientScope, PlanningPeriod, PrepTask,
} from "../src/types";

interface Env {
  DB: D1Database;
  APP_ACCESS_PIN: string;
  APP_SESSION_SECRET: string;
  APP_PIN_LIMITER_SECRET: string;
  APP_SESSION_HOURS: string;
}
interface PlannerStateRow {
  settings_json: string;
  active_period_id: string | null;
  revision: number;
  updated_at: string;
}
interface PeriodRow {
  id: string; name: string; start_date: string; end_date: string;
  status: PlanningPeriod["status"]; settings_json: string;
}
interface DailyPlanRow {
  period_id: string; date: string; weekday: string; meal_type: DailyPlan["mealType"];
  uses_rice: number; rice_scope: IngredientScope; menu: string; separate_menu: string;
  dessert: string; note: string; status: DailyPlan["status"];
}
interface IngredientRow {
  id: string; period_id: string; date: string; name: string; category: string;
  grams_per_person: number; scope: IngredientScope;
}
interface PrepTaskRow {
  id: string; period_id: string; date: string; text: string; done: number;
}
interface PinAttemptRow { failure_count: number; blocked_until: number | null; }

const COOKIE_NAME = "__Host-regenboog_session";
const MAX_JSON_BYTES = 1_000_000;
const LOGIN_WINDOW_SECONDS = 900;
const MAX_FAILED_ATTEMPTS = 5;
const LOGIN_BLOCK_SECONDS = 900;
const MIN_SECRET_LENGTH = 32;
const encoder = new TextEncoder();
const commonHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...commonHeaders,
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength;
}
function isFiniteNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}
function isInteger(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}
function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function isScope(value: unknown): value is IngredientScope {
  return value === "regular" || value === "separate" || value === "everyone";
}
function isAppSettings(value: unknown): value is AppSettings {
  if (!isRecord(value) || !isRecord(value.portions)) return false;
  const fields = [
    value.standardPeople, value.separatePeople, value.frostStandardPeople,
    value.frostSeparatePeople, value.riceBatchGrams, value.riceBatchServings,
    value.portions.meatGrams, value.portions.vegetableGrams, value.portions.starchGrams,
  ];
  if (!fields.every((field) => isFiniteNumber(field, 0, 1_000_000))) return false;
  if (![value.standardPeople, value.separatePeople, value.frostStandardPeople, value.frostSeparatePeople]
    .every((field) => Number.isInteger(field))) return false;
  if (!Number.isInteger(value.riceBatchServings) || Number(value.riceBatchServings) < 1) return false;
  if (value.scenario !== undefined && value.scenario !== "normal" && value.scenario !== "frost") return false;
  return true;
}
function isIngredient(value: unknown): value is Ingredient {
  return isRecord(value) &&
    isString(value.id, 128) && value.id.length > 0 &&
    isString(value.name, 180) && value.name.trim().length > 0 &&
    isString(value.category, 80) &&
    isFiniteNumber(value.gramsPerPerson, 0, 1_000_000) &&
    isScope(value.scope);
}
function isPrepTask(value: unknown): value is PrepTask {
  return isRecord(value) &&
    isString(value.id, 128) && value.id.length > 0 &&
    isString(value.text, 2_000) && value.text.trim().length > 0 &&
    typeof value.done === "boolean";
}
function isPlanningPeriod(value: unknown): value is PlanningPeriod {
  return isRecord(value) &&
    isString(value.id, 128) && value.id.length > 0 &&
    isString(value.name, 160) && value.name.trim().length > 0 &&
    isDateKey(value.startDate) && isDateKey(value.endDate) &&
    value.startDate < value.endDate &&
    (value.status === "active" || value.status === "archived") &&
    isAppSettings(value.settings);
}
function isDailyPlan(value: unknown): value is DailyPlan {
  return isRecord(value) &&
    (value.periodId === undefined || (isString(value.periodId, 128) && value.periodId.length > 0)) &&
    isDateKey(value.date) &&
    isString(value.weekday, 32) &&
    (value.mealType === "daghap" || value.mealType === "maaltijdsoep") &&
    typeof value.usesRice === "boolean" &&
    isScope(value.riceScope) &&
    isString(value.menu, 1_000) &&
    isString(value.separateMenu, 1_000) &&
    isString(value.dessert, 500) &&
    isString(value.note, 4_000) &&
    (value.status === "idee" || value.status === "bevestigd") &&
    Array.isArray(value.ingredients) && value.ingredients.length <= 250 && value.ingredients.every(isIngredient) &&
    Array.isArray(value.prepTasks) && value.prepTasks.length <= 250 && value.prepTasks.every(isPrepTask);
}

function validateAppState(input: unknown): AppState | null {
  if (!isRecord(input) ||
      !isAppSettings(input.settings) ||
      !Array.isArray(input.periods) || input.periods.length < 1 || input.periods.length > 100 ||
      !Array.isArray(input.days) || input.days.length > 1_000 ||
      !isString(input.activePeriodId, 128)) return null;
  if (!input.periods.every(isPlanningPeriod) || !input.days.every(isDailyPlan)) return null;

  const periods = input.periods as PlanningPeriod[];
  const days = input.days as DailyPlan[];
  const periodById = new Map<string, PlanningPeriod>();
  for (const period of periods) {
    if (periodById.has(period.id)) return null;
    periodById.set(period.id, period);
  }
  if (!periodById.has(input.activePeriodId)) return null;

  const seenDays = new Set<string>();
  const seenIngredientIds = new Set<string>();
  const seenTaskIds = new Set<string>();
  const normalizedDays: DailyPlan[] = [];
  let ingredientCount = 0;
  let taskCount = 0;

  for (const day of days) {
    const periodId = day.periodId ?? input.activePeriodId;
    const period = periodById.get(periodId);
    if (!period || day.date < period.startDate || day.date >= period.endDate) return null;
    const dayKey = periodId + "\u0000" + day.date;
    if (seenDays.has(dayKey)) return null;
    seenDays.add(dayKey);

    for (const ingredient of day.ingredients) {
      if (seenIngredientIds.has(ingredient.id)) return null;
      seenIngredientIds.add(ingredient.id);
      ingredientCount += 1;
    }
    for (const task of day.prepTasks) {
      if (seenTaskIds.has(task.id)) return null;
      seenTaskIds.add(task.id);
      taskCount += 1;
    }
    if (ingredientCount > 10_000 || taskCount > 10_000) return null;
    normalizedDays.push({ ...day, periodId });
  }

  return {
    settings: input.settings,
    periods,
    days: normalizedDays,
    activePeriodId: input.activePeriodId,
  };
}

function parseJson<T>(value: string, fallback: T): T {
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function randomToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}
async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toBase64Url(new Uint8Array(signature));
}
function constantTimeEqual(left: string, right: string): boolean {
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}
function sessionHours(env: Env): number {
  const configured = Number(env.APP_SESSION_HOURS);
  return Number.isFinite(configured) ? Math.min(24, Math.max(1, Math.floor(configured))) : 12;
}
function getCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator >= 0 && part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return null;
}
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
async function readJsonBody(request: Request): Promise<unknown | null> {
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return null;
  const length = Number(request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(length) && length > MAX_JSON_BYTES) return null;
  const text = await request.text();
  if (encoder.encode(text).byteLength > MAX_JSON_BYTES) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}
function requireSecrets(env: Env): boolean {
  return /^\d{4}$/.test(env.APP_ACCESS_PIN ?? "") &&
    (env.APP_SESSION_SECRET?.length ?? 0) >= MIN_SECRET_LENGTH &&
    (env.APP_PIN_LIMITER_SECRET?.length ?? 0) >= MIN_SECRET_LENGTH;
}
async function clientHash(request: Request, env: Env): Promise<string> {
  const address = request.headers.get("CF-Connecting-IP") ?? "local-development";
  return hmac(env.APP_PIN_LIMITER_SECRET, "pin-limiter:" + address);
}
async function isRateLimited(env: Env, hash: string, now: number): Promise<number> {
  const row = await env.DB.prepare("SELECT blocked_until FROM pin_attempts WHERE client_hash = ?")
    .bind(hash).first<{ blocked_until: number | null }>();
  return row?.blocked_until && row.blocked_until > now ? row.blocked_until - now : 0;
}
async function recordFailedPin(env: Env, hash: string, now: number): Promise<PinAttemptRow> {
  const timestamp = new Date(now * 1_000).toISOString();
  const result = await env.DB.prepare(String.raw`
    INSERT INTO pin_attempts (client_hash, failure_count, window_started_at, blocked_until, updated_at)
    VALUES (?, 1, ?, NULL, ?)
    ON CONFLICT(client_hash) DO UPDATE SET
      failure_count = CASE
        WHEN excluded.window_started_at - pin_attempts.window_started_at >= 900 THEN 1
        ELSE pin_attempts.failure_count + 1
      END,
      window_started_at = CASE
        WHEN excluded.window_started_at - pin_attempts.window_started_at >= 900 THEN excluded.window_started_at
        ELSE pin_attempts.window_started_at
      END,
      blocked_until = CASE
        WHEN pin_attempts.blocked_until > excluded.window_started_at THEN pin_attempts.blocked_until
        WHEN (
          CASE
            WHEN excluded.window_started_at - pin_attempts.window_started_at >= 900 THEN 1
            ELSE pin_attempts.failure_count + 1
          END
        ) >= 5 THEN excluded.window_started_at + 900
        ELSE NULL
      END,
      updated_at = excluded.updated_at
    RETURNING failure_count, blocked_until
  `).bind(hash, now, timestamp).first<PinAttemptRow>();
  if (!result) throw new Error("PIN limiter did not return an updated state.");
  return result;
}
async function hasValidSession(request: Request, env: Env): Promise<boolean> {
  const token = getCookie(request, COOKIE_NAME);
  if (!token || !/^[A-Za-z0-9_-]{40,50}$/.test(token)) return false;
  if ((env.APP_SESSION_SECRET?.length ?? 0) < MIN_SECRET_LENGTH) return false;
  const tokenHash = await hmac(env.APP_SESSION_SECRET, "session:" + token);
  const now = Math.floor(Date.now() / 1_000);
  const row = await env.DB.prepare(
    "SELECT token_hash FROM planner_sessions WHERE token_hash = ? AND expires_at > ?",
  ).bind(tokenHash, now).first<{ token_hash: string }>();
  return Boolean(row?.token_hash);
}

async function readPlanner(env: Env): Promise<{
  initialized: boolean; revision: number; updatedAt: string | null; data: AppState | null;
}> {
  const result = await env.DB.batch([
    env.DB.prepare("SELECT settings_json, active_period_id, revision, updated_at FROM planner_state WHERE id = 1"),
    env.DB.prepare("SELECT id, name, start_date, end_date, status, settings_json FROM planning_periods ORDER BY start_date, id"),
    env.DB.prepare("SELECT period_id, date, weekday, meal_type, uses_rice, rice_scope, menu, separate_menu, dessert, note, status FROM daily_plans ORDER BY date, period_id"),
    env.DB.prepare("SELECT id, period_id, date, name, category, grams_per_person, scope FROM ingredients ORDER BY sort_order, id"),
    env.DB.prepare("SELECT id, period_id, date, text, done FROM prep_tasks ORDER BY sort_order, id"),
  ]);

  const stateRows = (result[0].results ?? []) as unknown as PlannerStateRow[];
  const state = stateRows[0];
  if (!state) throw new Error("Planner state has not been initialized.");
  if (!state.active_period_id) {
    return { initialized: false, revision: Number(state.revision), updatedAt: state.updated_at ?? null, data: null };
  }

  const periodRows = (result[1].results ?? []) as unknown as PeriodRow[];
  const dayRows = (result[2].results ?? []) as unknown as DailyPlanRow[];
  const ingredientRows = (result[3].results ?? []) as unknown as IngredientRow[];
  const taskRows = (result[4].results ?? []) as unknown as PrepTaskRow[];

  const periods: PlanningPeriod[] = periodRows.map((row) => ({
    id: row.id, name: row.name, startDate: row.start_date, endDate: row.end_date,
    status: row.status, settings: parseJson<AppSettings>(row.settings_json, {} as AppSettings),
  }));
  const days: DailyPlan[] = dayRows.map((row) => ({
    periodId: row.period_id, date: row.date, weekday: row.weekday, mealType: row.meal_type,
    usesRice: Number(row.uses_rice) === 1, riceScope: row.rice_scope, menu: row.menu,
    separateMenu: row.separate_menu, dessert: row.dessert, note: row.note, status: row.status,
    ingredients: [], prepTasks: [],
  }));

  const dayMap = new Map(days.map((day) => [day.periodId + "\u0000" + day.date, day]));
  for (const row of ingredientRows) {
    const day = dayMap.get(row.period_id + "\u0000" + row.date);
    if (day) day.ingredients.push({
      id: row.id, name: row.name, category: row.category,
      gramsPerPerson: Number(row.grams_per_person), scope: row.scope,
    });
  }
  for (const row of taskRows) {
    const day = dayMap.get(row.period_id + "\u0000" + row.date);
    if (day) day.prepTasks.push({ id: row.id, text: row.text, done: Number(row.done) === 1 });
  }

  const data: AppState = {
    settings: parseJson<AppSettings>(state.settings_json, {} as AppSettings),
    periods, days, activePeriodId: state.active_period_id,
  };
  return { initialized: true, revision: Number(state.revision), updatedAt: state.updated_at ?? null, data };
}

async function savePlanner(
  env: Env, data: AppState, expectedRevision: number,
): Promise<{ saved: true; revision: number; updatedAt: string } | { saved: false; revision: number }> {
  const writeToken = crypto.randomUUID();
  const updatedAt = new Date().toISOString();
  const serializedDays = JSON.stringify(data.days);

  const periodStatements = data.periods.map((period) => env.DB.prepare(String.raw`
    INSERT INTO planning_periods (id, name, start_date, end_date, status, settings_json, updated_at)
    SELECT ?, ?, ?, ?, ?, ?, ?
    WHERE EXISTS (SELECT 1 FROM planner_state WHERE id = 1 AND revision = ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name, start_date = excluded.start_date, end_date = excluded.end_date,
      status = excluded.status, settings_json = excluded.settings_json, updated_at = excluded.updated_at
  `).bind(
    period.id, period.name, period.startDate, period.endDate, period.status,
    JSON.stringify(period.settings), updatedAt, expectedRevision,
  ));

  const statements = [
    ...periodStatements,
    env.DB.prepare(String.raw`
      UPDATE planner_state
      SET settings_json = ?, active_period_id = ?, revision = revision + 1,
          updated_at = ?, write_token = ?
      WHERE id = 1 AND revision = ?
        AND EXISTS (SELECT 1 FROM planning_periods WHERE id = ?)
    `).bind(
      JSON.stringify(data.settings), data.activePeriodId, updatedAt,
      writeToken, expectedRevision, data.activePeriodId,
    ),
    env.DB.prepare(String.raw`
      DELETE FROM daily_plans
      WHERE EXISTS (SELECT 1 FROM planner_state WHERE id = 1 AND revision = ? AND write_token = ?)
    `).bind(expectedRevision + 1, writeToken),
    env.DB.prepare(String.raw`
      DELETE FROM planning_periods
      WHERE NOT EXISTS (SELECT 1 FROM json_each(?) AS submitted WHERE submitted.value = planning_periods.id)
        AND EXISTS (SELECT 1 FROM planner_state WHERE id = 1 AND revision = ? AND write_token = ?)
    `).bind(JSON.stringify(data.periods.map((period) => period.id)), expectedRevision + 1, writeToken),
    env.DB.prepare(String.raw`
      INSERT INTO daily_plans (
        period_id, date, weekday, meal_type, uses_rice, rice_scope,
        menu, separate_menu, dessert, note, status, updated_at
      )
      SELECT
        json_extract(day.value, '$.periodId'), json_extract(day.value, '$.date'),
        json_extract(day.value, '$.weekday'), json_extract(day.value, '$.mealType'),
        CASE WHEN json_extract(day.value, '$.usesRice') THEN 1 ELSE 0 END,
        json_extract(day.value, '$.riceScope'), json_extract(day.value, '$.menu'),
        COALESCE(json_extract(day.value, '$.separateMenu'), ''),
        COALESCE(json_extract(day.value, '$.dessert'), ''),
        COALESCE(json_extract(day.value, '$.note'), ''),
        json_extract(day.value, '$.status'), ?
      FROM json_each(?) AS day
      WHERE EXISTS (SELECT 1 FROM planner_state WHERE id = 1 AND revision = ? AND write_token = ?)
    `).bind(updatedAt, serializedDays, expectedRevision + 1, writeToken),
    env.DB.prepare(String.raw`
      INSERT INTO ingredients (
        id, period_id, date, name, category, grams_per_person, scope, sort_order, updated_at
      )
      SELECT
        json_extract(ingredient.value, '$.id'),
        json_extract(day.value, '$.periodId'), json_extract(day.value, '$.date'),
        json_extract(ingredient.value, '$.name'), json_extract(ingredient.value, '$.category'),
        CAST(json_extract(ingredient.value, '$.gramsPerPerson') AS REAL),
        json_extract(ingredient.value, '$.scope'), CAST(ingredient.key AS INTEGER), ?
      FROM json_each(?) AS day,
           json_each(json_extract(day.value, '$.ingredients')) AS ingredient
      WHERE EXISTS (SELECT 1 FROM planner_state WHERE id = 1 AND revision = ? AND write_token = ?)
    `).bind(updatedAt, serializedDays, expectedRevision + 1, writeToken),
    env.DB.prepare(String.raw`
      INSERT INTO prep_tasks (id, period_id, date, text, done, sort_order, updated_at)
      SELECT
        json_extract(task.value, '$.id'),
        json_extract(day.value, '$.periodId'), json_extract(day.value, '$.date'),
        json_extract(task.value, '$.text'),
        CASE WHEN json_extract(task.value, '$.done') THEN 1 ELSE 0 END,
        CAST(task.key AS INTEGER), ?
      FROM json_each(?) AS day,
           json_each(json_extract(day.value, '$.prepTasks')) AS task
      WHERE EXISTS (SELECT 1 FROM planner_state WHERE id = 1 AND revision = ? AND write_token = ?)
    `).bind(updatedAt, serializedDays, expectedRevision + 1, writeToken),
  ];

  const results = await env.DB.batch(statements);
  const casResult = results[data.periods.length];
  if (Number(casResult?.meta?.changes ?? 0) !== 1) {
    const current = await env.DB.prepare("SELECT revision FROM planner_state WHERE id = 1")
      .first<{ revision: number }>();
    return { saved: false, revision: Number(current?.revision ?? 0) };
  }
  return { saved: true, revision: expectedRevision + 1, updatedAt };
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  if (!isSameOrigin(request)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  if (!requireSecrets(env)) return jsonResponse({ error: "authentication_not_configured" }, 503);
  const payload = await readJsonBody(request);
  if (!isRecord(payload) || typeof payload.pin !== "string") return jsonResponse({ error: "invalid_request" }, 400);

  const hash = await clientHash(request, env);
  const now = Math.floor(Date.now() / 1_000);
  const blockedFor = await isRateLimited(env, hash, now);
  if (blockedFor > 0) {
    return jsonResponse({ error: "too_many_attempts", retryAfterSeconds: blockedFor }, 429, { "Retry-After": String(blockedFor) });
  }

  if (!constantTimeEqual(payload.pin, env.APP_ACCESS_PIN)) {
    const attempt = await recordFailedPin(env, hash, now);
    const retryAfter = attempt.blocked_until && attempt.blocked_until > now
      ? attempt.blocked_until - now : 0;
    if (retryAfter > 0 || attempt.failure_count >= MAX_FAILED_ATTEMPTS) {
      const seconds = retryAfter || LOGIN_BLOCK_SECONDS;
      return jsonResponse({ error: "too_many_attempts", retryAfterSeconds: seconds }, 429, { "Retry-After": String(seconds) });
    }
    return jsonResponse({ error: "invalid_pin" }, 401);
  }

  const token = randomToken();
  const tokenHash = await hmac(env.APP_SESSION_SECRET, "session:" + token);
  const expiresAt = now + sessionHours(env) * 3_600;
  const timestamp = new Date(now * 1_000).toISOString();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM pin_attempts WHERE client_hash = ?").bind(hash),
    env.DB.prepare("INSERT INTO planner_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)")
      .bind(tokenHash, timestamp, expiresAt),
  ]);
  const cookie = COOKIE_NAME + "=" + token +
    "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + String(expiresAt - now);
  return jsonResponse({ authenticated: true, expiresAt }, 200, { "Set-Cookie": cookie });
}

async function handleLogout(request: Request, env: Env): Promise<Response> {
  if (!isSameOrigin(request)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  const token = getCookie(request, COOKIE_NAME);
  if (token && (env.APP_SESSION_SECRET?.length ?? 0) >= MIN_SECRET_LENGTH) {
    const tokenHash = await hmac(env.APP_SESSION_SECRET, "session:" + token);
    await env.DB.prepare("DELETE FROM planner_sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  const cookie = COOKIE_NAME + "=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
  return jsonResponse({ authenticated: false }, 200, { "Set-Cookie": cookie });
}

async function routeApi(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname;
  const method = request.method.toUpperCase();

  if (path === "/api/health" && method === "GET") {
    await env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>();
    return jsonResponse({ status: "ok" });
  }
  if (path === "/api/auth/session" && method === "GET") {
    return jsonResponse({ authenticated: await hasValidSession(request, env) });
  }
  if (path === "/api/auth/login" && method === "POST") return handleLogin(request, env);
  if (path === "/api/auth/logout" && method === "POST") return handleLogout(request, env);

  if (path === "/api/planner" && method === "GET") {
    if (!(await hasValidSession(request, env))) return jsonResponse({ error: "authentication_required" }, 401);
    return jsonResponse(await readPlanner(env));
  }
  if (path === "/api/planner" && method === "PUT") {
    if (!isSameOrigin(request)) return jsonResponse({ error: "origin_not_allowed" }, 403);
    if (!(await hasValidSession(request, env))) return jsonResponse({ error: "authentication_required" }, 401);
    const payload = await readJsonBody(request);
    if (!isRecord(payload) || !isInteger(payload.expectedRevision, 0, Number.MAX_SAFE_INTEGER)) {
      return jsonResponse({ error: "invalid_request" }, 400);
    }
    const data = validateAppState(payload.data);
    if (!data) return jsonResponse({ error: "invalid_planner_data" }, 400);
    const saved = await savePlanner(env, data, payload.expectedRevision);
    if (!saved.saved) return jsonResponse({ error: "revision_conflict", revision: saved.revision }, 409);
    return jsonResponse({ saved: true, revision: saved.revision, updatedAt: saved.updatedAt });
  }
  return jsonResponse({ error: "not_found" }, 404);
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/")) return new Response("Not found", { status: 404, headers: commonHeaders });
    try {
      return await routeApi(request, env);
    } catch {
      console.error(JSON.stringify({ event: "regenboog_api_error", path }));
      return jsonResponse({ error: "service_unavailable" }, 503);
    }
  },

  async scheduled(_controller: unknown, env: Env): Promise<void> {
    const now = Math.floor(Date.now() / 1_000);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM daily_plans WHERE date < date('now', '-30 days')"),
      env.DB.prepare("DELETE FROM planner_sessions WHERE expires_at <= ?").bind(now),
      env.DB.prepare("DELETE FROM pin_attempts WHERE updated_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')"),
    ]);
    console.log(JSON.stringify({ event: "regenboog_daily_cleanup_complete" }));
  },
} satisfies ExportedHandler<Env>;

export default worker;
