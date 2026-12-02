
import sqlite3
import json
import hmac
import hashlib
import secrets
import time
import base64

from pathlib import Path
from fastapi import HTTPException, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials


# Database location
DATABASE = Path(__file__).resolve().parent / "cloudlabx.db"

# Persistent secret key for signing login tokens
SECRET_FILE = Path(__file__).resolve().parent / ".cloudlabx_secret"

if not SECRET_FILE.exists():
    SECRET_FILE.write_bytes(secrets.token_bytes(32))

SECRET_KEY = SECRET_FILE.read_bytes()

security = HTTPBearer(auto_error=False)


def encode_token(data):
    raw = json.dumps(data, separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def decode_token(value):
    padding = "=" * (-len(value) % 4)
    return json.loads(
        base64.urlsafe_b64decode(value + padding)
    )


def create_access_token(user_id):
    conn = sqlite3.connect(DATABASE)
    try:
        row = conn.execute("SELECT token_version FROM users WHERE id = ?", (user_id,)).fetchone()
        token_version = int(row[0]) if row else 0
    finally:
        conn.close()
    payload = {
        "sub": user_id,
        "ver": token_version,
        "exp": int(time.time()) + (8 * 60 * 60)
    }

    encoded = encode_token(payload)

    signature = hmac.new(
        SECRET_KEY,
        encoded.encode(),
        hashlib.sha256
    ).digest()

    signed = base64.urlsafe_b64encode(
        signature
    ).decode().rstrip("=")

    return encoded + "." + signed


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Please log in first"
        )

    try:
        token = credentials.credentials
        encoded, supplied_signature = token.split(".")

        expected_signature = hmac.new(
            SECRET_KEY,
            encoded.encode(),
            hashlib.sha256
        ).digest()

        padding = "=" * (-len(supplied_signature) % 4)

        actual_signature = base64.urlsafe_b64decode(
            supplied_signature + padding
        )

        if not hmac.compare_digest(
            expected_signature,
            actual_signature
        ):
            raise ValueError("Invalid signature")

        payload = decode_token(encoded)

        if payload["exp"] < int(time.time()):
            raise ValueError("Token expired")

        user_id = payload["sub"]

        conn = sqlite3.connect(DATABASE)
        conn.row_factory = sqlite3.Row

        try:
            user = conn.execute(
                """
                SELECT id, username, email, full_name, role, is_active, must_change_password, token_version
                FROM users
                WHERE id = ?
                """,
                (user_id,)
            ).fetchone()
        finally:
            conn.close()

        if user is None or not user["is_active"]:
            raise ValueError("Account unavailable")
        if int(payload.get("ver", 0)) != int(user["token_version"] or 0):
            raise ValueError("Session invalidated by a password change")

        # A temporary-password account may only use the password-change
        # endpoint until its first password change has been completed.
        if user["must_change_password"] and request.url.path != "/auth/change-password":
            raise HTTPException(
                status_code=403,
                detail="You must change your temporary password before accessing CloudLabX."
            )

        return dict(user)

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired login session"
        )


def require_roles(*allowed_roles):

    def role_checker(
        current_user=Depends(get_current_user)
    ):
        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this resource"
            )

        return current_user

    return role_checker
