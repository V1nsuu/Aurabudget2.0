from __future__ import annotations

import re
import secrets
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.security import check_password_hash, generate_password_hash


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "vget.db"
DEFAULT_USER = {
    "name": "New User",
    "email": "vinsu@gmail.com",
}
DEFAULT_PASSWORD = "12345"
CATEGORY_SEED = [
    "Salary",
    "Freelance",
    "Allowance",
    "Bonus",
    "Interest",
    "Other Income",
    "Food",
    "Transport",
    "Shopping",
    "Bills",
    "Entertainment",
    "Health",
    "Education",
    "Savings",
    "Other Expense",
]
TRANSACTION_TYPES = {"income", "expense"}
BILL_FREQUENCIES = {"monthly", "weekly", "quarterly", "yearly", "one-time"}
BILL_STATUSES = {"pending", "upcoming", "paid", "overdue"}
DEFAULT_VIEWS = {"dashboard", "statistics", "planning", "goals", "bills", "settings"}
WEEK_START_OPTIONS = {"Monday", "Sunday"}
DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

app = Flask(__name__)


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Auth-Token"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    return response


def get_db() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def utc_now() -> str:
    return datetime.utcnow().replace(microsecond=0).isoformat()


def json_error(message: str, status_code: int = 400):
    response = jsonify({"error": message})
    response.status_code = status_code
    return response


def parse_json_request() -> dict[str, Any]:
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise ValueError("Request body must be valid JSON.")
    return payload


def normalize_text(value: Any) -> str:
    return str(value or "").strip()


def normalize_email(value: Any) -> str:
    email = normalize_text(value).lower()
    if not email:
        raise ValueError("Email is required.")
    if not EMAIL_PATTERN.match(email):
        raise ValueError("Please enter a valid email address.")
    return email


def normalize_amount(value: Any, *, allow_zero: bool = False, field_name: str = "Amount") -> float:
    try:
        amount = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field_name} must be a valid number.")

    if allow_zero:
        if amount < 0:
            raise ValueError(f"{field_name} must be zero or greater.")
    elif amount <= 0:
        raise ValueError(f"{field_name} must be greater than zero.")

    return round(amount, 2)


def normalize_date(value: Any, *, field_name: str = "Date") -> str:
    date_value = normalize_text(value)
    if not DATE_PATTERN.match(date_value):
        raise ValueError(f"{field_name} must be in YYYY-MM-DD format.")
    return date_value


def normalize_bool(value: Any) -> int:
    if isinstance(value, bool):
        return 1 if value else 0

    normalized = normalize_text(value).lower()
    if normalized in {"1", "true", "yes", "on"}:
        return 1
    if normalized in {"0", "false", "no", "off", ""}:
        return 0
    raise ValueError("Boolean value is invalid.")


def ensure_column(connection: sqlite3.Connection, table_name: str, column_name: str, column_definition: str) -> None:
    rows = connection.execute(f"PRAGMA table_info({table_name})").fetchall()
    existing_columns = {row["name"] for row in rows}
    if column_name not in existing_columns:
        connection.execute(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_definition}")


