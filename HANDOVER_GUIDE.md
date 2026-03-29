# MoroccoSoJourn Handover & GCP Deployment Guide

This guide provides instructions for the next team to deploy and maintain the MoroccoSoJourn platform on Google Cloud Platform (GCP).

## 1. Architecture Summary
- **Frontend**: React (Vite) - Built in a multi-stage Docker process and served by Nginx.
- **Backend**: Django (Python) - Served by Gunicorn with Whitenoise for static files.
- **Database**: PostgreSQL - Managed via Docker or Google Cloud SQL.
- **Proxy**: Nginx - Handles SSL (if configured), compression, and routing on port 3000.

## 2. Production Configuration
The application is pre-configured for production:
- `DEBUG=False` in Django.
- `WhiteNoise` enabled for static asset serving.
- `Nginx` configured with Gzip and security headers.
- `AuditLog` implemented for all AI-powered views.

## 3. Deployment to GCP (Cloud Run Recommended)

### Step 1: Build and Push Images
Build the Docker images and push them to Google Artifact Registry:
```bash
# Frontend/Nginx Image
docker build -t gcr.io/[PROJECT_ID]/frontend:latest .
docker push gcr.io/[PROJECT_ID]/frontend:latest

# Backend Image
docker build -t gcr.io/[PROJECT_ID]/backend:latest ./backend
docker push gcr.io/[PROJECT_ID]/backend:latest
```

### Step 2: Database Setup
- Provision a **Google Cloud SQL (PostgreSQL)** instance.
- Create a database named `sojourn_db`.
- Note the connection string for the backend environment variables.

### Step 3: Deploy Backend
Deploy the backend to Cloud Run:
- **Image**: `gcr.io/[PROJECT_ID]/backend:latest`
- **Environment Variables**:
  - `DJANGO_SECRET_KEY`: [Secure Random String]
  - `DEBUG`: `False`
  - `GEMINI_API_KEY`: [Your Gemini API Key]
  - `GOOGLE_CLIENT_ID`: [Your Google OAuth Client ID]
  - `GOOGLE_CLIENT_SECRET`: [Your Google OAuth Client Secret]
  - `POSTGRES_HOST`: [Cloud SQL Private IP or Proxy]
  - `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`

### Step 4: Deploy Frontend/Nginx
Deploy the frontend/nginx image to Cloud Run:
- **Image**: `gcr.io/[PROJECT_ID]/frontend:latest`
- **Port**: 3000
- **Environment**: Ensure Nginx points to the Backend Cloud Run URL in `nginx.conf` (may require updating the `upstream` block or using a load balancer).

## 4. Maintenance & Monitoring
- **Audit Logs**: Check the `api_auditlog` table in PostgreSQL for AI usage metrics and performance.
- **Django Admin**: Accessible at `/admin/` for manual data management.
- **Logs**: Use Google Cloud Logging to monitor container stdout/stderr.

## 5. Security Checklist
- [ ] Update `ALLOWED_HOSTS` in GCP environment variables to the production domain.
- [ ] Update `CORS_ALLOWED_ORIGINS` to the frontend production URL.
- [ ] Ensure `GOOGLE_CLIENT_ID` and `SECRET` are correctly set in the GCP console.
- [ ] Configure SSL/TLS via Google Cloud Load Balancing or Cloud Run's managed mapping.
