from fastapi import FastAPI, HTTPException, Depends, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
from kubernetes_api import router as kubernetes_router

from auth_security import (
    create_access_token,
    get_current_user,
    require_roles
)

import docker
import uuid
import sqlite3
import hashlib
import hmac
import os
import io
import json
import tarfile
import socket
import time
import re
import secrets
import smtplib
import csv
import shutil
from pathlib import Path
from email.message import EmailMessage
from fastapi.responses import StreamingResponse, FileResponse
from urllib.parse import urlsplit
from datetime import datetime, timezone
from dotenv import load_dotenv


load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

# ============================================================
# CONFIGURATION
# ============================================================

DATABASE = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "cloudlabx.db"
)

ACADEMIC_YEARS = {
    "First Year": [1, 2],
    "Second Year": [3, 4],
    "Third Year": [5, 6],
    "Final Year": [7, 8]
}

DEPARTMENT_SPECIALISATIONS = {
    "Information Technology": [],
    "Computer Engineering": [
        "Computer Science and AI/ML",
        "Computer Science and Data Science",
        "Computer Science and Cyber Security",
        "Computer Science and Business Systems"
    ],
    "Electronics": [
        "Electronics and Telecommunication",
        "Electronics and Computer Science"
    ],
    "Instrumentation": []
}


def get_db_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def get_semesters(academic_year):
    return ACADEMIC_YEARS.get(academic_year, [])


def validate_academic_year(academic_year):
    if academic_year not in ACADEMIC_YEARS:
        raise HTTPException(
            status_code=400,
            detail="Invalid academic year"
        )


def validate_semester(academic_year, semester):
    validate_academic_year(academic_year)

    if semester not in ACADEMIC_YEARS[academic_year]:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid semester for {academic_year}"
        )


def validate_department(department, specialisation):
    if department not in DEPARTMENT_SPECIALISATIONS:
        raise HTTPException(
            status_code=400,
            detail="Invalid department"
        )

    available = DEPARTMENT_SPECIALISATIONS[department]

    if available:
        if specialisation not in available:
            raise HTTPException(
                status_code=400,
                detail="Please select a valid specialisation for this department"
            )
    elif specialisation:
        raise HTTPException(
            status_code=400,
            detail="This department does not have a specialisation"
        )


def normalise_divisions(divisions):
    if isinstance(divisions, str):
        divisions = divisions.split(",")

    result = []

    for division in divisions or []:
        value = str(division).strip().upper()

        if value and value not in result:
            result.append(value)

    if not result:
        raise HTTPException(
            status_code=400,
            detail="At least one division is required"
        )

    return result


def legacy_subject_division_key(department, specialisation, semester):
    """
    The original subjects table has a UNIQUE constraint on
    (subject_code, academic_year, division).

    A unique internal division key lets one subject row represent
    multiple divisions without rebuilding the original subjects table.
    Actual divisions are stored in subject_divisions.
    """
    department_key = "".join(
        character for character in department.upper()
        if character.isalnum()
    )[:12]

    specialisation_key = "".join(
        character for character in (specialisation or "NONE").upper()
        if character.isalnum()
    )[:12]

    return f"MULTI_{department_key}_{specialisation_key}_S{semester}"


# ============================================================
# DATABASE INITIALISATION AND MIGRATION
# ============================================================

def init_db():
    conn = get_db_connection()

    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL
            )
        """)

        user_columns = {
            row["name"]
            for row in conn.execute(
                "PRAGMA table_info(users)"
            ).fetchall()
        }

        user_new_columns = {
            "role": "TEXT NOT NULL DEFAULT 'student'",
            "email": "TEXT",
            "full_name": "TEXT",
            "roll_number": "TEXT",
            "academic_year": "TEXT",
            "division": "TEXT",
            "is_active": "INTEGER NOT NULL DEFAULT 1",
            "must_change_password": "INTEGER NOT NULL DEFAULT 0",
            "token_version": "INTEGER NOT NULL DEFAULT 0",
            "department": "TEXT DEFAULT 'Information Technology'",
            "specialisation": "TEXT",
            "semester": "INTEGER"
        }

        for column, definition in user_new_columns.items():
            if column not in user_columns:
                conn.execute(
                    f"ALTER TABLE users ADD COLUMN {column} {definition}"
                )

        # Older/manual records may contain role values such as "Faculty"
        # or "HOD_ADMIN". All permission checks and frontend routing use
        # canonical lowercase role names, so normalise them once at startup.
        conn.execute("""
            UPDATE users
            SET role = LOWER(TRIM(role))
            WHERE role IS NOT NULL
        """)

        conn.execute("""
            CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
            ON users(LOWER(email))
            WHERE email IS NOT NULL
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS subjects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_name TEXT NOT NULL,
                subject_code TEXT NOT NULL,
                academic_year TEXT NOT NULL,
                division TEXT NOT NULL,
                faculty_id INTEGER NOT NULL,
                created_by INTEGER NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(subject_code, academic_year, division),
                FOREIGN KEY (faculty_id) REFERENCES users(id),
                FOREIGN KEY (created_by) REFERENCES users(id)
            )
        """)

        subject_columns = {
            row["name"]
            for row in conn.execute(
                "PRAGMA table_info(subjects)"
            ).fetchall()
        }

        subject_new_columns = {
            "department": "TEXT DEFAULT 'Information Technology'",
            "specialisation": "TEXT",
            "semester": "INTEGER"
        }

        for column, definition in subject_new_columns.items():
            if column not in subject_columns:
                conn.execute(
                    f"ALTER TABLE subjects ADD COLUMN {column} {definition}"
                )

        # One subject can now be associated with multiple divisions.
        conn.execute("""
            CREATE TABLE IF NOT EXISTS subject_divisions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_id INTEGER NOT NULL,
                division TEXT NOT NULL,
                UNIQUE(subject_id, division),
                FOREIGN KEY (subject_id)
                    REFERENCES subjects(id)
                    ON DELETE CASCADE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS experiments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                subject_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                theory TEXT NOT NULL,
                instructions TEXT NOT NULL,
                deadline TEXT,
                max_marks INTEGER NOT NULL DEFAULT 100,
                is_published INTEGER NOT NULL DEFAULT 1,
                created_by INTEGER NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (subject_id) REFERENCES subjects(id),
                FOREIGN KEY (created_by) REFERENCES users(id)
            )
        """)

        experiment_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(experiments)").fetchall()
        }
        if "environment_template" not in experiment_columns:
            conn.execute("ALTER TABLE experiments ADD COLUMN environment_template TEXT NOT NULL DEFAULT 'python'")
        if "rubric_json" not in experiment_columns:
            conn.execute("ALTER TABLE experiments ADD COLUMN rubric_json TEXT")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                experiment_id INTEGER NOT NULL,
                student_id INTEGER NOT NULL,
                submission_text TEXT,
                submission_url TEXT,
                submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
                marks_obtained REAL,
                feedback TEXT,
                graded_by INTEGER,
                graded_at TEXT,
                status TEXT NOT NULL DEFAULT 'submitted',
                UNIQUE(experiment_id, student_id),
                FOREIGN KEY (experiment_id) REFERENCES experiments(id),
                FOREIGN KEY (student_id) REFERENCES users(id),
                FOREIGN KEY (graded_by) REFERENCES users(id)
            )
        """)

        # Keep a read-only snapshot and workspace reference for faculty review.
        submission_columns = {row["name"] for row in conn.execute("PRAGMA table_info(submissions)").fetchall()}
        for column, definition in {
            "rubric_scores": "TEXT",
            "workspace_snapshot": "TEXT",
            "workspace_container_id": "TEXT",
            "workspace_url": "TEXT",
            "workspace_id": "TEXT",
        }.items():
            if column not in submission_columns:
                conn.execute(f"ALTER TABLE submissions ADD COLUMN {column} {definition}")

        # Migrate existing accounts.
        # Existing records are retained and assigned the default department.
        # Their semester is inferred as the first semester of their year.
        for academic_year, semesters in ACADEMIC_YEARS.items():
            conn.execute("""
                UPDATE users
                SET semester = ?
                WHERE academic_year = ?
                  AND semester IS NULL
            """, (semesters[0], academic_year))

        # Migrate existing subjects.
        for academic_year, semesters in ACADEMIC_YEARS.items():
            conn.execute("""
                UPDATE subjects
                SET semester = ?
                WHERE academic_year = ?
                  AND semester IS NULL
            """, (semesters[0], academic_year))

        # Preserve existing subject divisions by copying them into
        # the new mapping table.
        conn.execute("""
            INSERT OR IGNORE INTO subject_divisions (
                subject_id,
                division
            )
            SELECT id, UPPER(TRIM(division))
            FROM subjects
            WHERE division IS NOT NULL
              AND TRIM(division) != ''
              AND division NOT LIKE 'MULTI_%'
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_subjects_faculty
            ON subjects(faculty_id)
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_subjects_academic_group
            ON subjects(
                department,
                specialisation,
                academic_year,
                semester
            )
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_subject_divisions_division
            ON subject_divisions(division)
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_experiments_subject
            ON experiments(subject_id)
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_submissions_student
            ON submissions(student_id)
        """)

        # Platform features: notification inbox, audit trail and password reset OTPs.
        conn.execute("""CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
            title TEXT NOT NULL, message TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'general',
            target_url TEXT, is_read INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )""")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at)")
        conn.execute("""CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER, actor_name TEXT,
            actor_role TEXT, action TEXT NOT NULL, entity_type TEXT, entity_id TEXT,
            details TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS password_reset_otps (
            id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
            otp_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
            used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )""")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_reset_user ON password_reset_otps(user_id, used, created_at)")

        # New academic collaboration features. All migrations are additive.
        conn.execute("""CREATE TABLE IF NOT EXISTS experiment_attachments (
            id INTEGER PRIMARY KEY AUTOINCREMENT, experiment_id INTEGER NOT NULL,
            original_name TEXT NOT NULL, stored_name TEXT NOT NULL, content_type TEXT,
            size_bytes INTEGER NOT NULL DEFAULT 0, uploaded_by INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(experiment_id) REFERENCES experiments(id) ON DELETE CASCADE,
            FOREIGN KEY(uploaded_by) REFERENCES users(id)
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS announcements (
            id INTEGER PRIMARY KEY AUTOINCREMENT, subject_id INTEGER NOT NULL,
            faculty_id INTEGER NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
            FOREIGN KEY(faculty_id) REFERENCES users(id)
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS lab_timetable (
            id INTEGER PRIMARY KEY AUTOINCREMENT, subject_id INTEGER NOT NULL,
            faculty_id INTEGER NOT NULL, day_of_week TEXT NOT NULL,
            start_time TEXT NOT NULL, end_time TEXT NOT NULL, room TEXT,
            academic_year TEXT, semester INTEGER, division TEXT,
            notes TEXT, created_by INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
            FOREIGN KEY(faculty_id) REFERENCES users(id),
            FOREIGN KEY(created_by) REFERENCES users(id)
        )""")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_attachments_experiment ON experiment_attachments(experiment_id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_announcements_subject ON announcements(subject_id, created_at)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_timetable_day ON lab_timetable(day_of_week, start_time)")

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


init_db()


def add_notification(conn, user_id, title, message, category="general", target_url=None):
    if user_id is None:
        return
    conn.execute("INSERT INTO notifications(user_id,title,message,category,target_url) VALUES(?,?,?,?,?)",
                 (user_id, title[:160], message[:1000], category[:40], target_url))


def add_audit_log(conn, actor, action, entity_type=None, entity_id=None, details=None):
    # Routine grading is visible in submission records; keep the admin audit trail focused on operational changes.
    if str(action).lower() in {"submission_graded", "submission graded", "grade_saved", "experiment_submitted", "submission_submitted"}:
        return
    conn.execute("INSERT INTO audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?,?)",
                 (actor.get("id") if actor else None, actor.get("full_name") or actor.get("username") if actor else "System",
                  actor.get("role") if actor else "system", action, entity_type, str(entity_id) if entity_id is not None else None,
                  json.dumps(details or {}, ensure_ascii=False)[:4000]))


def otp_pepper():
    configured = os.getenv("CLOUDLABX_OTP_PEPPER", "").strip()
    if configured:
        return configured
    secret_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cloudlabx_secret")
    with open(secret_path, "rb") as secret_file:
        return hashlib.sha256(secret_file.read()).hexdigest()


def smtp_send_message(message):
    """Send an EmailMessage using the SMTP settings loaded from backend/.env."""
    host = os.getenv("CLOUDLABX_SMTP_HOST", "").strip()
    port = int(os.getenv("CLOUDLABX_SMTP_PORT", "587"))
    sender = os.getenv("CLOUDLABX_SMTP_USER", "").strip()
    password = os.getenv("CLOUDLABX_SMTP_PASSWORD", "").strip()

    if not host or not sender or not password:
        raise HTTPException(
            status_code=503,
            detail="Email is not configured. Create backend/.env and set CLOUDLABX_SMTP_HOST, CLOUDLABX_SMTP_USER and CLOUDLABX_SMTP_PASSWORD, then restart the backend. See README email setup."
        )

    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=20) as server:
                server.ehlo()
                server.login(sender, password)
                server.send_message(message)
        else:
            with smtplib.SMTP(host, port, timeout=20) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(sender, password)
                server.send_message(message)
    except (smtplib.SMTPException, OSError, TimeoutError) as exc:
        # Keep details in the backend terminal, but never expose credentials.
        print(f"[CloudLabX email] SMTP delivery failed ({type(exc).__name__}): {exc}")
        raise HTTPException(
            status_code=503,
            detail=f"CloudLabX could not send email through {host}:{port}. Check the SMTP host/port, sender address, Google App Password, and account security settings. Backend log: {type(exc).__name__}."
        )


