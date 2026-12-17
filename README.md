# Vantage — Lead Discovery & Outreach Workbench (v1)

A B2B lead generation and outreach workbench combining a **Python FastAPI** public-source crawler (`OpenStreetMap Nominatim + Overpass + concurrent website contact extraction + CSV/Excel exporter`) with a **Next.js** qualification wizard, interactive lead spreadsheet, and WhatsApp/Email outreach studio.

## Project Structure

- `backend/` — Python FastAPI service (`main.py`, `crawler.py`, `outreach.py`, `exporter.py`, `storage.py`, `models.py`) + SQLite storage (`backend/data/leads.db`)
- `frontend/` — Next.js App Router + Tailwind CSS UI (`src/app/`, `src/components/`, `src/lib/`)

## Running Locally

### 1. Start the Python Backend (Port 8000)

```powershell
cd d:\lead-gene\backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Start the Next.js Frontend (Port 3000)

```powershell
cd d:\lead-gene\frontend
npm.cmd run dev
```

Open `http://localhost:3000` in your browser.