def init_db() -> None:
    with get_db() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE
            );

            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            );

            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                category_id INTEGER NOT NULL,
                account_id INTEGER,
                amount REAL NOT NULL CHECK(amount >= 0),
                type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
                date TEXT NOT NULL,
                description TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS plans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                planned_amount REAL NOT NULL CHECK(planned_amount >= 0),
                actual_amount REAL NOT NULL CHECK(actual_amount >= 0) DEFAULT 0,
                review_date TEXT NOT NULL,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS goals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                target_amount REAL NOT NULL CHECK(target_amount >= 0),
                current_amount REAL NOT NULL CHECK(current_amount >= 0) DEFAULT 0,
                target_date TEXT NOT NULL,
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS bills (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                amount REAL NOT NULL CHECK(amount >= 0),
                due_date TEXT NOT NULL,
                frequency TEXT NOT NULL CHECK(frequency IN ('monthly', 'weekly', 'quarterly', 'yearly', 'one-time')),
                status TEXT NOT NULL CHECK(status IN ('pending', 'upcoming', 'paid', 'overdue')),
                autopay INTEGER NOT NULL DEFAULT 0 CHECK(autopay IN (0, 1)),
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                currency TEXT NOT NULL DEFAULT 'PHP',
                week_start TEXT NOT NULL DEFAULT 'Monday',
                default_view TEXT NOT NULL DEFAULT 'dashboard',
                bill_reminders INTEGER NOT NULL DEFAULT 1 CHECK(bill_reminders IN (0, 1)),
                goal_alerts INTEGER NOT NULL DEFAULT 0 CHECK(goal_alerts IN (0, 1)),
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS auth_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                last_used_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )

        ensure_column(connection, "users", "password_hash", "TEXT")

        default_password_hash = generate_password_hash(DEFAULT_PASSWORD)
        existing_default_user = connection.execute(
            "SELECT id, password_hash FROM users WHERE id = 1"
        ).fetchone()
        if not existing_default_user:
            connection.execute(
                """
                INSERT INTO users (id, name, email, password_hash)
                VALUES (1, ?, ?, ?)
                """,
                (DEFAULT_USER["name"], DEFAULT_USER["email"], default_password_hash),
            )
        elif not normalize_text(existing_default_user["password_hash"]):
            connection.execute(
                "UPDATE users SET password_hash = ? WHERE id = 1",
                (default_password_hash,),
            )

        connection.executemany(
            "INSERT OR IGNORE INTO categories (name) VALUES (?)",
            [(name,) for name in CATEGORY_SEED],
        )

        connection.execute(
            """
            INSERT OR IGNORE INTO settings (
                user_id, currency, week_start, default_view, bill_reminders, goal_alerts, updated_at
            )
            VALUES (1, 'PHP', 'Monday', 'dashboard', 1, 0, ?)
            """,
            (utc_now(),),
        )
        connection.commit()


def serialize_user(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "name": row["name"],
        "email": row["email"],
    }


def serialize_category(row: sqlite3.Row) -> dict[str, Any]:
    return {"id": int(row["id"]), "name": row["name"]}


