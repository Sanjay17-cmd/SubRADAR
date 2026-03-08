import aiosqlite
import os
from datetime import datetime, date, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "subscriptions.db")


async def init_db():
    """Initialize the SQLite database with required tables."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS subscriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                service_name TEXT NOT NULL,
                amount REAL NOT NULL,
                currency TEXT DEFAULT '₹',
                billing_cycle TEXT NOT NULL,
                next_payment TEXT,
                category TEXT DEFAULT 'other',
                detected_from_email TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS scan_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scanned_at TEXT DEFAULT CURRENT_TIMESTAMP,
                emails_scanned INTEGER DEFAULT 0,
                subscriptions_found INTEGER DEFAULT 0
            )
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS fetched_emails (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sender TEXT NOT NULL,
                subject TEXT NOT NULL,
                date TEXT,
                body_snippet TEXT,
                is_billing INTEGER DEFAULT 0,
                fetched_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        await db.commit()


async def get_db():
    """Get a database connection."""
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    return db


async def get_setting(key: str) -> str | None:
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute("SELECT value FROM settings WHERE key = ?", (key,))
        row = await cursor.fetchone()
        return row[0] if row else None


async def set_setting(key: str, value: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
            (key, value),
        )
        await db.commit()


async def get_all_subscriptions(sort_by: str = "next_payment", category: str = None):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        query = "SELECT * FROM subscriptions"
        params = []

        if category and category != "all":
            query += " WHERE category = ?"
            params.append(category)

        sort_columns = {
            "next_payment": "next_payment ASC",
            "amount_desc": "amount DESC",
            "amount_asc": "amount ASC",
            "service_name": "service_name ASC",
            "category": "category ASC",
            "billing_cycle": "billing_cycle ASC",
        }
        query += f" ORDER BY {sort_columns.get(sort_by, 'next_payment ASC')}"

        cursor = await db.execute(query, params)
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


async def add_subscription(sub: dict) -> int:
    async with aiosqlite.connect(DB_PATH) as db:
        # Check if subscription already exists (by service name)
        cursor = await db.execute(
            "SELECT id FROM subscriptions WHERE LOWER(service_name) = LOWER(?)",
            (sub["service_name"],),
        )
        existing = await cursor.fetchone()
        if existing:
            # Update existing
            await db.execute(
                """UPDATE subscriptions 
                   SET amount=?, currency=?, billing_cycle=?, next_payment=?, category=?, detected_from_email=?
                   WHERE id=?""",
                (
                    sub["amount"],
                    sub.get("currency", "₹"),
                    sub["billing_cycle"],
                    sub.get("next_payment"),
                    sub.get("category", "other"),
                    sub.get("detected_from_email"),
                    existing[0],
                ),
            )
            await db.commit()
            return existing[0]
        else:
            cursor = await db.execute(
                """INSERT INTO subscriptions 
                   (service_name, amount, currency, billing_cycle, next_payment, category, detected_from_email)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    sub["service_name"],
                    sub["amount"],
                    sub.get("currency", "₹"),
                    sub["billing_cycle"],
                    sub.get("next_payment"),
                    sub.get("category", "other"),
                    sub.get("detected_from_email"),
                ),
            )
            await db.commit()
            return cursor.lastrowid


async def delete_subscription(sub_id: int):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM subscriptions WHERE id = ?", (sub_id,))
        await db.commit()


async def log_scan(emails_scanned: int, subscriptions_found: int):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO scan_logs (emails_scanned, subscriptions_found) VALUES (?, ?)",
            (emails_scanned, subscriptions_found),
        )
        await db.commit()


async def save_fetched_emails(emails: list[dict], billing_emails: list[dict]):
    """Store all fetched emails in the database for the Emails page."""
    billing_subjects = {e["subject"] for e in billing_emails}
    async with aiosqlite.connect(DB_PATH) as db:
        # Clear old emails first
        await db.execute("DELETE FROM fetched_emails")
        for em in emails:
            is_billing = 1 if em["subject"] in billing_subjects else 0
            await db.execute(
                """INSERT INTO fetched_emails (sender, subject, date, body_snippet, is_billing)
                   VALUES (?, ?, ?, ?, ?)""",
                (
                    em["from"],
                    em["subject"],
                    em["date"],
                    em["body"][:300],
                    is_billing,
                ),
            )
        await db.commit()


async def get_fetched_emails():
    """Return all stored fetched emails."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute("SELECT * FROM fetched_emails ORDER BY id DESC")
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


async def clear_all_data():
    """Clear all subscriptions, scan logs, and fetched emails. Keep settings."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM subscriptions")
        await db.execute("DELETE FROM scan_logs")
        await db.execute("DELETE FROM fetched_emails")
        await db.commit()
