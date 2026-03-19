# MoroccoSoJourn Migration & Docker Architecture Guide

This document outlines the architectural shift from an Express/Vite standalone setup to a full-stack Django + React + PostgreSQL + Nginx environment.

## 1. New Architecture Overview

- **Frontend**: React (Vite) - Served by Nginx.
- **Backend**: Django (Python) - Handles API requests, AI integrations, and Database management.
- **Database**: PostgreSQL - Persistent storage for users, bookings, and logs.
- **Load Balancer/Proxy**: Nginx - Entry point (Port 80), routes traffic to Frontend or Backend.

## 2. Docker Services

### `db` (PostgreSQL)
- Official Postgres image.
- Persistent volume for data.

### `backend` (Django)
- Runs the Django application.
- Handles migrations on startup.
- Includes a seeding script for the initial admin account.
- Mounted volume for local development.

### `frontend` (Vite)
- Builds the React application.
- In production, assets are shared with Nginx via a volume.

### `nginx` (Load Balancer)
- Listens on Port 80.
- Routes `/api/` and `/admin/` to the Django backend.
- Routes all other traffic to the static Frontend assets.

## 3. Migration Steps

1. **Backend Initialization**: Create a Django project with `djangorestframework` and `google-generativeai`.
2. **API Porting**: Re-implement Express endpoints in Django Views.
3. **Database Schema**: Define Django Models to replace Supabase/Local storage logic.
4. **Dockerization**: Orchestrate all services with `docker-compose.yml`.
5. **Seeding**: Implement a management command or script to create the superuser.

## 4. Local Development

To start the environment:
```bash
docker-compose up --build
```

The app will be accessible at `http://localhost`.

**Note on Environment Variables**:
All environment variables are now managed directly within the `docker-compose.yml` file. Sensitive keys like `GEMINI_API_KEY` are still passed from the host environment to maintain security, while configuration variables are hardcoded for ease of use.
