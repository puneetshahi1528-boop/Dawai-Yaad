import type { DbWrapper } from './index.js';

export function initSchema(db: DbWrapper): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS elder (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      address_term TEXT DEFAULT 'Dadaji',
      language TEXT DEFAULT 'hi',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_member (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      role TEXT DEFAULT 'caregiver',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS medicine (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      name TEXT NOT NULL,
      strength TEXT,
      dose TEXT,
      slots TEXT NOT NULL,
      food_rule TEXT,
      start_date TEXT,
      end_date TEXT,
      notes TEXT,
      pill_look_hi TEXT,
      pill_look_en TEXT,
      status TEXT DEFAULT 'draft' CHECK(status IN ('draft','active')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dose_event (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medicine_id INTEGER NOT NULL REFERENCES medicine(id),
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      date TEXT NOT NULL,
      slot TEXT NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','taken','missed','snoozed')),
      reason TEXT,
      acted_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS interaction (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      dose_event_id INTEGER REFERENCES dose_event(id),
      transcript TEXT,
      intent TEXT,
      confidence REAL,
      response TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS alert (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      acknowledged INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS alert_rule (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      type TEXT NOT NULL,
      threshold INTEGER DEFAULT 2,
      enabled INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS privacy_setting (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      family_can_read_transcripts INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      elder_id INTEGER NOT NULL REFERENCES elder(id),
      channel TEXT NOT NULL,
      recipient TEXT,
      message TEXT NOT NULL,
      sent_at TEXT DEFAULT (datetime('now'))
    );
  `);
}
