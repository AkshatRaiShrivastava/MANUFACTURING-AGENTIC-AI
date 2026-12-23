import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv("LICENSE_SERVER_SECRET_KEY", "dev-secret-change-me")
ADMIN_USERNAME = os.getenv("LICENSE_SERVER_ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.getenv("LICENSE_SERVER_ADMIN_PASSWORD", "Admin@123")

def _resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else BASE_DIR / path


PRIVATE_KEY_PATH = _resolve_path(os.getenv("LICENSE_SERVER_PRIVATE_KEY_PATH", "storage/private_key.pem"))
PUBLIC_KEY_PATH = _resolve_path(os.getenv("LICENSE_SERVER_PUBLIC_KEY_PATH", "storage/public_key.pem"))
LICENSE_STORAGE_PATH = _resolve_path(os.getenv("LICENSE_STORAGE_PATH", "storage/licenses.json"))
LOG_PATH = _resolve_path(os.getenv("LOG_PATH", "storage/audit.log"))
SERVER_PORT = int(os.getenv("LICENSE_SERVER_PORT", "5001"))

BASE_DIR.mkdir(exist_ok=True, parents=True)
PRIVATE_KEY_PATH.parent.mkdir(exist_ok=True, parents=True)
PUBLIC_KEY_PATH.parent.mkdir(exist_ok=True, parents=True)
LICENSE_STORAGE_PATH.parent.mkdir(exist_ok=True, parents=True)
LOG_PATH.parent.mkdir(exist_ok=True, parents=True)