def serialize_transaction(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "user_id": int(row["user_id"]),
        "category_id": int(row["category_id"]),
        "category_name": row["category_name"],
        "amount": float(row["amount"]),
        "type": row["type"],
        "date": row["date"],
        "description": row["description"] or "",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def serialize_plan(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "user_id": int(row["user_id"]),
        "name": row["name"],
        "planned_amount": float(row["planned_amount"]),
        "actual_amount": float(row["actual_amount"]),
        "review_date": row["review_date"],
        "notes": row["notes"] or "",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def serialize_goal(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "user_id": int(row["user_id"]),
        "title": row["title"],
        "target_amount": float(row["target_amount"]),
        "current_amount": float(row["current_amount"]),
        "target_date": row["target_date"],
        "notes": row["notes"] or "",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def serialize_bill(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "user_id": int(row["user_id"]),
        "name": row["name"],
        "amount": float(row["amount"]),
        "due_date": row["due_date"],
        "frequency": row["frequency"],
        "status": row["status"],
        "autopay": bool(row["autopay"]),
        "notes": row["notes"] or "",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def serialize_settings(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "user_id": int(row["user_id"]),
        "name": row["name"],
        "email": row["email"],
        "currency": row["currency"],
        "week_start": row["week_start"],
        "default_view": row["default_view"],
        "bill_reminders": bool(row["bill_reminders"]),
        "goal_alerts": bool(row["goal_alerts"]),
        "updated_at": row["updated_at"],
    }


def get_auth_token_from_request() -> str:
    return normalize_text(request.headers.get("X-Auth-Token"))


def get_authenticated_user(connection: sqlite3.Connection) -> dict[str, Any] | None:
    token = get_auth_token_from_request()
    if not token:
        return None

    row = connection.execute(
        """
        SELECT users.id, users.name, users.email
        FROM auth_tokens
        JOIN users ON users.id = auth_tokens.user_id
        WHERE auth_tokens.token = ?
        LIMIT 1
        """,
        (token,),
    ).fetchone()
    if not row:
        return None

    connection.execute(
        "UPDATE auth_tokens SET last_used_at = ? WHERE token = ?",
        (utc_now(), token),
    )
    connection.commit()
    return serialize_user(row)


def require_authenticated_user(connection: sqlite3.Connection) -> dict[str, Any]:
    user = get_authenticated_user(connection)
    if not user:
        raise PermissionError("Please log in to continue.")
    return user


def get_category_id(connection: sqlite3.Connection, category_value: Any) -> int:
    if isinstance(category_value, int):
        row = connection.execute("SELECT id FROM categories WHERE id = ?", (category_value,)).fetchone()
        if not row:
            raise ValueError("Selected category does not exist.")
        return int(row["id"])

    category_name = normalize_text(category_value)
    if not category_name:
        raise ValueError("Category is required.")

    row = connection.execute("SELECT id FROM categories WHERE name = ?", (category_name,)).fetchone()
    if row:
        return int(row["id"])

    cursor = connection.execute("INSERT INTO categories (name) VALUES (?)", (category_name,))
    return int(cursor.lastrowid)


def fetch_categories(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = connection.execute("SELECT id, name FROM categories ORDER BY name COLLATE NOCASE ASC").fetchall()
    return [serialize_category(row) for row in rows]


def fetch_transactions(connection: sqlite3.Connection, user_id: int) -> list[dict[str, Any]]:
    rows = connection.execute(
        """
        SELECT
            transactions.id,
            transactions.user_id,
            transactions.category_id,
            transactions.amount,
            transactions.type,
            transactions.date,
            transactions.description,
            transactions.created_at,
            transactions.updated_at,
            categories.name AS category_name
        FROM transactions
        JOIN categories ON categories.id = transactions.category_id
        WHERE transactions.user_id = ?
        ORDER BY transactions.date DESC, transactions.id DESC
        """,
        (user_id,),
    ).fetchall()
    return [serialize_transaction(row) for row in rows]


def fetch_plans(connection: sqlite3.Connection, user_id: int) -> list[dict[str, Any]]:
    rows = connection.execute(
        """
        SELECT id, user_id, name, planned_amount, actual_amount, review_date, notes, created_at, updated_at
        FROM plans
        WHERE user_id = ?
        ORDER BY review_date ASC, id ASC
        """,
        (user_id,),
    ).fetchall()
    return [serialize_plan(row) for row in rows]


def fetch_goals(connection: sqlite3.Connection, user_id: int) -> list[dict[str, Any]]:
    rows = connection.execute(
        """
        SELECT id, user_id, title, target_amount, current_amount, target_date, notes, created_at, updated_at
        FROM goals
        WHERE user_id = ?
        ORDER BY target_date ASC, id ASC
        """,
        (user_id,),
    ).fetchall()
    return [serialize_goal(row) for row in rows]


def fetch_bills(connection: sqlite3.Connection, user_id: int) -> list[dict[str, Any]]:
    rows = connection.execute(
        """
        SELECT id, user_id, name, amount, due_date, frequency, status, autopay, notes, created_at, updated_at
        FROM bills
        WHERE user_id = ?
        ORDER BY due_date ASC, id ASC
        """,
        (user_id,),
    ).fetchall()
    return [serialize_bill(row) for row in rows]


def fetch_settings(connection: sqlite3.Connection, user_id: int) -> dict[str, Any]:
    row = connection.execute(
        """
        SELECT
            settings.user_id,
            users.name,
            users.email,
            settings.currency,
            settings.week_start,
            settings.default_view,
            settings.bill_reminders,
            settings.goal_alerts,
            settings.updated_at
        FROM settings
        JOIN users ON users.id = settings.user_id
        WHERE settings.user_id = ?
        LIMIT 1
        """,
        (user_id,),
    ).fetchone()
    if not row:
        raise ValueError("Settings were not found.")
    return serialize_settings(row)


def validate_login_payload(connection: sqlite3.Connection, payload: dict[str, Any]) -> sqlite3.Row:
    email = normalize_email(payload.get("email"))
    password = normalize_text(payload.get("password"))
    if not password:
        raise ValueError("Password is required.")

    row = connection.execute(
        "SELECT id, name, email, password_hash FROM users WHERE lower(email) = ? LIMIT 1",
        (email,),
    ).fetchone()

    if not row or not normalize_text(row["password_hash"]) or not check_password_hash(row["password_hash"], password):
        raise PermissionError("Incorrect email or password.")

    return row


def validate_transaction_payload(connection: sqlite3.Connection, user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    transaction_type = normalize_text(payload.get("type"))
    if transaction_type not in TRANSACTION_TYPES:
        raise ValueError("Transaction type must be income or expense.")

    return {
        "user_id": user_id,
        "category_id": get_category_id(
            connection,
            payload.get("category_id") or payload.get("category_name") or payload.get("category"),
        ),
        "amount": normalize_amount(payload.get("amount"), field_name="Amount"),
        "type": transaction_type,
        "date": normalize_date(payload.get("date"), field_name="Transaction date"),
        "description": normalize_text(payload.get("description") or payload.get("note")),
    }


def validate_plan_payload(user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    name = normalize_text(payload.get("name"))
    if not name:
        raise ValueError("Plan category name is required.")

    return {
        "user_id": user_id,
        "name": name,
        "planned_amount": normalize_amount(payload.get("planned_amount"), field_name="Planned amount"),
        "actual_amount": normalize_amount(payload.get("actual_amount", 0), allow_zero=True, field_name="Actual amount"),
        "review_date": normalize_date(payload.get("review_date"), field_name="Review date"),
        "notes": normalize_text(payload.get("notes") or payload.get("description")),
    }


def validate_goal_payload(user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    title = normalize_text(payload.get("title"))
    if not title:
        raise ValueError("Goal title is required.")

    target_amount = normalize_amount(payload.get("target_amount"), field_name="Target amount")
    current_amount = normalize_amount(payload.get("current_amount", 0), allow_zero=True, field_name="Current amount")
    if current_amount > target_amount:
        raise ValueError("Current amount cannot be greater than the target amount.")

    return {
        "user_id": user_id,
        "title": title,
        "target_amount": target_amount,
        "current_amount": current_amount,
        "target_date": normalize_date(payload.get("target_date"), field_name="Target date"),
        "notes": normalize_text(payload.get("notes") or payload.get("description")),
    }


def validate_bill_payload(user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    name = normalize_text(payload.get("name"))
    frequency = normalize_text(payload.get("frequency")).lower()
    status = normalize_text(payload.get("status")).lower()
    if not name:
        raise ValueError("Bill name is required.")
    if frequency not in BILL_FREQUENCIES:
        raise ValueError("Bill frequency is invalid.")
    if status not in BILL_STATUSES:
        raise ValueError("Bill status is invalid.")

    return {
        "user_id": user_id,
        "name": name,
        "amount": normalize_amount(payload.get("amount"), field_name="Bill amount"),
        "due_date": normalize_date(payload.get("due_date"), field_name="Due date"),
        "frequency": frequency,
        "status": status,
        "autopay": normalize_bool(payload.get("autopay")),
        "notes": normalize_text(payload.get("notes") or payload.get("description")),
    }


def validate_settings_payload(user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    display_name = normalize_text(payload.get("name"))
    currency = normalize_text(payload.get("currency")) or "PHP"
    week_start = normalize_text(payload.get("week_start")) or "Monday"
    default_view = normalize_text(payload.get("default_view")).lower() or "dashboard"

    if not display_name:
        raise ValueError("Display name is required.")
    if week_start not in WEEK_START_OPTIONS:
        raise ValueError("Week start is invalid.")
    if default_view not in DEFAULT_VIEWS:
        raise ValueError("Default view is invalid.")

    return {
        "user_id": user_id,
        "name": display_name,
        "currency": currency,
        "week_start": week_start,
        "default_view": default_view,
        "bill_reminders": normalize_bool(payload.get("bill_reminders")),
        "goal_alerts": normalize_bool(payload.get("goal_alerts")),
    }


def fetch_transaction_row(connection: sqlite3.Connection, user_id: int, transaction_id: int) -> dict[str, Any]:
    row = connection.execute(
        """
        SELECT
            transactions.id,
            transactions.user_id,
            transactions.category_id,
            transactions.amount,
            transactions.type,
            transactions.date,
            transactions.description,
            transactions.created_at,
            transactions.updated_at,
            categories.name AS category_name
        FROM transactions
        JOIN categories ON categories.id = transactions.category_id
        WHERE transactions.user_id = ? AND transactions.id = ?
        """,
        (user_id, transaction_id),
    ).fetchone()
    return serialize_transaction(row)


def fetch_plan_row(connection: sqlite3.Connection, user_id: int, plan_id: int) -> dict[str, Any]:
    row = connection.execute(
        """
        SELECT id, user_id, name, planned_amount, actual_amount, review_date, notes, created_at, updated_at
        FROM plans
        WHERE user_id = ? AND id = ?
        """,
        (user_id, plan_id),
    ).fetchone()
    return serialize_plan(row)


def fetch_goal_row(connection: sqlite3.Connection, user_id: int, goal_id: int) -> dict[str, Any]:
    row = connection.execute(
        """
        SELECT id, user_id, title, target_amount, current_amount, target_date, notes, created_at, updated_at
        FROM goals
        WHERE user_id = ? AND id = ?
        """,
        (user_id, goal_id),
    ).fetchone()
    return serialize_goal(row)


def fetch_bill_row(connection: sqlite3.Connection, user_id: int, bill_id: int) -> dict[str, Any]:
    row = connection.execute(
        """
        SELECT id, user_id, name, amount, due_date, frequency, status, autopay, notes, created_at, updated_at
        FROM bills
        WHERE user_id = ? AND id = ?
        """,
        (user_id, bill_id),
    ).fetchone()
    return serialize_bill(row)


def ensure_owned_record(connection: sqlite3.Connection, table_name: str, user_id: int, record_id: int) -> bool:
    row = connection.execute(
        f"SELECT id FROM {table_name} WHERE id = ? AND user_id = ?",
        (record_id, user_id),
    ).fetchone()
    return row is not None


@app.route("/")
def index():
    return send_from_directory(BASE_DIR, "vgetMain.html")


@app.route("/app.js")
def app_script():
    return send_from_directory(BASE_DIR, "app.js")


@app.post("/login")
def login():
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user_row = validate_login_payload(connection, payload)
            connection.execute("DELETE FROM auth_tokens WHERE user_id = ?", (int(user_row["id"]),))
            token = secrets.token_urlsafe(32)
            timestamp = utc_now()
            connection.execute(
                """
                INSERT INTO auth_tokens (user_id, token, created_at, last_used_at)
                VALUES (?, ?, ?, ?)
                """,
                (int(user_row["id"]), token, timestamp, timestamp),
            )
            connection.commit()
        return jsonify({
            "message": "Login successful.",
            "token": token,
            "user": serialize_user(user_row),
        })
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.get("/session")
def session_status():
    with get_db() as connection:
        user = get_authenticated_user(connection)
        if not user:
            return json_error("Please log in to continue.", 401)
        return jsonify({"authenticated": True, "user": user})


@app.post("/logout")
def logout():
    token = get_auth_token_from_request()
    if token:
        with get_db() as connection:
            connection.execute("DELETE FROM auth_tokens WHERE token = ?", (token,))
            connection.commit()
    return jsonify({"message": "Logged out successfully."})


@app.get("/categories")
def categories():
    try:
        with get_db() as connection:
            require_authenticated_user(connection)
            return jsonify({"categories": fetch_categories(connection)})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.get("/transactions")
def transactions():
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            return jsonify({"transactions": fetch_transactions(connection, int(user["id"]))})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.post("/add_transaction")
def add_transaction():
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            transaction_data = validate_transaction_payload(connection, int(user["id"]), payload)
            timestamp = utc_now()
            cursor = connection.execute(
                """
                INSERT INTO transactions (
                    user_id,
                    category_id,
                    account_id,
                    amount,
                    type,
                    date,
                    description,
                    created_at,
                    updated_at
                )
                VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)
                """,
                (
                    transaction_data["user_id"],
                    transaction_data["category_id"],
                    transaction_data["amount"],
                    transaction_data["type"],
                    transaction_data["date"],
                    transaction_data["description"],
                    timestamp,
                    timestamp,
                ),
            )
            connection.commit()
            transaction = fetch_transaction_row(connection, int(user["id"]), int(cursor.lastrowid))
        return jsonify({"message": "Transaction created successfully.", "transaction": transaction}), 201
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.put("/update_transaction/<int:transaction_id>")
def update_transaction(transaction_id: int):
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "transactions", user_id, transaction_id):
                return json_error("Transaction not found.", 404)

            transaction_data = validate_transaction_payload(connection, user_id, payload)
            connection.execute(
                """
                UPDATE transactions
                SET
                    category_id = ?,
                    account_id = NULL,
                    amount = ?,
                    type = ?,
                    date = ?,
                    description = ?,
                    updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    transaction_data["category_id"],
                    transaction_data["amount"],
                    transaction_data["type"],
                    transaction_data["date"],
                    transaction_data["description"],
                    utc_now(),
                    transaction_id,
                    user_id,
                ),
            )
            connection.commit()
            transaction = fetch_transaction_row(connection, user_id, transaction_id)
        return jsonify({"message": "Transaction updated successfully.", "transaction": transaction})
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.delete("/delete_transaction/<int:transaction_id>")
def delete_transaction(transaction_id: int):
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "transactions", user_id, transaction_id):
                return json_error("Transaction not found.", 404)
            connection.execute("DELETE FROM transactions WHERE id = ? AND user_id = ?", (transaction_id, user_id))
            connection.commit()
        return jsonify({"message": "Transaction deleted successfully."})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.get("/plans")
def plans():
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            return jsonify({"plans": fetch_plans(connection, int(user["id"]))})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.post("/plans")
def create_plan():
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            plan_data = validate_plan_payload(user_id, payload)
            timestamp = utc_now()
            cursor = connection.execute(
                """
                INSERT INTO plans (
                    user_id, name, planned_amount, actual_amount, review_date, notes, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    plan_data["user_id"],
                    plan_data["name"],
                    plan_data["planned_amount"],
                    plan_data["actual_amount"],
                    plan_data["review_date"],
                    plan_data["notes"],
                    timestamp,
                    timestamp,
                ),
            )
            connection.commit()
            plan = fetch_plan_row(connection, user_id, int(cursor.lastrowid))
        return jsonify({"message": "Plan created successfully.", "plan": plan}), 201
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.put("/plans/<int:plan_id>")
def update_plan(plan_id: int):
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "plans", user_id, plan_id):
                return json_error("Plan not found.", 404)

            plan_data = validate_plan_payload(user_id, payload)
            connection.execute(
                """
                UPDATE plans
                SET
                    name = ?,
                    planned_amount = ?,
                    actual_amount = ?,
                    review_date = ?,
                    notes = ?,
                    updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    plan_data["name"],
                    plan_data["planned_amount"],
                    plan_data["actual_amount"],
                    plan_data["review_date"],
                    plan_data["notes"],
                    utc_now(),
                    plan_id,
                    user_id,
                ),
            )
            connection.commit()
            plan = fetch_plan_row(connection, user_id, plan_id)
        return jsonify({"message": "Plan updated successfully.", "plan": plan})
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.delete("/plans/<int:plan_id>")
def delete_plan(plan_id: int):
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "plans", user_id, plan_id):
                return json_error("Plan not found.", 404)
            connection.execute("DELETE FROM plans WHERE id = ? AND user_id = ?", (plan_id, user_id))
            connection.commit()
        return jsonify({"message": "Plan deleted successfully."})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.get("/goals")
def goals():
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            return jsonify({"goals": fetch_goals(connection, int(user["id"]))})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.post("/goals")
def create_goal():
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            goal_data = validate_goal_payload(user_id, payload)
            timestamp = utc_now()
            cursor = connection.execute(
                """
                INSERT INTO goals (
                    user_id, title, target_amount, current_amount, target_date, notes, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    goal_data["user_id"],
                    goal_data["title"],
                    goal_data["target_amount"],
                    goal_data["current_amount"],
                    goal_data["target_date"],
                    goal_data["notes"],
                    timestamp,
                    timestamp,
                ),
            )
            connection.commit()
            goal = fetch_goal_row(connection, user_id, int(cursor.lastrowid))
        return jsonify({"message": "Goal created successfully.", "goal": goal}), 201
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.put("/goals/<int:goal_id>")
def update_goal(goal_id: int):
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "goals", user_id, goal_id):
                return json_error("Goal not found.", 404)

            goal_data = validate_goal_payload(user_id, payload)
            connection.execute(
                """
                UPDATE goals
                SET
                    title = ?,
                    target_amount = ?,
                    current_amount = ?,
                    target_date = ?,
                    notes = ?,
                    updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    goal_data["title"],
                    goal_data["target_amount"],
                    goal_data["current_amount"],
                    goal_data["target_date"],
                    goal_data["notes"],
                    utc_now(),
                    goal_id,
                    user_id,
                ),
            )
            connection.commit()
            goal = fetch_goal_row(connection, user_id, goal_id)
        return jsonify({"message": "Goal updated successfully.", "goal": goal})
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.delete("/goals/<int:goal_id>")
def delete_goal(goal_id: int):
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "goals", user_id, goal_id):
                return json_error("Goal not found.", 404)
            connection.execute("DELETE FROM goals WHERE id = ? AND user_id = ?", (goal_id, user_id))
            connection.commit()
        return jsonify({"message": "Goal deleted successfully."})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.get("/bills")
def bills():
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            return jsonify({"bills": fetch_bills(connection, int(user["id"]))})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.post("/bills")
def create_bill():
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            bill_data = validate_bill_payload(user_id, payload)
            timestamp = utc_now()
            cursor = connection.execute(
                """
                INSERT INTO bills (
                    user_id, name, amount, due_date, frequency, status, autopay, notes, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    bill_data["user_id"],
                    bill_data["name"],
                    bill_data["amount"],
                    bill_data["due_date"],
                    bill_data["frequency"],
                    bill_data["status"],
                    bill_data["autopay"],
                    bill_data["notes"],
                    timestamp,
                    timestamp,
                ),
            )
            connection.commit()
            bill = fetch_bill_row(connection, user_id, int(cursor.lastrowid))
        return jsonify({"message": "Bill created successfully.", "bill": bill}), 201
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.put("/bills/<int:bill_id>")
def update_bill(bill_id: int):
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "bills", user_id, bill_id):
                return json_error("Bill not found.", 404)

            bill_data = validate_bill_payload(user_id, payload)
            connection.execute(
                """
                UPDATE bills
                SET
                    name = ?,
                    amount = ?,
                    due_date = ?,
                    frequency = ?,
                    status = ?,
                    autopay = ?,
                    notes = ?,
                    updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    bill_data["name"],
                    bill_data["amount"],
                    bill_data["due_date"],
                    bill_data["frequency"],
                    bill_data["status"],
                    bill_data["autopay"],
                    bill_data["notes"],
                    utc_now(),
                    bill_id,
                    user_id,
                ),
            )
            connection.commit()
            bill = fetch_bill_row(connection, user_id, bill_id)
        return jsonify({"message": "Bill updated successfully.", "bill": bill})
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


@app.delete("/bills/<int:bill_id>")
def delete_bill(bill_id: int):
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            if not ensure_owned_record(connection, "bills", user_id, bill_id):
                return json_error("Bill not found.", 404)
            connection.execute("DELETE FROM bills WHERE id = ? AND user_id = ?", (bill_id, user_id))
            connection.commit()
        return jsonify({"message": "Bill deleted successfully."})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.get("/settings")
def get_settings():
    try:
        with get_db() as connection:
            user = require_authenticated_user(connection)
            return jsonify({"settings": fetch_settings(connection, int(user["id"]))})
    except PermissionError as error:
        return json_error(str(error), 401)


@app.put("/settings")
def update_settings():
    try:
        payload = parse_json_request()
        with get_db() as connection:
            user = require_authenticated_user(connection)
            user_id = int(user["id"])
            settings_data = validate_settings_payload(user_id, payload)
            connection.execute(
                "UPDATE users SET name = ? WHERE id = ?",
                (settings_data["name"], user_id),
            )
            connection.execute(
                """
                UPDATE settings
                SET
                    currency = ?,
                    week_start = ?,
                    default_view = ?,
                    bill_reminders = ?,
                    goal_alerts = ?,
                    updated_at = ?
                WHERE user_id = ?
                """,
                (
                    settings_data["currency"],
                    settings_data["week_start"],
                    settings_data["default_view"],
                    settings_data["bill_reminders"],
                    settings_data["goal_alerts"],
                    utc_now(),
                    user_id,
                ),
            )
            connection.commit()
            settings_payload = fetch_settings(connection, user_id)
        return jsonify({"message": "Settings updated successfully.", "settings": settings_payload})
    except ValueError as error:
        return json_error(str(error), 400)
    except PermissionError as error:
        return json_error(str(error), 401)


if __name__ == "__main__":
    init_db()
    app.run(debug=True)
else:
    init_db()