def send_reset_email(recipient, otp):
    sender = os.getenv("CLOUDLABX_SMTP_USER", "").strip()
    from_name = os.getenv("CLOUDLABX_EMAIL_FROM_NAME", "CloudLabX").strip() or "CloudLabX"
    msg = EmailMessage()
    msg["Subject"] = "Your CloudLabX password reset code"
    msg["From"] = f"{from_name} <{sender}>" if sender else from_name
    msg["To"] = recipient
    msg.set_content(
        f"Your CloudLabX password reset code is {otp}.\n\n"
        "This code expires in 5 minutes and can be used only once. "
        "CloudLabX staff will never ask you to share this code. "
        "If you did not request this reset, you can ignore this email."
    )
    smtp_send_message(msg)


def send_smtp_test_email(recipient):
    sender = os.getenv("CLOUDLABX_SMTP_USER", "").strip()
    from_name = os.getenv("CLOUDLABX_EMAIL_FROM_NAME", "CloudLabX").strip() or "CloudLabX"
    msg = EmailMessage()
    msg["Subject"] = "CloudLabX email configuration test"
    msg["From"] = f"{from_name} <{sender}>" if sender else from_name
    msg["To"] = recipient
    msg.set_content(
        "This is a test email from CloudLabX.\n\n"
        "Your SMTP settings are working. Password reset verification codes can now be delivered."
    )
    smtp_send_message(msg)


# ============================================================
# PASSWORD SECURITY
# ============================================================

def hash_password(password: str):
    salt = os.urandom(16)

    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        100000
    )

    return salt.hex() + ":" + password_hash.hex()


def verify_password(password: str, stored_password: str):
    try:
        salt_hex, stored_hash = stored_password.split(":")
        salt = bytes.fromhex(salt_hex)

        password_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            100000
        )

        return hmac.compare_digest(
            password_hash.hex(),
            stored_hash
        )

    except Exception:
        return False


# ============================================================
# DOCKER
# ============================================================

try:
    client = docker.from_env()
    client.ping()
    docker_available = True

except Exception:
    client = None
    docker_available = False


IMAGE_NAME = "cloudlab-python:1.0"
WEB_IMAGE_NAME = "cloudlab-web:3.0"
DEVOPS_IMAGE_NAME = "cloudlab-devops:3.0"
# Lightweight environment registry. Java/C/C++ and SQL use external browser
# tools, so they do not require additional Docker images. Jupyter notebooks
# run inside the existing Python code-server image.
EXPERIMENT_ENVIRONMENTS = {
    "python": {"label": "Python · VS Code + Notebooks", "image": IMAGE_NAME, "editor_port": 8080, "project_path": "/home/coder/project", "kind": "code"},
    "web": {"label": "Web Development", "image": WEB_IMAGE_NAME, "editor_port": 8080, "preview_port": 3000, "project_path": "/home/coder/project", "kind": "code"},
    "java": {"label": "Java / C / C++ Online Compiler", "kind": "external", "external_url": "https://onecompiler.com/"},
    "sql": {"label": "SQLite / SQL Online Editor", "kind": "external", "external_url": "https://onecompiler.com/sqlite"},
    "jupyter": {"label": "AI / ML · Python Notebooks", "image": IMAGE_NAME, "editor_port": 8080, "project_path": "/home/coder/project", "kind": "code"},
    "devops": {"label": "Linux / DevOps", "image": DEVOPS_IMAGE_NAME, "editor_port": 8080, "project_path": "/home/coder/project", "kind": "code"},
}


# ============================================================
# ACTIVE LABS
# ============================================================

active_labs = {}
active_web_labs = {}
active_devops_labs = {}


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(title="CloudLabX")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(
    kubernetes_router,
    dependencies=[Depends(get_current_user)]
)


# ============================================================
# REQUEST MODELS
# ============================================================

class UserAuth(BaseModel):
    username: str
    password: str
    department: Optional[str] = None
    academic_year: Optional[str] = None
    semester: Optional[int] = None


class AdminCreateUser(BaseModel):
    email: str
    password: str
    role: str
    full_name: str

    roll_number: Optional[str] = None
    academic_year: Optional[str] = None
    semester: Optional[int] = None
    division: Optional[str] = None

    department: str = "Information Technology"
    specialisation: Optional[str] = None


class AssignEmailRequest(BaseModel):
    email: str


class AssignAcademicDetailsRequest(BaseModel):
    academic_year: str
    division: str
    semester: Optional[int] = None
    department: str = "Information Technology"
    specialisation: Optional[str] = None


class AssignFacultyRequest(BaseModel):
    faculty_id: int


class CreateSubjectRequest(BaseModel):
    subject_name: str
    subject_code: str
    academic_year: str
    faculty_id: int

    department: str = "Information Technology"
    specialisation: Optional[str] = None
    semester: Optional[int] = None

    # New frontend should send divisions as a list.
    # The old single-division field remains supported.
    divisions: list[str] = Field(default_factory=list)
    division: Optional[str] = None


class CreateExperimentRequest(BaseModel):
    title: str
    theory: str
    instructions: str
    deadline: str
    max_marks: int = 100
    environment_template: str = "python"
    grading_rubric: list[dict] = Field(default_factory=list)


class SaveExperimentWorkRequest(BaseModel):
    submission_text: str = ""
    submission_url: Optional[str] = None


class GradeSubmissionRequest(BaseModel):
    marks_obtained: float
    feedback: str = ""
    rubric_scores: Optional[dict] = None


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str


# ============================================================
# PASSWORD RECOVERY, NOTIFICATIONS AND ADMIN REPORTING
# ============================================================

@app.post("/admin/email/test")
def test_email_configuration(current_user=Depends(require_roles("hod_admin"))):
    """Send a test email to the logged-in HOD/Admin's registered email."""
    recipient = (current_user.get("email") or "").strip()
    if not recipient:
        raise HTTPException(status_code=400, detail="Your admin account has no registered email address.")
    send_smtp_test_email(recipient)
    return {"message": f"Test email sent to {recipient}. Check Inbox and Spam/Junk."}

@app.post("/auth/forgot-password")
def forgot_password(request: ForgotPasswordRequest):
    email=request.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=400, detail="Enter a valid registered email address.")
    conn=get_db_connection()
    try:
        user=conn.execute("SELECT id,email FROM users WHERE LOWER(email)=? AND is_active=1", (email,)).fetchone()
        # Use a generic response for unknown addresses to avoid account enumeration.
        if not user:
            return {"message":"If this email belongs to an active CloudLabX account, a verification code has been sent."}
        now=int(time.time())
        recent=conn.execute("SELECT created_at FROM password_reset_otps WHERE user_id=? AND created_at>? ORDER BY id DESC LIMIT 1", (user["id"], now-60)).fetchone()
        if recent:
            raise HTTPException(status_code=429, detail="Please wait one minute before requesting another code.")
        otp=f"{secrets.randbelow(1000000):06d}"
        otp_hash=hashlib.sha256((otp+otp_pepper()).encode()).hexdigest()
        conn.execute("UPDATE password_reset_otps SET used=1 WHERE user_id=? AND used=0", (user["id"],))
        conn.execute("INSERT INTO password_reset_otps(user_id,otp_hash,expires_at,created_at) VALUES(?,?,?,?)", (user["id"], otp_hash, now+300, now))
        conn.commit()
        try:
            send_reset_email(email, otp)
        except HTTPException:
            conn.execute("UPDATE password_reset_otps SET used=1 WHERE user_id=? AND used=0", (user["id"],)); conn.commit()
            raise
        return {"message":"If this email belongs to an active CloudLabX account, a verification code has been sent."}
    finally:
        conn.close()


@app.post("/auth/reset-password")
def reset_password(request: ResetPasswordRequest):
    email=request.email.strip().lower()
    if len(request.new_password)<8:
        raise HTTPException(status_code=400, detail="New password must contain at least 8 characters.")
    conn=get_db_connection()
    try:
        user=conn.execute("SELECT id FROM users WHERE LOWER(email)=? AND is_active=1", (email,)).fetchone()
        if not user:
            raise HTTPException(status_code=400, detail="The verification code is invalid or expired.")
        row=conn.execute("SELECT * FROM password_reset_otps WHERE user_id=? AND used=0 ORDER BY id DESC LIMIT 1", (user["id"],)).fetchone()
        if not row or int(row["expires_at"])<int(time.time()) or int(row["attempts"])>=5:
            raise HTTPException(status_code=400, detail="The verification code is invalid or expired. Request a new code.")
        otp_hash=hashlib.sha256((request.otp.strip()+otp_pepper()).encode()).hexdigest()
        if not hmac.compare_digest(otp_hash, row["otp_hash"]):
            conn.execute("UPDATE password_reset_otps SET attempts=attempts+1 WHERE id=?", (row["id"],)); conn.commit()
            raise HTTPException(status_code=400, detail="The verification code is invalid or expired.")
        conn.execute("UPDATE users SET password=?, must_change_password=0, token_version=token_version+1 WHERE id=?", (hash_password(request.new_password), user["id"]))
        conn.execute("UPDATE password_reset_otps SET used=1 WHERE user_id=?", (user["id"],))
        add_audit_log(conn, {"id":user["id"],"username":email,"full_name":email,"role":"account"}, "password_reset", "user", user["id"])
        conn.commit()
        return {"message":"Password reset successfully. You can now sign in with your new password."}
    finally:
        conn.close()


@app.get("/notifications")
def list_notifications(current_user=Depends(get_current_user)):
    conn=get_db_connection()
    try:
        rows=conn.execute("SELECT id,title,message,category,target_url,is_read,created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 60", (current_user["id"],)).fetchall()
        unread=conn.execute("SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND is_read=0", (current_user["id"],)).fetchone()["n"]
        return {"notifications":[dict(r) for r in rows],"unread_count":unread}
    finally: conn.close()


@app.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id:int, current_user=Depends(get_current_user)):
    conn=get_db_connection()
    try:
        cur=conn.execute("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?", (notification_id,current_user["id"]))
        if not cur.rowcount: raise HTTPException(status_code=404, detail="Notification not found")
        conn.commit(); return {"message":"Notification marked as read"}
    finally: conn.close()


@app.post("/notifications/read-all")
def mark_all_notifications_read(current_user=Depends(get_current_user)):
    conn=get_db_connection()
    try:
        conn.execute("UPDATE notifications SET is_read=1 WHERE user_id=?", (current_user["id"],)); conn.commit()
        return {"message":"All notifications marked as read"}
    finally: conn.close()


@app.get("/admin/analytics")
def admin_analytics(current_user=Depends(require_roles("hod_admin"))):
    conn=get_db_connection()
    try:
        users=conn.execute("SELECT LOWER(role) role, COUNT(*) total, SUM(CASE WHEN is_active=1 THEN 1 ELSE 0 END) active FROM users GROUP BY LOWER(role)").fetchall()
        counts={r["role"]:{"total":r["total"],"active":r["active"] or 0} for r in users}
        submissions=conn.execute("SELECT status,COUNT(*) total FROM submissions GROUP BY status").fetchall()
        weekly=conn.execute("SELECT strftime('%Y-%W', submitted_at) period, COUNT(*) total FROM submissions WHERE submitted_at >= datetime('now','-12 weeks') GROUP BY period ORDER BY period").fetchall()
        dept=conn.execute("SELECT COALESCE(department,'Unassigned') label, COUNT(*) total FROM users WHERE LOWER(role)='student' GROUP BY department ORDER BY total DESC").fetchall()
        activity=conn.execute("SELECT action,COUNT(*) total FROM audit_logs WHERE LOWER(action) NOT IN ('submission_graded','submission graded','grade_saved','experiment_submitted','submission_submitted') AND created_at >= datetime('now','-30 days') GROUP BY action ORDER BY total DESC LIMIT 8").fetchall()
        subjects=conn.execute("SELECT COUNT(*) FROM subjects").fetchone()[0]
        experiments=conn.execute("SELECT COUNT(*) FROM experiments").fetchone()[0]
        timetable=conn.execute("SELECT COUNT(*) FROM lab_timetable").fetchone()[0]
        announcements=conn.execute("SELECT COUNT(*) FROM announcements").fetchone()[0]
        return {"users":counts,"subjects":subjects,"experiments":experiments,"timetable_slots":timetable,"announcements":announcements,"submissions":{r["status"]:r["total"] for r in submissions},"submission_trend":[dict(r) for r in weekly],"students_by_department":[dict(r) for r in dept],"admin_activity":[dict(r) for r in activity]}
    finally: conn.close()

@app.get("/admin/audit-logs")
def get_audit_logs(limit:int=100, current_user=Depends(require_roles("hod_admin"))):
    conn=get_db_connection()
    try:
        rows=conn.execute("SELECT * FROM audit_logs WHERE LOWER(action) NOT IN ('submission_graded','submission graded','grade_saved','experiment_submitted','submission_submitted') ORDER BY id DESC LIMIT ?", (max(1,min(limit,300)),)).fetchall()
        return {"logs":[dict(r) for r in rows]}
    finally: conn.close()


@app.get("/admin/reports/submissions.csv")
def export_submissions_csv(current_user=Depends(require_roles("hod_admin"))):
    conn=get_db_connection()
    try:
        rows=conn.execute("""SELECT u.full_name,u.email,u.roll_number,u.department,u.specialisation,u.academic_year,u.semester,u.division, s.subject_name,e.title experiment_title,sub.status,sub.marks_obtained,e.max_marks,sub.feedback,sub.submitted_at,sub.graded_at FROM submissions sub JOIN users u ON u.id=sub.student_id JOIN experiments e ON e.id=sub.experiment_id JOIN subjects s ON s.id=e.subject_id ORDER BY u.full_name,e.title""").fetchall()
        def generate():
            import io
            buffer=io.StringIO(); writer=csv.writer(buffer)
            writer.writerow(["Student","Email","Roll number","Department","Specialisation","Academic year","Semester","Division","Subject","Experiment","Status","Marks","Maximum marks","Feedback","Submitted at","Graded at"])
            yield buffer.getvalue(); buffer.seek(0); buffer.truncate(0)
            for row in rows:
                writer.writerow(list(row)); yield buffer.getvalue(); buffer.seek(0); buffer.truncate(0)
        return StreamingResponse(generate(), media_type="text/csv", headers={"Content-Disposition":"attachment; filename=cloudlabx-submissions.csv"})
    finally: conn.close()


# ============================================================
# HOME AND STATUS
# ============================================================

