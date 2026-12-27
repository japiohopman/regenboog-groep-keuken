-- Regenbooggroep Keukenplanner — initial shared-planning schema
-- Cloudflare D1 (SQLite). This database must be created with jurisdiction = 'eu'.
-- Do not put HACCP or other regulated food-safety records in these operational tables.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS planning_periods (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'archived')),
  settings_json TEXT NOT NULL CHECK (json_valid(settings_json)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (start_date < end_date)
);

CREATE TABLE IF NOT EXISTS planner_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  settings_json TEXT NOT NULL CHECK (json_valid(settings_json)),
  active_period_id TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (active_period_id) REFERENCES planning_periods(id)
);

CREATE TABLE IF NOT EXISTS daily_plans (
  period_id TEXT NOT NULL,
  date TEXT NOT NULL,
  weekday TEXT NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('daghap', 'maaltijdsoep')),
  uses_rice INTEGER NOT NULL DEFAULT 0 CHECK (uses_rice IN (0, 1)),
  rice_scope TEXT NOT NULL CHECK (rice_scope IN ('regular', 'separate', 'everyone')),
  menu TEXT NOT NULL,
  separate_menu TEXT NOT NULL DEFAULT '',
  dessert TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('idee', 'bevestigd')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (period_id, date),
  FOREIGN KEY (period_id) REFERENCES planning_periods(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_daily_plans_date
  ON daily_plans(date);

CREATE TABLE IF NOT EXISTS ingredients (
  id TEXT PRIMARY KEY NOT NULL,
  period_id TEXT NOT NULL,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  grams_per_person REAL NOT NULL CHECK (grams_per_person >= 0),
  scope TEXT NOT NULL CHECK (scope IN ('regular', 'separate', 'everyone')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (period_id, date)
    REFERENCES daily_plans(period_id, date) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ingredients_period_date
  ON ingredients(period_id, date, sort_order);

CREATE TABLE IF NOT EXISTS prep_tasks (
  id TEXT PRIMARY KEY NOT NULL,
  period_id TEXT NOT NULL,
  date TEXT NOT NULL,
  text TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (period_id, date)
    REFERENCES daily_plans(period_id, date) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_prep_tasks_period_date
  ON prep_tasks(period_id, date, sort_order);

-- Reusable templates are intentionally independent of operational day cleanup.
CREATE TABLE IF NOT EXISTS menu_templates (
  id TEXT PRIMARY KEY NOT NULL,
  template_type TEXT NOT NULL CHECK (template_type IN ('menu', 'recipe')),
  name TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- The daily cleanup job will delete operational days older than 30 days.
-- Foreign-key cascades remove their ingredients and prep_tasks automatically.
-- menu_templates and planning_periods are not touched by this cleanup.
