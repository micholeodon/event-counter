"""FastAPI app: event CRUD API + single-page countdown frontend."""

import hashlib
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, field_validator

from . import cities, db
from .config import LINGER_SECONDS

STATIC_DIR = Path(__file__).parent / "static"

# Cache-busting token: changes whenever any static asset changes.
ASSET_VERSION = hashlib.sha1(
    b"".join(p.read_bytes() for p in sorted(STATIC_DIR.glob("*.*")) if p.name != "index.html")
).hexdigest()[:10]

app = FastAPI(title="Event Countdown")


@app.on_event("startup")
def _startup() -> None:
    db.init_db()
    cities._index()  # warm the city index


class EventIn(BaseModel):
    title: str
    start_utc: datetime

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("title must not be empty")
        return v


class EventOut(BaseModel):
    id: int
    title: str
    start_utc: str


def _to_utc_iso(dt: datetime) -> str:
    """Normalize a datetime to a UTC ISO-8601 string ending in Z."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    dt = dt.astimezone(timezone.utc)
    return dt.isoformat().replace("+00:00", "Z")


@app.post("/api/events", response_model=EventOut, status_code=201)
def create_event(payload: EventIn) -> dict:
    return db.create_event(payload.title, _to_utc_iso(payload.start_utc))


@app.get("/api/events", response_model=list[EventOut])
def list_events() -> list[dict]:
    return db.list_events()


@app.delete("/api/events/{event_id}", status_code=204)
def delete_event(event_id: int) -> None:
    if not db.delete_event(event_id):
        raise HTTPException(status_code=404, detail="event not found")


@app.get("/api/cities")
def search_cities(q: str = Query("", max_length=80), limit: int = Query(8, ge=1, le=20)) -> list[dict]:
    """Typo-tolerant city search returning IANA timezones."""
    return cities.search(q, limit)


@app.get("/", response_class=HTMLResponse)
def index() -> HTMLResponse:
    """Serve the single page, inlining linger_seconds for the frontend."""
    html = (STATIC_DIR / "index.html").read_text()
    html = html.replace("__LINGER_SECONDS__", str(LINGER_SECONDS))
    html = html.replace("__V__", ASSET_VERSION)
    return HTMLResponse(html, headers={"Cache-Control": "no-cache"})


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