@app.get("/")
def home():
    return {
        "message": "CloudLabX backend is running!",
        "status": "online"
    }


@app.get("/environments")
def get_experiment_environments(current_user=Depends(get_current_user)):
    return {"environments": [
        {"id": key, "label": value["label"], "interface": "Online tool" if value["kind"] == "external" else "VS Code", "preview": bool(value.get("preview_port"))}
        for key, value in EXPERIMENT_ENVIRONMENTS.items()
    ]}


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "database": os.path.exists(DATABASE),
        "docker_connected": docker_available
    }


@app.get("/docker-test")
def docker_test():
    if not docker_available:
        return {
            "docker_connected": False,
            "containers": 0
        }

    try:
        containers = client.containers.list(all=True)

        return {
            "docker_connected": True,
            "containers": len(containers)
        }

    except Exception as e:
        return {
            "docker_connected": False,
            "error": str(e)
        }


@app.get("/academic-structure")
def get_academic_structure():
    return {
        "departments": DEPARTMENT_SPECIALISATIONS,
        "academic_years": ACADEMIC_YEARS
    }


# ============================================================
# AUTHENTICATION
# ============================================================

@app.post("/auth/signup")
def signup():
    raise HTTPException(
        status_code=403,
        detail="Public registration is disabled. Contact HOD/Admin."
    )


@app.post("/auth/login")
def login(user: UserAuth):
    login_id = user.username.strip()
    password = user.password

    if not login_id or not password:
        raise HTTPException(
            status_code=400,
            detail="Email/username and password are required"
        )

    conn = get_db_connection()

    try:
        stored_user = conn.execute("""
            SELECT
                id,
                username,
                password,
                email,
                full_name,
                LOWER(TRIM(role)) AS role,
                is_active,
                must_change_password,
                department,
                specialisation,
                academic_year,
                semester,
                division
            FROM users
            WHERE LOWER(TRIM(username)) = LOWER(?)
               OR LOWER(TRIM(COALESCE(email, ''))) = LOWER(?)
            ORDER BY CASE
                WHEN LOWER(TRIM(username)) = LOWER(?) THEN 0
                ELSE 1
            END
            LIMIT 1
        """, (login_id, login_id, login_id)).fetchone()

    finally:
        conn.close()

    if not stored_user:
        raise HTTPException(
            status_code=401,
            detail="Invalid username/email or password"
        )

    if not verify_password(password, stored_user["password"]):
        raise HTTPException(
            status_code=401,
            detail="Invalid username/email or password"
        )

    # Check account status before academic-group validation so inactive
    # accounts always receive the correct actionable message.
    if not stored_user["is_active"]:
        raise HTTPException(
            status_code=403,
            detail="Your account is inactive. Contact HOD/Admin."
        )

    role = (stored_user["role"] or "").strip().lower()

    # Academic login selections apply only to students. Faculty and HOD/Admin
    # accounts can sign in with their credentials without student details.
    if role == "student":
        if not user.department or not user.academic_year or user.semester is None:
            raise HTTPException(
                status_code=400,
                detail="Students must select their registered department, academic year and semester before login"
            )

        if (
            user.department.strip() != (stored_user["department"] or "")
            or user.academic_year.strip() != (stored_user["academic_year"] or "")
            or int(user.semester) != int(stored_user["semester"] or -1)
        ):
            raise HTTPException(
                status_code=401,
                detail="The selected academic details do not match your HOD-registered account"
            )

    if role not in {"student", "faculty", "hod_admin"}:
        raise HTTPException(
            status_code=403,
            detail="This account has an unsupported role. Contact HOD/Admin."
        )

    access_token = create_access_token(stored_user["id"])

    return {
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "username": stored_user["username"],
        "user": {
            "id": stored_user["id"],
            "username": stored_user["username"],
            "email": stored_user["email"],
            "full_name": stored_user["full_name"],
            "role": role,
            "must_change_password": bool(
                stored_user["must_change_password"]
            ),
            "department": stored_user["department"],
            "specialisation": stored_user["specialisation"],
            "academic_year": stored_user["academic_year"],
            "semester": stored_user["semester"],
            "division": stored_user["division"]
        }
    }


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


@app.post("/auth/change-password")
def change_password(
    request: ChangePasswordRequest,
    current_user=Depends(get_current_user)
):
    if len(request.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must contain at least 8 characters")
    if request.current_password == request.new_password:
        raise HTTPException(status_code=400, detail="Choose a password different from your temporary password")

    conn = get_db_connection()
    try:
        row = conn.execute("SELECT password FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        if not row or not verify_password(request.current_password, row["password"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        conn.execute("UPDATE users SET password = ?, must_change_password = 0, token_version=token_version+1 WHERE id = ?", (hash_password(request.new_password), current_user["id"]))
        add_audit_log(conn, current_user, "password_changed", "user", current_user["id"])
        conn.commit()
        return {"message": "Password updated successfully. Please continue to CloudLabX.", "access_token": create_access_token(current_user["id"]), "token_type": "bearer"}
    finally:
        conn.close()


@app.get("/auth/me")
def get_me(current_user=Depends(get_current_user)):
    return current_user


# ============================================================
# ADMIN: VIEW USERS
# ============================================================

@app.get("/auth/users")
def get_users(
    current_user=Depends(require_roles("hod_admin"))
):
    conn = get_db_connection()

    try:
        users = conn.execute("""
            SELECT
                id,
                username,
                email,
                full_name,
                LOWER(TRIM(role)) AS role,
                roll_number,
                department,
                specialisation,
                academic_year,
                semester,
                division,
                is_active
            FROM users
            ORDER BY id
        """).fetchall()

        return {
            "users": [dict(user) | {
                "is_active": bool(user["is_active"])
            } for user in users]
        }

    finally:
        conn.close()


# ============================================================
# ADMIN: BULK PDF ACCOUNT IMPORT
# ============================================================

PDF_HEADER_ALIASES = {
    "serial": {"serial number", "serial no", "sr no", "sr number", "s no", "sno", "sr"},
    "name": {"name", "full name", "student name", "faculty name"},
    "roll_number": {"roll number", "roll no", "roll", "registration number"},
    "email": {"email", "email id", "email address", "e mail"},
    "department": {"department", "department name", "branch"},
    "specialisation": {"specialisation", "specialization", "specialisation if any", "specialization if any"},
    "academic_year": {"year", "academic year", "year of study"},
    "semester": {"semester", "sem"},
    "division": {"division", "div"},
    "temporary_password": {"temporary password", "temp password", "password"}
}


def _normalise_pdf_header(value):
    return re.sub(r"[^a-z0-9 ]", "", str(value or "").strip().lower()).replace("  ", " ")


def _parse_academic_year(value):
    raw = str(value or "").strip().lower()
    aliases = {
        "1": "First Year", "1st": "First Year", "1st year": "First Year", "first": "First Year", "first year": "First Year", "fy": "First Year",
        "2": "Second Year", "2nd": "Second Year", "2nd year": "Second Year", "second": "Second Year", "second year": "Second Year", "sy": "Second Year",
        "3": "Third Year", "3rd": "Third Year", "3rd year": "Third Year", "third": "Third Year", "third year": "Third Year", "ty": "Third Year",
        "4": "Final Year", "4th": "Final Year", "4th year": "Final Year", "final": "Final Year", "final year": "Final Year", "fourth year": "Final Year"
    }
    return aliases.get(raw, str(value or "").strip().title())


def _extract_pdf_account_rows(pdf_bytes):
    try:
        import pdfplumber
    except ImportError:
        raise HTTPException(status_code=500, detail="PDF import dependency missing. Install pdfplumber in the backend environment.")

    extracted = []
    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            for page in pdf.pages:
                for table in (page.extract_tables() or []):
                    if not table or len(table) < 2:
                        continue
                    header_index = None
                    mapping = {}
                    for index, raw_row in enumerate(table[:3]):
                        cells = [_normalise_pdf_header(cell) for cell in raw_row]
                        candidate = {}
                        for col_index, cell in enumerate(cells):
                            for key, aliases in PDF_HEADER_ALIASES.items():
                                if cell in aliases:
                                    candidate[key] = col_index
                        if "name" in candidate and "email" in candidate:
                            header_index, mapping = index, candidate
                            break
                    if header_index is None:
                        continue
                    for raw_row in table[header_index + 1:]:
                        if not raw_row:
                            continue
                        values = [str(cell or "").strip() for cell in raw_row]
                        if not any(values):
                            continue
                        row = {key: (values[idx] if idx < len(values) else "") for key, idx in mapping.items()}
                        if row.get("name") and row.get("email"):
                            extracted.append(row)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {exc}")

    # Fallback for spreadsheet-exported PDFs without visible table borders.
    # Reconstruct each text row using its email address as a reliable anchor.
    if not extracted:
        known_departments = sorted(DEPARTMENT_SPECIALISATIONS.keys(), key=len, reverse=True)
        known_specialisations = sorted(
            [item for values in DEPARTMENT_SPECIALISATIONS.values() for item in values],
            key=len,
            reverse=True
        )
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as fallback_pdf:
            fallback_pages = list(fallback_pdf.pages)
        for page_number, page in enumerate(fallback_pages, start=1):
            words = page.extract_words(x_tolerance=2, y_tolerance=3, keep_blank_chars=False)
            line_groups = {}
            for word in words:
                line_key = round(float(word.get("top", 0)) / 3) * 3
                line_groups.setdefault(line_key, []).append(word)
            for line_words in line_groups.values():
                line_words.sort(key=lambda item: item.get("x0", 0))
                tokens = [str(item.get("text", "")).strip() for item in line_words]
                line_text = " ".join(tokens)
                email_match = re.search(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", line_text)
                if not email_match:
                    continue
                email = email_match.group(0)
                before_email = line_text[:email_match.start()].strip().split()
                after_email = line_text[email_match.end():].strip()
                if not before_email:
                    continue
                if before_email and before_email[0].rstrip(".").isdigit():
                    serial = before_email.pop(0)
                else:
                    serial = str(len(extracted) + 1)
                roll_index = next((i for i, token in enumerate(before_email) if re.fullmatch(r"(?=.*[A-Z])(?=.*\d)[A-Z0-9-]{6,18}", token.upper())), None)
                roll_number = before_email.pop(roll_index) if roll_index is not None else ""
                name = " ".join(before_email).strip()
                if not name:
                    continue

                remainder = after_email
                department = next((item for item in known_departments if item.lower() in remainder.lower()), "")
                specialisation = next((item for item in known_specialisations if item.lower() in remainder.lower()), "")
                year_match = re.search(r"(First Year|Second Year|Third Year|Final Year|1st Year|2nd Year|3rd Year|4th Year|FY|SY|TY)", remainder, re.IGNORECASE)
                academic_year = year_match.group(0) if year_match else ""
                semester = ""
                division = ""
                temporary_password = ""
                if year_match:
                    tail = remainder[year_match.end():].strip().split()
                    if tail:
                        semester = tail[0].replace("Semester", "").strip()
                        tail = tail[1:]
                    if tail:
                        division = tail[0]
                        tail = tail[1:]
                    temporary_password = " ".join(tail)
                extracted.append({
                    "serial": serial, "name": name, "roll_number": roll_number,
                    "email": email, "department": department,
                    "specialisation": specialisation, "academic_year": academic_year,
                    "semester": semester, "division": division,
                    "temporary_password": temporary_password
                })

    if not extracted:
        raise HTTPException(status_code=400, detail="No readable table found. Please upload a text-based PDF with a visible header row and one student or faculty record per row.")
    return extracted


def _validate_bulk_account_row(row, role, row_number):
    errors = []
    clean = lambda value: re.sub(r"\s+", " ", str(value or "")).strip()
    name = clean(row.get("name"))
    email = clean(row.get("email")).lower()
    roll = clean(row.get("roll_number")).upper()
    department = clean(row.get("department"))
    specialisation_value = clean(row.get("specialisation"))
    specialisation = None if specialisation_value.lower() in {"", "-", "n/a", "na", "none"} else specialisation_value
    year_raw = clean(row.get("academic_year"))
    if year_raw.lower() in {"-", "n/a", "na", "none"}:
        year_raw = ""
    academic_year = _parse_academic_year(year_raw) if year_raw else None
    sem_raw = clean(row.get("semester"))
    if sem_raw.lower() in {"-", "n/a", "na", "none"}:
        sem_raw = ""
    division_value = clean(row.get("division"))
    division = None if division_value.lower() in {"", "-", "n/a", "na", "none"} else division_value.upper()

    expected_domain = "@dypatil.edu" if role == "student" else "@rait.ac.in"
    if not name: errors.append("Name is required")
    if not email or not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email): errors.append("Valid email is required")
    elif not email.endswith(expected_domain): errors.append(f"Email must end with {expected_domain}")
    if role == "student" and not roll: errors.append("Student roll number is required")
    if not department: errors.append("Department is required")
    elif department not in DEPARTMENT_SPECIALISATIONS: errors.append("Department is not in CloudLabX academic structure")
    elif DEPARTMENT_SPECIALISATIONS[department] and specialisation not in DEPARTMENT_SPECIALISATIONS[department]: errors.append("Select a valid specialisation for this department")
    elif not DEPARTMENT_SPECIALISATIONS[department] and specialisation: errors.append("This department does not use a specialisation")

    semester = None
    if academic_year:
        if academic_year not in ACADEMIC_YEARS:
            errors.append("Year must be First Year, Second Year, Third Year or Final Year")
        elif sem_raw:
            try:
                semester_match = re.fullmatch(r"(?:semester\s*)?([1-8])", sem_raw, flags=re.IGNORECASE)
                if not semester_match:
                    raise ValueError("invalid semester")
                semester = int(semester_match.group(1))
                if semester not in ACADEMIC_YEARS[academic_year]: errors.append("Semester does not match the selected year")
            except Exception:
                errors.append("Semester must be a number from 1 to 8")
        elif role == "student":
            errors.append("Semester is required for students")
    elif role == "student":
        errors.append("Academic year is required for students")
    if role == "student" and not division: errors.append("Division is required for students")

    return {
        "row_number": row_number,
        "serial": str(row.get("serial") or row_number),
        "name": name,
        "roll_number": roll or None,
        "email": email,
        "department": department,
        "specialisation": specialisation,
        "academic_year": academic_year,
        "semester": semester,
        "division": division,
        "valid": not errors,
        "errors": errors
    }


@app.post("/admin/users/preview-pdf")
async def preview_bulk_user_pdf(
    role: str,
    file: UploadFile = File(...),
    current_user=Depends(require_roles("hod_admin"))
):
    role = role.strip().lower()
    if role not in {"student", "faculty"}:
        raise HTTPException(status_code=400, detail="Choose Student or Faculty before uploading")
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file")
    contents = await file.read()
    if not contents or len(contents) > 12 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF must be non-empty and no larger than 12 MB")
    raw_rows = _extract_pdf_account_rows(contents)
    rows = [_validate_bulk_account_row(row, role, index + 1) for index, row in enumerate(raw_rows)]

    conn = get_db_connection()
    try:
        seen_emails = set()
        for row in rows:
            email = row["email"].lower()
            if email in seen_emails:
                row["valid"] = False
                row["errors"].append("Duplicate email in this PDF")
            seen_emails.add(email)
            if email and conn.execute("SELECT 1 FROM users WHERE LOWER(email)=LOWER(?) OR LOWER(username)=LOWER(?)", (email, email)).fetchone():
                row["valid"] = False
                row["errors"].append("Email already exists in CloudLabX")
        return {"role": role, "total": len(rows), "valid_count": sum(1 for row in rows if row["valid"]), "invalid_count": sum(1 for row in rows if not row["valid"]), "rows": rows}
    finally:
        conn.close()


class BulkImportRequest(BaseModel):
    role: str
    rows: list[dict]


@app.post("/admin/users/import-pdf")
def import_bulk_users(
    request: BulkImportRequest,
    current_user=Depends(require_roles("hod_admin"))
):
    role = request.role.strip().lower()
    if role not in {"student", "faculty"}:
        raise HTTPException(status_code=400, detail="Invalid account type")
    conn = get_db_connection()
    created, skipped = [], []
    seen_emails = set()
    temporary_password = "DypatilRAIT" if role == "student" else "Faculty@RAIT"
    domain = "@dypatil.edu" if role == "student" else "@rait.ac.in"
    try:
        for index, raw in enumerate(request.rows, start=1):
            row = _validate_bulk_account_row(raw, role, index)
            if not row["valid"]:
                skipped.append({"row": index, "name": row["name"], "email": row["email"], "errors": row["errors"]})
                continue
            if not row["email"].endswith(domain):
                skipped.append({"row": index, "name": row["name"], "email": row["email"], "errors": [f"Email must end with {domain}"]})
                continue
            if row["email"].lower() in seen_emails:
                skipped.append({"row": index, "name": row["name"], "email": row["email"], "errors": ["Duplicate email in this import"]})
                continue
            seen_emails.add(row["email"].lower())
            if conn.execute("SELECT 1 FROM users WHERE LOWER(email)=LOWER(?) OR LOWER(username)=LOWER(?)", (row["email"], row["email"])).fetchone():
                skipped.append({"row": index, "name": row["name"], "email": row["email"], "errors": ["Email already exists in CloudLabX"]})
                continue
            conn.execute("""INSERT INTO users (username,password,email,full_name,role,roll_number,department,specialisation,academic_year,semester,division,is_active,must_change_password)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,1,1)""", (
                row["email"], hash_password(temporary_password), row["email"], row["name"], role,
                row["roll_number"], row["department"], row["specialisation"], row["academic_year"],
                row["semester"], row["division"]
            ))
            created.append({"name": row["name"], "email": row["email"], "role": role})
        conn.commit()
        return {"message": f"Created {len(created)} {role} account(s).", "created_count": len(created), "skipped_count": len(skipped), "created": created, "skipped": skipped, "temporary_password": temporary_password}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# ============================================================
# ADMIN: CREATE STUDENT OR FACULTY
# ============================================================

@app.post("/admin/users")
def create_user(
    user: AdminCreateUser,
    current_user=Depends(require_roles("hod_admin"))
):
    email = user.email.strip().lower()
    password = user.password
    role = user.role.strip().lower()
    full_name = user.full_name.strip()

    if not email or "@" not in email:
        raise HTTPException(
            status_code=400,
            detail="A valid email address is required"
        )

    if len(password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 6 characters"
        )

    if role not in ["student", "faculty"]:
        raise HTTPException(
            status_code=400,
            detail="Role must be student or faculty"
        )

    required_domain = "@dypatil.edu" if role == "student" else "@rait.ac.in"
    if not email.endswith(required_domain):
        raise HTTPException(
            status_code=400,
            detail=f"{role.title()} email must end with {required_domain}"
        )

    if not full_name:
        raise HTTPException(
            status_code=400,
            detail="Full name is required"
        )

    department = user.department.strip()
    specialisation = (
        user.specialisation.strip()
        if user.specialisation else None
    )

    validate_department(department, specialisation)

    academic_year = user.academic_year.strip() if user.academic_year else None
    semester = user.semester

    # Backward compatibility for older frontend requests:
    # infer the first semester if the year is provided without a semester.
    if academic_year:
        validate_academic_year(academic_year)

        if semester is None:
            semester = get_semesters(academic_year)[0]

        validate_semester(academic_year, semester)

    if role == "student":
        if not all([
            user.roll_number,
            academic_year,
            user.division
        ]):
            raise HTTPException(
                status_code=400,
                detail="Students require roll number, department, academic year, semester and division"
            )

    division = (
        user.division.strip().upper()
        if user.division else None
    )

    conn = get_db_connection()

    try:
        existing = conn.execute("""
            SELECT id
            FROM users
            WHERE LOWER(email) = LOWER(?)
               OR LOWER(username) = LOWER(?)
        """, (email, email)).fetchone()

        if existing:
            raise HTTPException(
                status_code=400,
                detail="Email address or username is already registered"
            )

        conn.execute("""
            INSERT INTO users (
                username,
                password,
                email,
                full_name,
                role,
                roll_number,
                department,
                specialisation,
                academic_year,
                semester,
                division,
                is_active,
                must_change_password
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
        """, (
            email,
            hash_password(password),
            email,
            full_name,
            role,
            user.roll_number.strip() if user.roll_number else None,
            department,
            specialisation,
            academic_year,
            semester,
            division
        ))

        created_user_id = conn.execute("SELECT id FROM users WHERE LOWER(email)=LOWER(?)", (email,)).fetchone()["id"]
        add_audit_log(conn, current_user, "account_created", "user", created_user_id, {"email":email,"role":role})
        conn.commit()

        return {
            "message": "Account created successfully",
            "email": email,
            "role": role,
            "department": department,
            "specialisation": specialisation,
            "academic_year": academic_year,
            "semester": semester,
            "division": division
        }

    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=400,
            detail="Email address or username is already registered"
        )

    finally:
        conn.close()


# ============================================================
# ADMIN: ASSIGN EMAIL
# ============================================================

@app.patch("/admin/users/{user_id}/email")
def assign_email(
    user_id: int,
    request: AssignEmailRequest,
    current_user=Depends(require_roles("hod_admin"))
):
    email = request.email.strip().lower()

    if not email or "@" not in email:
        raise HTTPException(
            status_code=400,
            detail="A valid email address is required"
        )

    conn = get_db_connection()

    try:
        existing = conn.execute("""
            SELECT id
            FROM users
            WHERE LOWER(email) = LOWER(?)
              AND id != ?
        """, (email, user_id)).fetchone()

        if existing:
            raise HTTPException(
                status_code=400,
                detail="Email address is already assigned to another account"
            )

        result = conn.execute("""
            UPDATE users
            SET email = ?
            WHERE id = ?
        """, (email, user_id))

        if result.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="User not found"
            )

        conn.commit()

        return {
            "message": "Email assigned successfully",
            "email": email
        }

    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=400,
            detail="Email address is already registered"
        )

    finally:
        conn.close()


