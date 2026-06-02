import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'overtime.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn

def init_db():
    conn = get_db()
    conn.executescript('''
        CREATE TABLE IF NOT EXISTS records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL UNIQUE,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            lunch_duration REAL NOT NULL DEFAULT 1.0,
            lunch_enabled INTEGER NOT NULL DEFAULT 1,
            note TEXT DEFAULT '',
            work_hours REAL NOT NULL DEFAULT 0,
            overtime_hours REAL NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            standard_hours REAL NOT NULL DEFAULT 8.0,
            overtime_threshold REAL NOT NULL DEFAULT 0.5,
            rounding_rule TEXT NOT NULL DEFAULT 'minute',
            lunch_default REAL NOT NULL DEFAULT 1.5,
            lunch_enabled INTEGER NOT NULL DEFAULT 1,
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );
    ''')
    cur = conn.execute("SELECT id FROM settings WHERE id = 1")
    if cur.fetchone() is None:
        conn.execute("INSERT INTO settings (id) VALUES (1)")
    conn.commit()
    conn.close()
