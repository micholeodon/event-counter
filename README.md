# Event Countdown

Shared, no-auth web page showing a live countdown to the next event (e.g., videocall).
Built for friends in different timezones: open the
same URL and each sees the countdown plus event times in their own browser-local
timezone.

## Features

- Live per-second countdowns. Nearest event shown as a large, centered **hero** bar;
  later events as smaller, narrower **compact** bars.
- Times stored in UTC, displayed in each viewer's local timezone.
- **IN PROGRESS** linger state for a configurable window after an event starts
  (default 1 hour, configurable); during it the hero also counts down to the next event.
- Add events via a modal (entered in local time, saved as UTC).
- Delete events with a confirmation prompt.
- Per-event **timezone preview**: type a city and pick from live suggestions
  (~34k cities from GeoNames, case/diacritic-insensitive, typo-tolerant, alternate
  names like "Warszawa" or "Lizbona") or pick a zone from a dropdown; last choice
  remembered in localStorage. City data is rebuilt with `scripts/build_cities.py`.
- "Ancient teleport" theme: a 3D marble gate (two fluted Greek columns under an arch,
  Three.js, vendored in `app/static/vendor/`) with a glowing portal that slowly pulls
  motes of light inside; static starfield behind; brighter while an event is live.
  The arch carries a carved palmette-and-lotus relief (`app/static/relief.js`, painted
  height map -> displacement + object-space normals); preview others with
  `?relief=acanthus|coffers|none`.
  Falls back to a CSS gradient without WebGL; static frame with reduced motion.

## Run locally

```bash
pip install -e .
DB_PATH=./events.db uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000. The DB defaults to `/data/events.db`; for local runs set a
writable path via `DB_PATH` as shown.

## Run with Docker

```bash
docker build -t event-countdown .
docker run -d -p 8000:8000 -v event_data:/data event-countdown
```

The named volume `event_data` persists the SQLite database across restarts and rebuilds.

## Deployment (Mikrus)

On the server the app runs behind the shared Caddy gateway (`~/apps/gateway`), which
owns host port 20292 and proxies `/events/` to this container over the external Docker
network `gateway`. The frontend uses relative URLs, so it works under that prefix.

```bash
cd ~/apps/event-counter && git pull --ff-only && docker compose up -d --build
```

`docker-compose.yml` publishes no host port and keeps the database in the named volume
`event-data`. Public URL: https://mchambers.bieda.it/events/

## Configuration (environment variables)

| Variable         | Default            | Description                                   |
|------------------|--------------------|-----------------------------------------------|
| `LINGER_SECONDS` | `3600`             | How long an event stays IN PROGRESS (seconds) |
| `DB_PATH`        | `/data/events.db`  | SQLite database file path                     |

Example with a 30-minute linger:

```bash
docker run -d -p 8000:8000 -v event_data:/data -e LINGER_SECONDS=1800 event-countdown
```

## API

| Method | Path                | Body / Result                                |
|--------|---------------------|----------------------------------------------|
| GET    | `/api/events`       | List events, ascending by start time         |
| POST   | `/api/events`       | `{ "title", "start_utc" }` → created event   |
| DELETE | `/api/events/{id}`  | 204 on delete, 404 if missing                |
| GET    | `/api/cities?q=`    | City suggestions `[{name, country, tz, population}]` |
