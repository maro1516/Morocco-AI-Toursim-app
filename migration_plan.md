# Technical Debt & Migration Tracker: Firebase to Django/GCP

This document tracks the technical debt and migration progress from the current Node/Firebase stack to a Django/Google Cloud Platform (GCP) stack.

## Architecture & Communication Flow
All frontend requests default to the reverse-proxied path `/api/*` handled by Nginx. Under production, Nginx routes this seamlessly to the Django server running Gunicorn.

---

## Centralized AI Model Mapping System (Completed)
To ensure flexibility, both the frontend and backend have been configured with centralized AI model maps. Changing model architectures requires editing only these files:

### 1. Frontend Client Mapping (`/services/aiModelConfig.ts`)
```typescript
export const AI_MODELS = {
  itinerary: "gemini-3-flash-preview",
  chat: "gemini-3-flash-preview",
  ocr: "gemini-3-flash-preview",
  image: "imagen-3.0-generate-002",
} as const;
```

### 2. Backend Server Mapping (`/backend/api/ai_config.py`)
```python
AI_MODELS = {
    'spending_analysis': 'gemini-3.1-pro-preview',
    'receipt_parser': 'gemini-2.5-flash-image',
    'route_optimizer': 'gemini-3.5-flash',
    'city_insights': 'gemini-3.5-flash',
    ...
}
```
*Note: Backend model selection can be completely overridden at runtime using environment variables (e.g., `AI_MODEL_SPENDING_ANALYSIS="gemini-3.5-flash"`).*

---

## Migration Phases

### Phase 1: Architecture & Centralized AI Management [COMPLETE]
- [x] Create centralized AI Model Mapping System on both client and server
- [x] Define Django Project Structure within the current monorepo
- [x] Set up GCloud project environment variables (Cloud SQL, GCS, Cloud Run)

### Phase 2: Database & Storage Migration [IN PROGRESS]
- [x] Define PostgreSQL Schema (Models) - Base models optimized with BI/analytical composite indexes in `backend/api/models.py`
- [x] Implement Django ORM Migrations for Cloud SQL (PostgreSQL) - Ready for DB deployment with optimized query indices
- [ ] **Add GCS Storage integration (replace Firebase Storage)**
  - *To Do:* Install `google-cloud-storage` into standard python backend dependencies.
  - *Implementation:* Re-implement media uploads in Django view via chunked streaming or Signed URLs matching standard GCP storage patterns.
- [ ] **Implement data migration scripts (Firestore -> PostgreSQL)**
  - *To Do:* Write a custom Django administrative command `python manage.py migrate_from_firebase`.
  - *Process:* Extract a Firestore collection snapshot as JSON, map document UUIDs to DB schema records, validate foreign key relations (User IDs, Expenses, Bookings), and populate Postgres transactions inside `django.db.transaction.atomic()`.

### Phase 3: Auth & Logic Migration [IN PROGRESS]
- [x] Initialize Django Project / App structure
- [x] Configure GCP Cloud SQL Host in settings.py (resilient pooling, automatic Unix socket auto-detection, and read-replica configurations for BI scales)
- [x] Implement Django REST Framework (DRF) Serializers for existing Models
- [x] Create DRF ViewSets matching Express routes (/api/expenses, /api/tours, etc.)
- [x] Map Auth flow to Django (replace Firebase Auth client flow)
- [ ] **Adapt frontend services to bridge to DRF APIs**
  - *To Do:* Complete bridging endpoints in `src/services/apiService.ts` to forward request bodies directly to DRF viewsets, dropping all residual Firebase Auth hooks and relying on DRF local/token credentials.

### Phase 4: Full-Stack Deployment & Cleanup [PENDING]
- [x] Update `Dockerfile` for Cloud Run (multi-stage build serving both statics and Django)
- [x] Set up Gunicorn/Uvicorn entrypoint for production
- [ ] **Audit and delete Firebase-specific files**
  - *To Do:* Safely excise unused configurations: `firebase-blueprint.json`, `firestore.rules`, and corresponding client SDK packages from `package.json` once the PostgreSQL state is fully operational.
- [ ] **Final performance and security audit**
  - *To Do:* Validate Django `security-check` and confirm `CORS_ALLOWED_ORIGINS` holds secure values in product setting files.

---

## Technical Debt Tracker

| Item | Priority | Status | Description |
| :--- | :--- | :--- | :--- |
| **Dependency Removal** | Critical | Open | Firebase SDK dependency removal |
| **Data Integrity** | High | Open | Firestore to SQL data schema mapping |
| **API Standardization** | High | Open | Migrating Express endpoints to DRF |
| **Build Optimization** | Medium | Open | Removing node-specific build steps |
| **TDD Testing Plan** | High | Open | Implement Django View/API unit tests tracking model outputs and latency metrics |