# ============================================================
# ADMIN: ACTIVATE / DEACTIVATE USER
# ============================================================

@app.patch("/admin/users/{user_id}/status")
def update_user_status(
    user_id: int,
    is_active: bool,
    current_user=Depends(require_roles("hod_admin"))
):
    if user_id == current_user["id"]:
        raise HTTPException(
            status_code=400,
            detail="You cannot deactivate your own account"
        )

    conn = get_db_connection()

    try:
        result = conn.execute("""
            UPDATE users
            SET is_active = ?
            WHERE id = ?
        """, (1 if is_active else 0, user_id))

        if result.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="User not found"
            )

        conn.commit()

        return {
            "message": "Account status updated",
            "user_id": user_id,
            "is_active": is_active
        }

    finally:
        conn.close()


# ============================================================
# ADMIN: UPDATE STUDENT ACADEMIC DETAILS
# ============================================================

@app.patch("/admin/users/{user_id}/academic-details")
def assign_academic_details(
    user_id: int,
    details: AssignAcademicDetailsRequest,
    current_user=Depends(require_roles("hod_admin"))
):
    academic_year = details.academic_year.strip()
    division = details.division.strip().upper()
    department = details.department.strip()

    semester = details.semester

    if not division:
        raise HTTPException(
            status_code=400,
            detail="Division is required"
        )

    validate_academic_year(academic_year)

    if semester is None:
        semester = get_semesters(academic_year)[0]

    validate_semester(academic_year, semester)

    specialisation = (
        details.specialisation.strip()
        if details.specialisation else None
    )

    validate_department(department, specialisation)

    conn = get_db_connection()

    try:
        user = conn.execute("""
            SELECT id, role
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        if not user:
            raise HTTPException(
                status_code=404,
                detail="User not found"
            )

        if user["role"] != "student":
            raise HTTPException(
                status_code=400,
                detail="Academic details can only be assigned to students"
            )

        conn.execute("""
            UPDATE users
            SET academic_year = ?,
                semester = ?,
                division = ?,
                department = ?,
                specialisation = ?
            WHERE id = ?
        """, (
            academic_year,
            semester,
            division,
            department,
            specialisation,
            user_id
        ))

        conn.commit()

        return {
            "message": "Student academic details assigned successfully",
            "user_id": user_id,
            "department": department,
            "specialisation": specialisation,
            "academic_year": academic_year,
            "semester": semester,
            "division": division
        }

    finally:
        conn.close()


# ============================================================
# ADMIN: VIEW FACULTY
# ============================================================

@app.get("/admin/faculty")
def get_all_faculty(
    current_user=Depends(require_roles("hod_admin"))
):
    conn = get_db_connection()

    try:
        faculty_members = conn.execute("""
            SELECT
                id,
                username,
                full_name,
                email,
                department,
                specialisation,
                academic_year,
                semester,
                is_active
            FROM users
            WHERE role = 'faculty'
            ORDER BY full_name, username
        """).fetchall()

        return {
            "faculty": [
                dict(faculty) | {
                    "is_active": bool(faculty["is_active"])
                }
                for faculty in faculty_members
            ]
        }

    finally:
        conn.close()


# ============================================================
# LAB OWNERSHIP
# ============================================================

def check_lab_access(lab, current_user):
    if current_user["role"] == "hod_admin":
        return

    if lab["user_id"] != current_user["id"]:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to access this lab"
        )


# ============================================================
# PYTHON LAB
# ============================================================

@app.post("/labs/python/start")
def start_python_lab(
    current_user=Depends(get_current_user)
):
    if not docker_available:
        raise HTTPException(
            status_code=500,
            detail="Docker is not available. Make sure Docker Desktop is running."
        )

    lab_id = str(uuid.uuid4())[:8]
    container_name = f"cloudlab-python-{lab_id}"

    try:
        container = client.containers.run(
            IMAGE_NAME,
            detach=True,
            name=container_name,
            ports={"8080/tcp": None},
            environment={"PASSWORD": "cloudlab123"}
        )

        container.reload()

        port_info = container.attrs[
            "NetworkSettings"
        ]["Ports"]["8080/tcp"]

        if not port_info:
            container.stop()
            container.remove()

            raise HTTPException(
                status_code=500,
                detail="Could not determine the lab port."
            )

        host_port = port_info[0]["HostPort"]

        active_labs[lab_id] = {
            "container_id": container.id,
            "container_name": container.name,
            "host_port": host_port,
            "user_id": current_user["id"]
        }

        return {
            "message": "Python lab started successfully",
            "lab_id": lab_id,
            "lab_url": f"http://localhost:{host_port}"
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Could not start Python lab: {str(e)}"
        )


@app.delete("/labs/python/{lab_id}")
def end_python_lab(
    lab_id: str,
    current_user=Depends(get_current_user)
):
    if lab_id not in active_labs:
        raise HTTPException(
            status_code=404,
            detail="Lab not found"
        )

    lab = active_labs[lab_id]
    check_lab_access(lab, current_user)

    if not docker_available:
        del active_labs[lab_id]

        raise HTTPException(
            status_code=500,
            detail="Docker is not available."
        )

    try:
        container = client.containers.get(lab["container_id"])
        container.stop()
        container.remove()

        del active_labs[lab_id]

        return {
            "message": "Python lab ended successfully",
            "lab_id": lab_id
        }

    except docker.errors.NotFound:
        active_labs.pop(lab_id, None)

        raise HTTPException(
            status_code=404,
            detail="Docker container not found"
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Could not end Python lab: {str(e)}"
        )


# ============================================================
# WEB DEVELOPMENT LAB
# ============================================================

@app.post("/labs/web/start")
def start_web_lab(
    current_user=Depends(get_current_user)
):
    if not docker_available:
        raise HTTPException(
            status_code=500,
            detail="Docker is not available. Make sure Docker Desktop is running."
        )

    lab_id = str(uuid.uuid4())[:8]
    container_name = f"cloudlab-web-{lab_id}"

    try:
        container = client.containers.run(
            WEB_IMAGE_NAME,
            detach=True,
            name=container_name,
            ports={
                "8080/tcp": None,
                "3000/tcp": None
            },
            environment={"PASSWORD": "cloudlab123"}
        )

        container.reload()

        ports = container.attrs["NetworkSettings"]["Ports"]

        editor_port = ports["8080/tcp"][0]["HostPort"]
        preview_port = ports["3000/tcp"][0]["HostPort"]

        active_web_labs[lab_id] = {
            "container_id": container.id,
            "container_name": container.name,
            "editor_port": editor_port,
            "preview_port": preview_port,
            "user_id": current_user["id"]
        }

        return {
            "message": "Web development lab started successfully",
            "lab_id": lab_id,
            "editor_url": f"http://localhost:{editor_port}",
            "preview_url": f"http://localhost:{preview_port}"
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Could not start Web Development lab: {str(e)}"
        )


@app.delete("/labs/web/{lab_id}")
def end_web_lab(
    lab_id: str,
    current_user=Depends(get_current_user)
):
    if lab_id not in active_web_labs:
        raise HTTPException(
            status_code=404,
            detail="Web lab not found"
        )

    lab = active_web_labs[lab_id]
    check_lab_access(lab, current_user)

    try:
        container = client.containers.get(lab["container_id"])
        container.stop()
        container.remove()

        del active_web_labs[lab_id]

        return {
            "message": "Web development lab ended successfully",
            "lab_id": lab_id
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Could not end Web Development lab: {str(e)}"
        )


# ============================================================
# DEVOPS LAB
# ============================================================

@app.post("/labs/devops/start")
def start_devops_lab(
    current_user=Depends(get_current_user)
):
    if not docker_available:
        raise HTTPException(
            status_code=500,
            detail="Docker is not available. Make sure Docker Desktop is running."
        )

    lab_id = str(uuid.uuid4())[:8]
    container_name = f"cloudlab-devops-{lab_id}"

    try:
        container = client.containers.run(
            DEVOPS_IMAGE_NAME,
            detach=True,
            name=container_name,
            ports={
                "8080/tcp": None,
                "8081/tcp": None
            },
            environment={"PASSWORD": "cloudlab123"},
            user="root"
        )

        container.reload()

        ports = container.attrs["NetworkSettings"]["Ports"]

        editor_port = ports["8080/tcp"][0]["HostPort"]
        jenkins_port = ports["8081/tcp"][0]["HostPort"]

        active_devops_labs[lab_id] = {
            "container_id": container.id,
            "container_name": container.name,
            "editor_port": editor_port,
            "jenkins_port": jenkins_port,
            "user_id": current_user["id"]
        }

        return {
            "message": "DevOps lab started successfully",
            "lab_id": lab_id,
            "editor_url": f"http://localhost:{editor_port}",
            "jenkins_url": f"http://localhost:{jenkins_port}"
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Could not start DevOps lab: {str(e)}"
        )


@app.delete("/labs/devops/{lab_id}")
def end_devops_lab(
    lab_id: str,
    current_user=Depends(get_current_user)
):
    if lab_id not in active_devops_labs:
        raise HTTPException(
            status_code=404,
            detail="DevOps lab not found"
        )

    lab = active_devops_labs[lab_id]
    check_lab_access(lab, current_user)

    try:
        container = client.containers.get(lab["container_id"])
        container.stop()
        container.remove()

        del active_devops_labs[lab_id]

        return {
            "message": "DevOps lab ended successfully",
            "lab_id": lab_id
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Could not end DevOps lab: {str(e)}"
        )


# ============================================================
# ACTIVE LABS
# ============================================================

@app.get("/labs/active")
def get_active_labs(
    current_user=Depends(get_current_user)
):
    if current_user["role"] == "hod_admin":
        python_labs = active_labs
        web_labs = active_web_labs
        devops_labs = active_devops_labs

    else:
        user_id = current_user["id"]

        python_labs = {
            lab_id: lab
            for lab_id, lab in active_labs.items()
            if lab["user_id"] == user_id
        }

        web_labs = {
            lab_id: lab
            for lab_id, lab in active_web_labs.items()
            if lab["user_id"] == user_id
        }

        devops_labs = {
            lab_id: lab
            for lab_id, lab in active_devops_labs.items()
            if lab["user_id"] == user_id
        }

    def safe_lab_details(labs):
        return {
            lab_id: {
                key: value
                for key, value in lab.items()
                if key != "container_id"
            }
            for lab_id, lab in labs.items()
        }

    return {
        "active_labs": safe_lab_details(python_labs),
        "active_web_labs": safe_lab_details(web_labs),
        "active_devops_labs": safe_lab_details(devops_labs)
    }


# ============================================================
# HOD: CREATE SUBJECT WITH MULTIPLE DIVISIONS
# ============================================================

@app.post("/admin/subjects")
def create_subject(
    subject: CreateSubjectRequest,
    current_user=Depends(require_roles("hod_admin"))
):
    subject_name = subject.subject_name.strip()
    subject_code = subject.subject_code.strip().upper()
    academic_year = subject.academic_year.strip()
    department = subject.department.strip()

    semester = subject.semester

    if not all([subject_name, subject_code, academic_year]):
        raise HTTPException(
            status_code=400,
            detail="Subject name, code and academic year are required"
        )

    validate_academic_year(academic_year)

    if semester is None:
        semester = get_semesters(academic_year)[0]

    validate_semester(academic_year, semester)

    specialisation = (
        subject.specialisation.strip()
        if subject.specialisation else None
    )

    validate_department(department, specialisation)

    requested_divisions = subject.divisions

    if not requested_divisions and subject.division:
        requested_divisions = [subject.division]

    divisions = normalise_divisions(requested_divisions)

    conn = get_db_connection()

    try:
        faculty = conn.execute("""
            SELECT
                id,
                full_name,
                email,
                department,
                specialisation,
                academic_year,
                semester
            FROM users
            WHERE id = ?
              AND role = 'faculty'
              AND is_active = 1
        """, (subject.faculty_id,)).fetchone()

        if not faculty:
            raise HTTPException(
                status_code=404,
                detail="Active faculty member not found"
            )

        # HOD/Admin controls faculty allocation. Any active faculty account
        # can be assigned to a subject, including across academic groups.

        internal_division = legacy_subject_division_key(
            department,
            specialisation,
            semester
        )

        cursor = conn.execute("""
            INSERT INTO subjects (
                subject_name,
                subject_code,
                academic_year,
                division,
                faculty_id,
                created_by,
                department,
                specialisation,
                semester
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            subject_name,
            subject_code,
            academic_year,
            internal_division,
            subject.faculty_id,
            current_user["id"],
            department,
            specialisation,
            semester
        ))

        subject_id = cursor.lastrowid

        conn.executemany("""
            INSERT INTO subject_divisions (
                subject_id,
                division
            )
            VALUES (?, ?)
        """, [
            (subject_id, division)
            for division in divisions
        ])

        add_audit_log(conn, current_user, "subject_created", "subject", subject_id, {"subject_code":subject_code,"divisions":divisions})
        conn.commit()

        return {
            "message": "Subject created and faculty assigned successfully",
            "subject": {
                "id": subject_id,
                "subject_name": subject_name,
                "subject_code": subject_code,
                "department": department,
                "specialisation": specialisation,
                "academic_year": academic_year,
                "semester": semester,
                "divisions": divisions,
                "division": ", ".join(divisions),
                "faculty_id": faculty["id"],
                "faculty_name": faculty["full_name"]
            }
        }

    except sqlite3.IntegrityError:
        conn.rollback()
        raise HTTPException(
            status_code=400,
            detail="This subject code is already assigned to this academic group"
        )

    finally:
        conn.close()


