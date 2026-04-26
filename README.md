# FinancialAgent Local Setup

This project now runs locally with separate ports for each service:

- Frontend (React): `http://localhost:3101`
- Backend (FastAPI): `http://localhost:8101`
- Database (MongoDB): `localhost:27019`

## 1) Start MongoDB (Docker)

From the project root:

```powershell
docker compose up -d mongodb
```

If Docker is not installed, run a local MongoDB server on port `27019` instead:

```powershell
mongod --port 27019 --dbpath C:\data\db
```

## 2) Start Backend

From `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8101 --reload
```

Backend env is already configured in `backend/.env`.

## 3) Start Frontend

From `frontend/`:

```powershell
npm.cmd install
npm.cmd start
```

Frontend env is already configured in `frontend/.env.development.local`.

## Quick Health Checks

- Backend health: `http://localhost:8101/api/health`
- Frontend: `http://localhost:3101`