# ============================================================
# HOD: VIEW ALL SUBJECTS
# ============================================================

@app.get("/admin/subjects")
def get_all_subjects(
    current_user=Depends(require_roles("hod_admin"))
):
    conn = get_db_connection()

    try:
        subjects = conn.execute("""
            SELECT
                s.id,
                s.subject_name,
                s.subject_code,
                s.department,
                s.specialisation,
                s.academic_year,
                s.semester,
                s.faculty_id,
                u.full_name AS faculty_name,
                u.email AS faculty_email,
                s.created_at
            FROM subjects s
            LEFT JOIN users u
                ON s.faculty_id = u.id
            ORDER BY
                s.department,
                s.specialisation,
                s.academic_year,
                s.semester,
                s.subject_name
        """).fetchall()

        result = []

        for row in subjects:
            divisions = conn.execute("""
                SELECT division
                FROM subject_divisions
                WHERE subject_id = ?
                ORDER BY division
            """, (row["id"],)).fetchall()

            division_list = [
                item["division"]
                for item in divisions
            ]

            result.append({
                "id": row["id"],
                "subject_name": row["subject_name"],
                "subject_code": row["subject_code"],
                "department": row["department"],
                "specialisation": row["specialisation"],
                "academic_year": row["academic_year"],
                "semester": row["semester"],
                "divisions": division_list,
                "division": ", ".join(division_list),
                "faculty_id": row["faculty_id"],
                "faculty_name": row["faculty_name"],
                "faculty_email": row["faculty_email"],
                "created_at": row["created_at"]
            })

        return {"subjects": result}

    finally:
        conn.close()


# ============================================================
# HOD: CHANGE FACULTY
# ============================================================

@app.patch("/admin/subjects/{subject_id}/faculty")
def assign_faculty_to_subject(
    subject_id: int,
    request: AssignFacultyRequest,
    current_user=Depends(require_roles("hod_admin"))
):
    conn = get_db_connection()

    try:
        subject = conn.execute("""
            SELECT
                id,
                subject_name,
                department,
                specialisation,
                academic_year,
                semester
            FROM subjects
            WHERE id = ?
        """, (subject_id,)).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found"
            )

        faculty = conn.execute("""
            SELECT
                id,
                full_name,
                username,
                email,
                department,
                specialisation,
                academic_year,
                semester
            FROM users
            WHERE id = ?
              AND role = 'faculty'
              AND is_active = 1
        """, (request.faculty_id,)).fetchone()

        if not faculty:
            raise HTTPException(
                status_code=404,
                detail="Active faculty member not found"
            )

        # HOD/Admin controls faculty allocation; academic-group matching is
        # not enforced at this layer.

        conn.execute("""
            UPDATE subjects
            SET faculty_id = ?
            WHERE id = ?
        """, (request.faculty_id, subject_id))

        conn.commit()

        return {
            "message": "Faculty assigned successfully",
            "subject_id": subject["id"],
            "subject_name": subject["subject_name"],
            "faculty_id": faculty["id"],
            "faculty_name": faculty["full_name"] or faculty["username"],
            "faculty_email": faculty["email"]
        }

    finally:
        conn.close()


# ============================================================
# HOD: DELETE SUBJECT
# ============================================================

@app.delete("/admin/subjects/{subject_id}")
def delete_subject(
    subject_id: int,
    current_user=Depends(require_roles("hod_admin"))
):
    conn = get_db_connection()

    try:
        subject = conn.execute("""
            SELECT id
            FROM subjects
            WHERE id = ?
        """, (subject_id,)).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found"
            )

        experiment = conn.execute("""
            SELECT id
            FROM experiments
            WHERE subject_id = ?
            LIMIT 1
        """, (subject_id,)).fetchone()

        if experiment:
            raise HTTPException(
                status_code=400,
                detail="Cannot delete this subject because experiments already exist"
            )

        conn.execute("""
            DELETE FROM subject_divisions
            WHERE subject_id = ?
        """, (subject_id,))

        conn.execute("""
            DELETE FROM subjects
            WHERE id = ?
        """, (subject_id,))

        conn.commit()

        return {
            "message": "Subject deleted successfully"
        }

    finally:
        conn.close()


# ============================================================
# FACULTY: VIEW ASSIGNED SUBJECTS
# ============================================================

@app.get("/faculty/subjects")
def get_faculty_subjects(
    current_user=Depends(require_roles("faculty"))
):
    conn = get_db_connection()

    try:
        subjects = conn.execute("""
            SELECT
                id,
                subject_name,
                subject_code,
                department,
                specialisation,
                academic_year,
                semester,
                created_at
            FROM subjects
            WHERE faculty_id = ?
            ORDER BY subject_name
        """, (current_user["id"],)).fetchall()

        result = []

        for row in subjects:
            divisions = conn.execute("""
                SELECT division
                FROM subject_divisions
                WHERE subject_id = ?
                ORDER BY division
            """, (row["id"],)).fetchall()

            division_list = [
                item["division"]
                for item in divisions
            ]

            result.append({
                "id": row["id"],
                "subject_name": row["subject_name"],
                "subject_code": row["subject_code"],
                "department": row["department"],
                "specialisation": row["specialisation"],
                "academic_year": row["academic_year"],
                "semester": row["semester"],
                "divisions": division_list,
                "division": ", ".join(division_list),
                "created_at": row["created_at"]
            })

        return {"subjects": result}

    finally:
        conn.close()


# ============================================================
# FACULTY: CREATE EXPERIMENT
# ============================================================

@app.post("/faculty/subjects/{subject_id}/experiments")
def create_experiment(
    subject_id: int,
    experiment: CreateExperimentRequest,
    current_user=Depends(require_roles("faculty"))
):
    title = experiment.title.strip()
    theory = experiment.theory.strip()
    instructions = experiment.instructions.strip()
    deadline = experiment.deadline.strip()

    if not title or not theory or not instructions or not deadline:
        raise HTTPException(
            status_code=400,
            detail="Title, theory, instructions and deadline are required"
        )

    # Accept browser datetime-local values as well as timezone-aware ISO strings.
    # The frontend sends UTC ISO timestamps so comparisons are consistent.
    try:
        parsed_deadline = datetime.fromisoformat(deadline.replace("Z", "+00:00"))
        if parsed_deadline.tzinfo is None:
            parsed_deadline = parsed_deadline.replace(tzinfo=timezone.utc)
        parsed_deadline = parsed_deadline.astimezone(timezone.utc)
        deadline = parsed_deadline.isoformat()
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Please choose a valid submission deadline.")

    if datetime.now(timezone.utc) >= parsed_deadline:
        raise HTTPException(status_code=400, detail="The submission deadline must be in the future.")

    environment_template = (experiment.environment_template or "python").strip().lower()
    if environment_template not in EXPERIMENT_ENVIRONMENTS:
        raise HTTPException(status_code=400, detail="Unsupported experiment environment")

    if experiment.max_marks <= 0:
        raise HTTPException(status_code=400, detail="Maximum marks must be greater than zero")
    rubric = experiment.grading_rubric or []
    if rubric:
        names=[]; total=0
        for item in rubric:
            name=str(item.get("criterion", "")).strip()
            try: points=float(item.get("points", 0))
            except (TypeError,ValueError): points=0
            if not name or points <= 0 or name.lower() in [n.lower() for n in names]:
                raise HTTPException(status_code=400, detail="Each rubric criterion must have a unique name and positive marks.")
            names.append(name); total += points
        if abs(total - float(experiment.max_marks)) > 0.001:
            raise HTTPException(status_code=400, detail="Rubric points must add up to the experiment's maximum marks.")

    conn = get_db_connection()

    try:
        subject = conn.execute("""
            SELECT id, subject_name
            FROM subjects
            WHERE id = ?
              AND faculty_id = ?
        """, (subject_id, current_user["id"])).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found or not assigned to you"
            )

        cursor = conn.execute("""
            INSERT INTO experiments (
                subject_id,
                title,
                theory,
                instructions,
                deadline,
                max_marks,
                is_published,
                created_by,
                environment_template,
                rubric_json
            )
            VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
        """, (
            subject_id,
            title,
            theory,
            instructions,
            deadline,
            experiment.max_marks,
            current_user["id"],
            environment_template,
            json.dumps(experiment.grading_rubric or [])
        ))

        # Notify every active student in the subject's academic group.
        subject_group = conn.execute("SELECT department,specialisation,academic_year,semester FROM subjects WHERE id=?", (subject_id,)).fetchone()
        divisions = [r["division"] for r in conn.execute("SELECT division FROM subject_divisions WHERE subject_id=?", (subject_id,)).fetchall()]
        student_query = "SELECT id FROM users WHERE LOWER(role)='student' AND is_active=1 AND department=? AND COALESCE(specialisation,'')=COALESCE(?,'') AND academic_year=? AND semester=?"
        params=[subject_group["department"],subject_group["specialisation"],subject_group["academic_year"],subject_group["semester"]]
        if divisions:
            placeholders=','.join('?' for _ in divisions); student_query += f" AND UPPER(division) IN ({placeholders})"; params.extend([d.upper() for d in divisions])
        for student in conn.execute(student_query, params).fetchall():
            add_notification(conn, student["id"], "New experiment published", f"{title} is now available. Deadline: {deadline}", "experiment", "/student")
        add_audit_log(conn, current_user, "experiment_created", "experiment", cursor.lastrowid, {"subject_id":subject_id,"title":title})
        conn.commit()

        return {
            "message": "Experiment created successfully",
            "experiment": {
                "id": cursor.lastrowid,
                "subject_id": subject_id,
                "subject_name": subject["subject_name"],
                "title": title,
                "theory": theory,
                "instructions": instructions,
                "deadline": deadline,
                "max_marks": experiment.max_marks,
                "environment_template": environment_template,
                "grading_rubric": experiment.grading_rubric or []
            }
        }

    finally:
        conn.close()


# ============================================================
# FACULTY: VIEW EXPERIMENTS
# ============================================================

@app.get("/faculty/subjects/{subject_id}/experiments")
def get_faculty_experiments(
    subject_id: int,
    current_user=Depends(require_roles("faculty"))
):
    conn = get_db_connection()

    try:
        subject = conn.execute("""
            SELECT id
            FROM subjects
            WHERE id = ?
              AND faculty_id = ?
        """, (subject_id, current_user["id"])).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found or not assigned to you"
            )

        experiments = conn.execute("""
            SELECT
                id,
                title,
                theory,
                instructions,
                deadline,
                max_marks,
                is_published,
                created_at,
                environment_template
            FROM experiments
            WHERE subject_id = ?
            ORDER BY id DESC
        """, (subject_id,)).fetchall()

        return {
            "experiments": [
                {
                    "id": row["id"],
                    "title": row["title"],
                    "theory": row["theory"],
                    "instructions": row["instructions"],
                    "deadline": row["deadline"],
                    "max_marks": row["max_marks"],
                    "is_published": bool(row["is_published"]),
                    "created_at": row["created_at"],
                    "environment_template": row["environment_template"],
                    "attachments": [dict(a) for a in conn.execute("SELECT id, original_name, content_type, size_bytes, created_at FROM experiment_attachments WHERE experiment_id=? ORDER BY id", (row["id"],)).fetchall()]
                }
                for row in experiments
            ]
        }

    finally:
        conn.close()


# ============================================================
# EXPERIMENT RESOURCES, FACULTY ANNOUNCEMENTS, ADMIN TIMETABLE
# ============================================================

UPLOAD_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "experiments")
os.makedirs(UPLOAD_ROOT, exist_ok=True)
MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
ALLOWED_ATTACHMENT_EXTENSIONS = {".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".csv", ".txt", ".zip", ".py", ".ipynb", ".java", ".c", ".cpp", ".html", ".css", ".js", ".sql", ".png", ".jpg", ".jpeg"}


def _faculty_owns_experiment(conn, experiment_id, faculty_id):
    row = conn.execute("SELECT e.id FROM experiments e JOIN subjects s ON s.id=e.subject_id WHERE e.id=? AND s.faculty_id=?", (experiment_id, faculty_id)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Experiment not found or not assigned to you")


@app.post("/faculty/experiments/{experiment_id}/attachments")
def upload_experiment_attachment(experiment_id: int, file: UploadFile = File(...), current_user=Depends(require_roles("faculty"))):
    original = os.path.basename(file.filename or "resource")
    extension = os.path.splitext(original)[1].lower()
    if extension not in ALLOWED_ATTACHMENT_EXTENSIONS:
        raise HTTPException(status_code=400, detail="This file type is not supported.")
    content = file.file.read(MAX_ATTACHMENT_BYTES + 1)
    if not content or len(content) > MAX_ATTACHMENT_BYTES:
        raise HTTPException(status_code=400, detail="Choose a non-empty file up to 20 MB.")
    conn=get_db_connection()
    try:
        _faculty_owns_experiment(conn, experiment_id, current_user["id"])
        stored = f"{uuid.uuid4().hex}{extension}"
        path=os.path.join(UPLOAD_ROOT, stored)
        with open(path, "wb") as handle: handle.write(content)
        cursor=conn.execute("INSERT INTO experiment_attachments(experiment_id,original_name,stored_name,content_type,size_bytes,uploaded_by) VALUES(?,?,?,?,?,?)", (experiment_id, original, stored, file.content_type, len(content), current_user["id"]))
        add_audit_log(conn,current_user,"experiment_resource_uploaded","experiment_attachment",cursor.lastrowid,{"experiment_id":experiment_id,"filename":original,"size_bytes":len(content)})
        conn.commit()
        return {"id":cursor.lastrowid,"original_name":original,"size_bytes":len(content),"message":"Resource attached successfully."}
    finally: conn.close()


@app.get("/experiments/attachments/{attachment_id}")
def download_experiment_attachment(attachment_id: int, current_user=Depends(get_current_user)):
    conn=get_db_connection()
    try:
        row=conn.execute("SELECT a.*,e.subject_id,s.faculty_id,s.department,s.specialisation,s.academic_year,s.semester FROM experiment_attachments a JOIN experiments e ON e.id=a.experiment_id JOIN subjects s ON s.id=e.subject_id WHERE a.id=?",(attachment_id,)).fetchone()
        if not row: raise HTTPException(status_code=404,detail="Attachment not found")
        allowed = current_user["role"] == "hod_admin" or (current_user["role"] == "faculty" and row["faculty_id"] == current_user["id"])
        if current_user["role"] == "student":
            student=conn.execute("SELECT department,specialisation,academic_year,semester,division FROM users WHERE id=?",(current_user["id"],)).fetchone()
            allowed=bool(student and student["department"]==row["department"] and student["academic_year"]==row["academic_year"] and student["semester"]==row["semester"] and (student["specialisation"]==row["specialisation"]) and conn.execute("SELECT 1 FROM subject_divisions WHERE subject_id=? AND division=?",(row["subject_id"],(student["division"] or "").upper())).fetchone())
        if not allowed: raise HTTPException(status_code=403,detail="You are not allowed to access this resource")
        path=os.path.join(UPLOAD_ROOT,row["stored_name"])
        if not os.path.isfile(path): raise HTTPException(status_code=404,detail="Stored resource is missing")
        return FileResponse(path,filename=row["original_name"],media_type=row["content_type"] or "application/octet-stream")
    finally: conn.close()


class AnnouncementRequest(BaseModel):
    title: str
    message: str

@app.post("/faculty/subjects/{subject_id}/announcements")
def create_faculty_announcement(subject_id: int, request: AnnouncementRequest, current_user=Depends(require_roles("faculty"))):
    title=request.title.strip(); message=request.message.strip()
    if not title or not message: raise HTTPException(status_code=400,detail="Title and message are required")
    conn=get_db_connection()
    try:
        subject=conn.execute("SELECT id,subject_name FROM subjects WHERE id=? AND faculty_id=?",(subject_id,current_user["id"])).fetchone()
        if not subject: raise HTTPException(status_code=404,detail="Subject not found or not assigned to you")
        cur=conn.execute("INSERT INTO announcements(subject_id,faculty_id,title,message) VALUES(?,?,?,?)",(subject_id,current_user["id"],title[:160],message[:4000]))
        students=conn.execute("SELECT DISTINCT u.id FROM users u JOIN subject_divisions sd ON sd.division=UPPER(u.division) WHERE LOWER(u.role)='student' AND u.is_active=1 AND u.department=(SELECT department FROM subjects WHERE id=?) AND COALESCE(u.specialisation,'')=COALESCE((SELECT specialisation FROM subjects WHERE id=?),'') AND u.academic_year=(SELECT academic_year FROM subjects WHERE id=?) AND u.semester=(SELECT semester FROM subjects WHERE id=?) AND sd.subject_id=?",(subject_id,subject_id,subject_id,subject_id,subject_id)).fetchall()
        for student in students: add_notification(conn,student["id"],f"Announcement: {title}",f"{subject['subject_name']} — {message}","announcement", "/student")
        add_audit_log(conn,current_user,"faculty_announcement_created","announcement",cur.lastrowid,{"subject":subject["subject_name"],"recipients":len(students)})
        conn.commit()
        return {"id":cur.lastrowid,"recipients":len(students),"message":"Announcement published to students in this subject."}
    finally: conn.close()

@app.get("/faculty/subjects/{subject_id}/announcements")
def list_faculty_announcements(subject_id:int,current_user=Depends(require_roles("faculty"))):
    conn=get_db_connection()
    try:
        if not conn.execute("SELECT 1 FROM subjects WHERE id=? AND faculty_id=?",(subject_id,current_user["id"])).fetchone(): raise HTTPException(status_code=404,detail="Subject not found")
        rows=conn.execute("SELECT id,title,message,created_at FROM announcements WHERE subject_id=? ORDER BY id DESC LIMIT 30",(subject_id,)).fetchall()
        return {"announcements":[dict(r) for r in rows]}
    finally: conn.close()

class TimetableRequest(BaseModel):
    subject_id: int
    day_of_week: str
    start_time: str
    end_time: str
    room: str = ""
    notes: str = ""

@app.get("/admin/timetable")
def get_lab_timetable(current_user=Depends(require_roles("hod_admin"))):
    conn=get_db_connection()
    try:
        rows=conn.execute("SELECT t.*,s.subject_name,s.subject_code,u.full_name faculty_name,COALESCE((SELECT GROUP_CONCAT(division, ', ') FROM subject_divisions WHERE subject_id=s.id),s.division) AS divisions FROM lab_timetable t JOIN subjects s ON s.id=t.subject_id JOIN users u ON u.id=t.faculty_id ORDER BY CASE t.day_of_week WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3 WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END,t.start_time").fetchall()
        return {"slots":[dict(r) for r in rows]}
    finally: conn.close()

@app.post("/admin/timetable")
def create_timetable_slot(request:TimetableRequest,current_user=Depends(require_roles("hod_admin"))):
    day=request.day_of_week.strip().title()
    if day not in {"Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"}: raise HTTPException(status_code=400,detail="Choose a valid day")
    if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d",request.start_time) or not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d",request.end_time) or request.start_time>=request.end_time: raise HTTPException(status_code=400,detail="Enter a valid time range")
    conn=get_db_connection()
    try:
        subject=conn.execute("SELECT * FROM subjects WHERE id=?",(request.subject_id,)).fetchone()
        if not subject: raise HTTPException(status_code=404,detail="Subject not found")
        conflict=conn.execute("SELECT 1 FROM lab_timetable WHERE day_of_week=? AND room=? AND room!='' AND start_time < ? AND end_time > ?",(day,request.room.strip(),request.end_time,request.start_time)).fetchone() if request.room.strip() else None
        if conflict: raise HTTPException(status_code=409,detail="This room already has a timetable slot during that time")
        faculty_conflict=conn.execute("SELECT 1 FROM lab_timetable WHERE day_of_week=? AND faculty_id=? AND start_time < ? AND end_time > ?",(day,subject["faculty_id"],request.end_time,request.start_time)).fetchone()
        if faculty_conflict: raise HTTPException(status_code=409,detail="This faculty member already has a session during that time")
        cur=conn.execute("INSERT INTO lab_timetable(subject_id,faculty_id,day_of_week,start_time,end_time,room,academic_year,semester,division,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)",(subject["id"],subject["faculty_id"],day,request.start_time,request.end_time,request.room.strip(),subject["academic_year"],subject["semester"],", ".join([r["division"] for r in conn.execute("SELECT division FROM subject_divisions WHERE subject_id=? ORDER BY division",(subject["id"],)).fetchall()]) or subject["division"],request.notes.strip(),current_user["id"]))
        add_audit_log(conn,current_user,"lab_timetable_slot_created","timetable",cur.lastrowid,{"subject":subject["subject_name"],"day":day,"time":f"{request.start_time}-{request.end_time}","room":request.room})
        conn.commit(); return {"id":cur.lastrowid,"message":"Lab timetable slot created."}
    finally: conn.close()

@app.delete("/admin/timetable/{slot_id}")
def delete_timetable_slot(slot_id:int,current_user=Depends(require_roles("hod_admin"))):
    conn=get_db_connection()
    try:
        row=conn.execute("SELECT id FROM lab_timetable WHERE id=?",(slot_id,)).fetchone()
        if not row: raise HTTPException(status_code=404,detail="Timetable slot not found")
        conn.execute("DELETE FROM lab_timetable WHERE id=?",(slot_id,)); add_audit_log(conn,current_user,"lab_timetable_slot_deleted","timetable",slot_id,{}); conn.commit()
        return {"message":"Timetable slot deleted."}
    finally: conn.close()

class BulkGradeItem(BaseModel):
    submission_id: int
    marks_obtained: float
    feedback: str = ""

class BulkGradeRequest(BaseModel):
    grades: list[BulkGradeItem]

@app.post("/faculty/subjects/{subject_id}/bulk-grade")
def bulk_grade_subject(subject_id:int,request:BulkGradeRequest,current_user=Depends(require_roles("faculty"))):
    if not request.grades or len(request.grades)>200: raise HTTPException(status_code=400,detail="Select between 1 and 200 submissions")
    conn=get_db_connection()
    try:
        if not conn.execute("SELECT 1 FROM subjects WHERE id=? AND faculty_id=?",(subject_id,current_user["id"])).fetchone(): raise HTTPException(status_code=404,detail="Subject not found")
        ids=[x.submission_id for x in request.grades]
        if len(set(ids))!=len(ids): raise HTTPException(status_code=400,detail="Duplicate submission selected")
        for item in request.grades:
            row=conn.execute("SELECT sub.student_id,e.title,e.max_marks FROM submissions sub JOIN experiments e ON e.id=sub.experiment_id WHERE sub.id=? AND e.subject_id=?",(item.submission_id,subject_id)).fetchone()
            if not row: raise HTTPException(status_code=404,detail=f"Submission {item.submission_id} not found in this subject")
            if item.marks_obtained<0 or item.marks_obtained>row["max_marks"]: raise HTTPException(status_code=400,detail=f"Marks for submission {item.submission_id} must be between 0 and {row['max_marks']}")
        for item in request.grades:
            row=conn.execute("SELECT sub.student_id,e.title,e.max_marks FROM submissions sub JOIN experiments e ON e.id=sub.experiment_id WHERE sub.id=?",(item.submission_id,)).fetchone()
            conn.execute("UPDATE submissions SET marks_obtained=?,feedback=?,graded_by=?,graded_at=CURRENT_TIMESTAMP,status='graded' WHERE id=?",(item.marks_obtained,item.feedback,current_user["id"],item.submission_id))
            add_notification(conn,row["student_id"],"Your experiment has been graded",f"{row['title']}: {item.marks_obtained:g}/{row['max_marks']} marks. View your feedback in CloudLabX.","grade","/student")
        add_audit_log(conn,current_user,"bulk_grading_completed","subject",subject_id,{"submission_count":len(request.grades)})
        conn.commit(); return {"graded_count":len(request.grades),"message":f"Successfully graded {len(request.grades)} submissions."}
    finally: conn.close()


# ============================================================
# STUDENT: VIEW SUBJECTS FOR THEIR ACADEMIC GROUP
# ============================================================

@app.get("/student/overview")
def get_student_overview(current_user=Depends(require_roles("student"))):
    conn=get_db_connection()
    try:
        rows=conn.execute("""
            SELECT DISTINCT e.id AS experiment_id,e.title,e.deadline,e.max_marks,e.environment_template,
                   s.id AS subject_id,s.subject_name,sub.status,sub.marks_obtained,sub.feedback,
                   sub.submitted_at,sub.graded_at
            FROM users u JOIN subjects s ON s.department=u.department
              AND COALESCE(s.specialisation,'')=COALESCE(u.specialisation,'')
              AND s.academic_year=u.academic_year AND s.semester=u.semester
            LEFT JOIN subject_divisions sd ON sd.subject_id=s.id
            JOIN experiments e ON e.subject_id=s.id AND e.is_published=1
            LEFT JOIN submissions sub ON sub.experiment_id=e.id AND sub.student_id=u.id
            WHERE u.id=? AND (UPPER(s.division)=UPPER(u.division) OR UPPER(sd.division)=UPPER(u.division))
            ORDER BY CASE WHEN e.deadline IS NULL THEN 1 ELSE 0 END,e.deadline ASC,e.id DESC
        """, (current_user["id"],)).fetchall()
        items=[dict(r) for r in rows]
        return {"experiments":items,"total":len(items),
                "graded":sum(1 for r in items if r.get("status")=="graded"),
                "submitted":sum(1 for r in items if r.get("status")=="submitted"),
                "pending":sum(1 for r in items if r.get("status") not in ("submitted","graded"))}
    finally: conn.close()


@app.get("/student/subjects")
def get_student_subjects(
    current_user=Depends(require_roles("student"))
):
    conn = get_db_connection()

    try:
        student = conn.execute("""
            SELECT
                department,
                specialisation,
                academic_year,
                semester,
                division
            FROM users
            WHERE id = ?
        """, (current_user["id"],)).fetchone()

        if not student:
            raise HTTPException(
                status_code=404,
                detail="Student account not found"
            )

        required_fields = [
            student["department"],
            student["academic_year"],
            student["semester"],
            student["division"]
        ]

        if not all(required_fields):
            raise HTTPException(
                status_code=400,
                detail="Your department, academic year, semester and division have not been assigned by the HOD"
            )

        subjects = conn.execute("""
            SELECT
                s.id,
                s.subject_name,
                s.subject_code,
                s.department,
                s.specialisation,
                s.academic_year,
                s.semester,
                s.faculty_id,
                u.full_name AS faculty_name
            FROM subjects s
            JOIN subject_divisions sd
                ON sd.subject_id = s.id
            LEFT JOIN users u
                ON s.faculty_id = u.id
            WHERE s.department = ?
              AND (
                    s.specialisation = ?
                    OR (
                        s.specialisation IS NULL
                        AND ? IS NULL
                    )
              )
              AND s.academic_year = ?
              AND s.semester = ?
              AND sd.division = ?
            ORDER BY s.subject_name
        """, (
            student["department"],
            student["specialisation"],
            student["specialisation"],
            student["academic_year"],
            student["semester"],
            student["division"].strip().upper()
        )).fetchall()

        return {
            "department": student["department"],
            "specialisation": student["specialisation"],
            "academic_year": student["academic_year"],
            "semester": student["semester"],
            "division": student["division"],
            "subjects": [dict(subject) for subject in subjects]
        }

    finally:
        conn.close()


# ============================================================
# STUDENT: VIEW EXPERIMENTS
# ============================================================

@app.get("/student/subjects/{subject_id}/experiments")
def get_student_experiments(
    subject_id: int,
    current_user=Depends(require_roles("student"))
):
    conn = get_db_connection()

    try:
        student = conn.execute("""
            SELECT
                department,
                specialisation,
                academic_year,
                semester,
                division
            FROM users
            WHERE id = ?
        """, (current_user["id"],)).fetchone()

        if (
            not student
            or not student["department"]
            or not student["academic_year"]
            or student["semester"] is None
            or not student["division"]
        ):
            raise HTTPException(
                status_code=400,
                detail="Your academic details have not been assigned"
            )

        subject = conn.execute("""
            SELECT
                s.id,
                s.subject_name,
                s.subject_code
            FROM subjects s
            JOIN subject_divisions sd
                ON sd.subject_id = s.id
            WHERE s.id = ?
              AND s.department = ?
              AND (
                    s.specialisation = ?
                    OR (
                        s.specialisation IS NULL
                        AND ? IS NULL
                    )
              )
              AND s.academic_year = ?
              AND s.semester = ?
              AND sd.division = ?
        """, (
            subject_id,
            student["department"],
            student["specialisation"],
            student["specialisation"],
            student["academic_year"],
            student["semester"],
            student["division"].strip().upper()
        )).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found or not assigned to your academic group"
            )

        experiments = conn.execute("""
            SELECT e.*,
                   sub.id AS submission_id,
                   sub.status AS submission_status,
                   sub.submission_text,
                   sub.submission_url,
                   sub.submitted_at,
                   sub.marks_obtained,
                   sub.feedback
            FROM experiments e
            LEFT JOIN submissions sub
              ON sub.experiment_id = e.id AND sub.student_id = ?
            WHERE e.subject_id = ? AND e.is_published = 1
            ORDER BY e.id DESC
        """, (current_user["id"], subject_id)).fetchall()

        return {
            "subject": dict(subject),
            "experiments": [{**dict(experiment), "attachments": [dict(a) for a in conn.execute("SELECT id, original_name, content_type, size_bytes, created_at FROM experiment_attachments WHERE experiment_id=? ORDER BY id", (experiment["id"],)).fetchall()]} for experiment in experiments]
        }

    finally:
        conn.close()

# ============================================================
# STUDENT EXPERIMENT WORKSPACES AND SUBMISSIONS
# ============================================================

active_experiment_workspaces = {}


def capture_workspace_snapshot(container, project_path="/home/coder/project"):
    """Capture supported text/source files from the environment project directory."""
    allowed_extensions = {".py", ".txt", ".md", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".json", ".xml", ".yaml", ".yml", ".sh", ".sql", ".java", ".c", ".cpp", ".h", ".hpp", ".ipynb", ".toml", ".ini", ".cfg", ".csv"}
    excluded_parts = {".git", "node_modules", ".venv", "venv", "__pycache__", ".cache"}
    files = []
    total_bytes = 0
    try:
        archive_stream, _ = container.get_archive(project_path)
        archive_bytes = b"".join(archive_stream)
        with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode="r:*") as archive:
            for member in archive.getmembers():
                if not member.isfile() or any(part in excluded_parts for part in member.name.split("/")):
                    continue
                filename = os.path.basename(member.name)
                extension = os.path.splitext(filename)[1].lower()
                if extension not in allowed_extensions and extension:
                    continue
                if member.size > 1024 * 1024 or total_bytes + member.size > 5 * 1024 * 1024:
                    continue
                extracted = archive.extractfile(member)
                if extracted is None:
                    continue
                raw = extracted.read(1024 * 1024 + 1)
                try:
                    content = raw.decode("utf-8")
                except UnicodeDecodeError:
                    continue
                relative_path = member.name.split("/", 1)[-1]
                if not relative_path or relative_path.startswith("../"):
                    continue
                files.append({"path": relative_path, "content": content, "size": len(raw)})
                total_bytes += len(raw)
    except Exception as exc:
        return {"captured": False, "error": str(exc), "files": []}
    return {"captured": True, "files": files, "file_count": len(files), "total_bytes": total_bytes}


def parse_deadline(value):
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Experiment deadline is not a valid ISO date/time")


def ensure_student_experiment_access(conn, experiment_id, student_id):
    row = conn.execute("""
        SELECT e.*, s.id AS subject_id, s.subject_name,
               u.department AS student_department,
               u.specialisation AS student_specialisation,
               u.academic_year AS student_academic_year,
               u.semester AS student_semester,
               u.division AS student_division
        FROM experiments e
        JOIN subjects s ON s.id = e.subject_id
        JOIN subject_divisions sd ON sd.subject_id = s.id
        JOIN users u ON u.id = ?
        WHERE e.id = ? AND e.is_published = 1
          AND s.department = u.department
          AND (s.specialisation = u.specialisation OR (s.specialisation IS NULL AND u.specialisation IS NULL))
          AND s.academic_year = u.academic_year
          AND s.semester = u.semester
          AND sd.division = UPPER(TRIM(u.division))
    """, (student_id, experiment_id)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Experiment not found or not assigned to your academic group")
    return row


@app.post("/student/experiments/{experiment_id}/workspace")
def start_experiment_workspace(experiment_id: int, request: Request, current_user=Depends(require_roles("student"))):
    conn = get_db_connection()
    try:
        experiment = ensure_student_experiment_access(conn, experiment_id, current_user["id"])
        deadline = parse_deadline(experiment["deadline"])
        if deadline and datetime.now(timezone.utc) > deadline:
            raise HTTPException(status_code=403, detail="The submission deadline has passed. This experiment can no longer be started.")
        submission = conn.execute("SELECT * FROM submissions WHERE experiment_id=? AND student_id=?", (experiment_id, current_user["id"])).fetchone()
        if submission and submission["status"] in ("submitted", "graded"):
            raise HTTPException(status_code=409, detail="This experiment has already been submitted")
        existing = active_experiment_workspaces.get((experiment_id, current_user["id"]))
        if existing:
            return {"workspace_id": existing["workspace_id"], "workspace_url": existing["workspace_url"], "environment_template": existing["environment_template"], "environment_label": existing["environment_label"]}
        template = (experiment["environment_template"] or "python").strip().lower()
        config = EXPERIMENT_ENVIRONMENTS.get(template)
        if not config:
            raise HTTPException(status_code=400, detail="Unsupported experiment environment")

        # External compiler/editor environments need no local Docker container.
        if config["kind"] == "external":
            return {
                "workspace_id": "online-tool",
                "workspace_url": config["external_url"],
                "preview_url": None,
                "environment_template": template,
                "environment_label": config["label"],
                "workspace_mode": "external",
            }

        if not docker_available:
            raise HTTPException(status_code=503, detail="Docker is unavailable. Start Docker Desktop and try again.")

        workspace_id = str(uuid.uuid4())[:8]
        published_ports = {f"{config['editor_port']}/tcp": None}
        if config.get("preview_port"):
            published_ports[f"{config['preview_port']}/tcp"] = None
        workspace_token = uuid.uuid4().hex
        run_options = {
            "detach": True,
            "name": f"cloudlab-exp-{current_user['id']}-{workspace_id}",
            "ports": published_ports,
            "environment": ({"JUPYTER_TOKEN": workspace_token} if config["kind"] == "jupyter" else {"PASSWORD": "cloudlab123"}),
            "labels": {"cloudlabx.student_id": str(current_user["id"]), "cloudlabx.experiment_id": str(experiment_id), "cloudlabx.environment": template},
            "mem_limit": "2g",
            "nano_cpus": 1500000000,
            "pids_limit": 256,
            "network_disabled": False,
        }
        # Student DevOps workspaces deliberately do NOT receive the host Docker
        # socket. A student container must never control the host Docker daemon.
        container = client.containers.run(config["image"], **run_options)
        container.reload()
        port_map = container.attrs.get("NetworkSettings", {}).get("Ports", {})
        editor_bindings = port_map.get(f"{config['editor_port']}/tcp")
        if not editor_bindings:
            container.stop(); container.remove()
            raise HTTPException(status_code=500, detail="Could not determine workspace port")
        host_port = int(editor_bindings[0]["HostPort"])
        origin = request.headers.get("origin", "")
        browser_host = urlsplit(origin).hostname if origin else None
        if not browser_host:
            browser_host = request.url.hostname or "localhost"
        workspace_url = f"http://{browser_host}:{host_port}"
        if config["kind"] == "jupyter":
            workspace_url += f"/?token={workspace_token}"
        preview_url = None
        if config.get("preview_port"):
            preview_bindings = port_map.get(f"{config['preview_port']}/tcp")
            if preview_bindings:
                preview_url = f"http://{browser_host}:{int(preview_bindings[0]['HostPort'])}"
        active_experiment_workspaces[(experiment_id, current_user["id"])] = {
            "workspace_id": workspace_id, "container_id": container.id,
            "workspace_url": workspace_url, "environment_template": template,
            "environment_label": config["label"], "project_path": config["project_path"],
            "editor_port": config["editor_port"], "preview_url": preview_url,
        }
        return {"workspace_id": workspace_id, "workspace_url": workspace_url,
                "preview_url": preview_url, "environment_template": template,
                "environment_label": config["label"], "workspace_mode": "docker"}
    except docker.errors.ImageNotFound as exc:
        raise HTTPException(status_code=503, detail=f"The {template} environment image is not available. Check the existing CloudLabX image setup.") from exc
    finally:
        conn.close()

@app.post("/student/experiments/{experiment_id}/save")
def save_experiment_work(experiment_id: int, request: SaveExperimentWorkRequest, current_user=Depends(require_roles("student"))):
    conn = get_db_connection()
    try:
        experiment = ensure_student_experiment_access(conn, experiment_id, current_user["id"])
        deadline = parse_deadline(experiment["deadline"])
        if deadline and datetime.now(timezone.utc) > deadline:
            raise HTTPException(status_code=403, detail="The deadline has passed. Work can no longer be saved.")
        existing = conn.execute("SELECT status FROM submissions WHERE experiment_id=? AND student_id=?", (experiment_id, current_user["id"])).fetchone()
        if existing and existing["status"] in ("submitted", "graded"):
            raise HTTPException(status_code=409, detail="This experiment has already been submitted")
        conn.execute("""
            INSERT INTO submissions (experiment_id, student_id, submission_text, submission_url, status)
            VALUES (?, ?, ?, ?, 'draft')
            ON CONFLICT(experiment_id, student_id) DO UPDATE SET
              submission_text=excluded.submission_text,
              submission_url=excluded.submission_url,
              status='draft'
        """, (experiment_id, current_user["id"], request.submission_text, request.submission_url))
        conn.commit()
        return {"message": "Work saved", "status": "draft"}
    finally:
        conn.close()


@app.post("/student/experiments/{experiment_id}/submit")
def submit_experiment_work(experiment_id: int, request: SaveExperimentWorkRequest, current_user=Depends(require_roles("student"))):
    conn = get_db_connection()
    try:
        experiment = ensure_student_experiment_access(conn, experiment_id, current_user["id"])
        deadline = parse_deadline(experiment["deadline"])
        if deadline and datetime.now(timezone.utc) > deadline:
            raise HTTPException(status_code=403, detail="Submission rejected: the experiment deadline has passed.")
        existing = conn.execute("SELECT status FROM submissions WHERE experiment_id=? AND student_id=?", (experiment_id, current_user["id"])).fetchone()
        if existing and existing["status"] in ("submitted", "graded"):
            raise HTTPException(status_code=409, detail="This experiment has already been submitted")

        workspace = active_experiment_workspaces.get((experiment_id, current_user["id"]))
        snapshot = {"captured": False, "files": [], "file_count": 0, "total_bytes": 0}
        if workspace and docker_available:
            try:
                container = client.containers.get(workspace["container_id"])
                snapshot = capture_workspace_snapshot(container, workspace.get("project_path", "/home/coder/project"))
            except Exception as exc:
                snapshot = {"captured": False, "error": str(exc), "files": [], "file_count": 0, "total_bytes": 0}

        snapshot_json = json.dumps(snapshot)
        conn.execute("""
            INSERT INTO submissions (
                experiment_id, student_id, submission_text, submission_url,
                submitted_at, status, workspace_snapshot, workspace_container_id,
                workspace_url, workspace_id
            ) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, 'submitted', ?, ?, ?, ?)
            ON CONFLICT(experiment_id, student_id) DO UPDATE SET
                submission_text=excluded.submission_text,
                submission_url=excluded.submission_url,
                submitted_at=CURRENT_TIMESTAMP,
                status='submitted',
                workspace_snapshot=excluded.workspace_snapshot,
                workspace_container_id=excluded.workspace_container_id,
                workspace_url=excluded.workspace_url,
                workspace_id=excluded.workspace_id
        """, (
            experiment_id, current_user["id"], request.submission_text,
            request.submission_url, snapshot_json,
            workspace.get("container_id") if workspace else None,
            workspace.get("workspace_url") if workspace else None,
            workspace.get("workspace_id") if workspace else None
        ))
        faculty_row = conn.execute("SELECT s.faculty_id,s.subject_name FROM subjects s JOIN experiments e ON e.subject_id=s.id WHERE e.id=?", (experiment_id,)).fetchone()
        if faculty_row:
            add_notification(conn, faculty_row["faculty_id"], "Student submission received", f"{current_user.get('full_name') or current_user.get('username')} submitted work for {experiment['title'] if 'title' in experiment.keys() else 'an experiment'} in {faculty_row['subject_name']}.", "submission", "/faculty")
        add_audit_log(conn, current_user, "experiment_submitted", "submission", experiment_id, {"experiment_id":experiment_id})
        conn.commit()
        # Keep the submitted workspace running until faculty finishes grading.
        # This avoids restarting code-server during review (which can trigger a
        # browser reload prompt). The immutable submission snapshot above remains
        # the authoritative version for grading; the live workspace is for inspection.
        active_experiment_workspaces.pop((experiment_id, current_user["id"]), None)
        message = "Experiment submitted. Your code snapshot has been saved for faculty review." if snapshot.get("captured") else "Experiment submitted. No workspace code snapshot was available; please check that you launched the workspace and created files in /home/coder/project."
        return {"message": message, "status": "submitted", "snapshot_file_count": snapshot.get("file_count", 0)}
    finally:
        conn.close()


@app.get("/faculty/subjects/{subject_id}/submissions")
def get_subject_submissions(subject_id: int, current_user=Depends(require_roles("faculty"))):
    conn = get_db_connection()
    try:
        subject = conn.execute("SELECT id, subject_name FROM subjects WHERE id=? AND faculty_id=?", (subject_id, current_user["id"])).fetchone()
        if not subject:
            raise HTTPException(status_code=404, detail="Subject not found or not assigned to you")
        rows = conn.execute("""
            SELECT sub.*, e.title AS experiment_title, e.max_marks, e.rubric_json,
                   u.full_name AS student_name, u.username, u.roll_number, e.id AS experiment_id
            FROM submissions sub
            JOIN experiments e ON e.id=sub.experiment_id
            JOIN users u ON u.id=sub.student_id
            WHERE e.subject_id=? ORDER BY e.id DESC, u.full_name
        """, (subject_id,)).fetchall()
        return {"subject": dict(subject), "submissions": [dict(row) for row in rows]}
    finally:
        conn.close()


@app.get("/faculty/submissions/{submission_id}/files")
def get_submission_files(submission_id: int, current_user=Depends(require_roles("faculty"))):
    conn = get_db_connection()
    try:
        row = conn.execute("""
            SELECT sub.id, sub.workspace_snapshot, e.subject_id
            FROM submissions sub JOIN experiments e ON e.id=sub.experiment_id
            JOIN subjects s ON s.id=e.subject_id
            WHERE sub.id=? AND s.faculty_id=?
        """, (submission_id, current_user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Submission not found or not assigned to you")
        try:
            snapshot = json.loads(row["workspace_snapshot"] or "{}")
        except json.JSONDecodeError:
            snapshot = {"captured": False, "files": [], "file_count": 0}
        return snapshot
    finally:
        conn.close()


@app.get("/faculty/submissions/{submission_id}/workspace")
def open_submission_workspace(submission_id: int, request: Request, current_user=Depends(require_roles("faculty"))):
    """Restart the retained student container and return its currently mapped editor URL."""
    conn = get_db_connection()
    try:
        row = conn.execute("""
            SELECT sub.workspace_container_id, sub.workspace_url, e.environment_template
            FROM submissions sub JOIN experiments e ON e.id=sub.experiment_id
            JOIN subjects s ON s.id=e.subject_id
            WHERE sub.id=? AND s.faculty_id=?
        """, (submission_id, current_user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Submission not found or not assigned to you")
        if not row["workspace_container_id"]:
            raise HTTPException(status_code=404, detail="This is an older submission or its workspace was not retained. The submitted code snapshot is still available for review.")
        if not docker_available:
            raise HTTPException(status_code=503, detail="Docker is unavailable. Start Docker Desktop and try again.")
        try:
            container = client.containers.get(row["workspace_container_id"])
            container.reload()
            if container.status != "running":
                container.start()
            container.reload()
            template = (row["environment_template"] or "python").strip().lower()
            config = EXPERIMENT_ENVIRONMENTS.get(template, EXPERIMENT_ENVIRONMENTS["python"])
            port_info = container.attrs.get("NetworkSettings", {}).get("Ports", {}).get(f"{config['editor_port']}/tcp")
            if not port_info:
                raise RuntimeError(f"The workspace port {config['editor_port']} is not published by this container.")
            host_port = int(port_info[0]["HostPort"])
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=410, detail=f"Could not restart the student's VS Code workspace: {exc}")

        # Wait briefly for code-server to become reachable after Docker starts the container.
        ready = False
        for _ in range(30):
            try:
                with socket.create_connection(("127.0.0.1", host_port), timeout=1):
                    ready = True
                    break
            except OSError:
                time.sleep(0.5)
        if not ready:
            raise HTTPException(status_code=503, detail="The workspace container started, but VS Code is not responding on its editor port yet. Please try again in a few seconds.")

        # Use the hostname through which the faculty opened CloudLabX. This supports
        # localhost on the Docker host and a LAN hostname/IP when faculty uses another PC.
        origin = request.headers.get("origin", "")
        browser_host = urlsplit(origin).hostname if origin else None
        if not browser_host:
            browser_host = request.url.hostname or "localhost"
        workspace_url = f"http://{browser_host}:{host_port}"
        # Jupyter uses a per-workspace token. Retain its query string when
        # faculty reopens the submitted workspace for review.
        stored_url = row["workspace_url"] or ""
        stored_query = urlsplit(stored_url).query
        if stored_query:
            workspace_url += f"?{stored_query}"
        return {"workspace_url": workspace_url, "ready": True}
    finally:
        conn.close()


@app.patch("/faculty/submissions/{submission_id}/grade")
def grade_submission(submission_id: int, request: GradeSubmissionRequest, current_user=Depends(require_roles("faculty"))):
    conn = get_db_connection()
    try:
        row = conn.execute("""
            SELECT sub.id, e.max_marks FROM submissions sub
            JOIN experiments e ON e.id=sub.experiment_id
            JOIN subjects s ON s.id=e.subject_id
            WHERE sub.id=? AND s.faculty_id=?
        """, (submission_id, current_user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Submission not found")
        if request.marks_obtained < 0 or request.marks_obtained > row["max_marks"]:
            raise HTTPException(status_code=400, detail=f"Marks must be between 0 and {row['max_marks']}")
        if request.rubric_scores is not None and request.rubric_scores:
            try: rubric_total=sum(float(v) for v in request.rubric_scores.values())
            except (TypeError,ValueError): raise HTTPException(status_code=400, detail="Rubric scores must be numeric.")
            if abs(rubric_total-float(request.marks_obtained)) > 0.001:
                raise HTTPException(status_code=400, detail="Rubric score total must equal the awarded marks.")
        workspace_row = conn.execute("SELECT workspace_container_id FROM submissions WHERE id=?", (submission_id,)).fetchone()
        conn.execute("UPDATE submissions SET marks_obtained=?, feedback=?, rubric_scores=?, graded_by=?, graded_at=CURRENT_TIMESTAMP, status='graded' WHERE id=?", (request.marks_obtained, request.feedback, json.dumps(request.rubric_scores or {}), current_user["id"], submission_id))
        student_row=conn.execute("SELECT student_id,experiment_id FROM submissions WHERE id=?", (submission_id,)).fetchone()
        exp_row=conn.execute("SELECT title FROM experiments WHERE id=?", (student_row["experiment_id"],)).fetchone()
        add_notification(conn, student_row["student_id"], "Your experiment has been graded", f"{exp_row['title']}: {request.marks_obtained:g}/{row['max_marks']} marks. Open your submission history to view faculty feedback.", "grade", "/student")
        add_audit_log(conn, current_user, "submission_graded", "submission", submission_id, {"marks_obtained":request.marks_obtained})
        conn.commit()
        # The submitted snapshot remains stored; remove the live review container after grading.
        if workspace_row and workspace_row["workspace_container_id"] and docker_available:
            try:
                container = client.containers.get(workspace_row["workspace_container_id"])
                container.remove(force=True)
            except Exception:
                pass
        return {"message": "Submission graded successfully", "status": "graded"}
    finally:
        conn.close()
