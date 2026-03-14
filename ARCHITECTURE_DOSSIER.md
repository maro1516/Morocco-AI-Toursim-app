# Morocco Sojourn: Architectural Dossier & Technical Blueprint

**Version:** 1.0.0
**Status:** Comprehensive Technical Documentation
**Authors:** Jules (Software Engineer)
**Date:** May 2024

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [Project Vision & Objectives](#2-project-vision--objectives)
3. [Technical Stack Deep Dive](#3-technical-stack-deep-dive)
4. [Infrastructure & Cloud Architecture](#4-infrastructure--cloud-architecture)
5. [Component Architecture (Atomic Design)](#5-component-architecture-atomic-design)
6. [Data Model & Schema](#6-data-model--schema)
7. [System Workflows & UML](#7-system-workflows--uml)
8. [AI Integration & Prompt Engineering](#8-ai-integration--prompt-engineering)
9. [Security, RBAC & Compliance](#9-security-rbac--compliance)
10. [API Strategy & Middleware](#10-api-strategy--middleware)
11. [Testing & Quality Assurance](#11-testing--quality-assurance)
12. [Performance & Scalability](#12-performance--scalability)
13. [UI/UX Design Systems](#13-uiux-design-systems)
14. [Deployment & CI/CD](#14-deployment--cicd)
15. [Operations & Monitoring](#15-operations--monitoring)
16. [Internationalization & Localization](#16-internationalization--localization)
17. [Accessibility (a11y)](#17-accessibility-a11y)
18. [Future Roadmap](#18-future-roadmap)
19. [Data Dictionary](#19-data-dictionary)
20. [Conclusion](#20-conclusion)

---

## 1. Executive Summary
Morocco Sojourn is a sophisticated, AI-first travel ecosystem designed to modernize the Moroccan tourism landscape. By leveraging Google Gemini's generative capabilities and a serverless Firebase backend, the platform provides hyper-personalized itineraries, real-time cultural assistance, and automated spend management. This document serves as the master blueprint for the system's architecture, logic, and operational protocols.

---

## 2. Project Vision & Objectives
### 2.1 Vision
To be the definitive digital gateway for travelers in Morocco, offering a seamless blend of traditional heritage and futuristic AI convenience.

### 2.2 Core Objectives
- **Zero-Friction Planning:** Reduce trip planning time from hours to seconds using Gemini 3.1 Pro.
- **Enterprise-Grade Compliance:** Automated expense tracking and policy enforcement for business travel.
- **Cultural Immersion:** Proactive cultural tips and "hidden gem" discovery via RAG (Retrieval-Augmented Generation) patterns.
- **Real-Time Responsiveness:** Sub-second UI updates and real-time Firestore synchronization.

---

## 3. Technical Stack Deep Dive
### 3.1 Frontend: React 19 + Vite
- **Reasoning:** React 19's improved concurrent rendering and better support for Web Components. Vite provides the fastest dev-loop and optimized roll-up builds.
- **State Management:** React Context + Hooks for global UI state; Firestore listeners for real-time data.

### 3.2 Styling: Tailwind CSS & Framer Motion
- **Tailwind:** Ensures a consistent, utility-first design language that is easy to maintain and refactor.
- **Framer Motion:** Handles the "Magic Motion" transitions between travel views, enhancing the "Sojourn" feel.

### 3.3 Backend: Node/Express & Firebase
- **Firebase Auth:** Handles OIDC/JWT flows.
- **Cloud Firestore:** Multi-region, high-availability NoSQL database.
- **Express.js:** Acts as a proxy and orchestrator for heavy AI tasks and system-wide audits.

---

## 4. Infrastructure & Cloud Architecture
The system follows a modern hybrid-cloud approach:
- **Client Side:** SPA hosted on Global CDN (via Render or Firebase Hosting).
- **Compute:** Serverless functions for AI processing; Express cluster for audit logging.
- **Data:** Globally distributed Firestore instances.

---

## 5. Component Architecture (Atomic Design)
We categorize components to maximize DRY (Don't Repeat Yourself) principles.

### 5.1 Atoms
- `Button.tsx`: Themeable triggers.
- `Input.tsx`: Validated data entry points.
- `Badge.tsx`: Status and role indicators (e.g., "Confirmed", "Admin").

### 5.2 Molecules
- `CityCard.tsx`: Combines image, metadata, and weather.
- `AuthModal.tsx`: Encapsulates sign-in/sign-up logic.
- `BazaarStall.tsx`: Visual representation of local artisan shops.

### 5.3 Organisms
- `ItineraryGenerator.tsx`: The core logic hub for AI interaction.
- `SpendDashboard.tsx`: Recharts-powered financial visualization.
- `Navbar.tsx`: Responsive navigation with role-based visibility.

---

## 6. Data Model & Schema
### 6.1 Entity Relationship Diagram (ERD) Overview
The data is structured to optimize for real-time reads.

```mermaid
classDiagram
    class User {
        +string id
        +string email
        +string name
        +string role
        +string avatar
        +string[] favorites
        +string companyId
    }

    class SavedItinerary {
        +string id
        +string userId
        +string title
        +string summary
        +string createdAt
        +string style
        +ItineraryItem[] itinerary
        +string[] culturalAdvice
    }

    class Booking {
        +string id
        +string userId
        +string type
        +string itemName
        +string date
        +number amount
        +string status
    }

    class Expense {
        +string id
        +string userId
        +number amount
        +string category
        +boolean isCompliant
        +string receiptUrl
    }

    User "1" -- "*" SavedItinerary : owns
    User "1" -- "*" Booking : makes
    User "1" -- "*" Expense : records
```

---

## 7. System Workflows & UML
### 7.1 AI Itinerary Generation Sequence
```mermaid
sequenceDiagram
    participant U as User
    participant G as ItineraryGenerator
    participant AI as Gemini AI
    participant DB as Firestore

    U->>G: Provide Preferences (Duration, Budget)
    G->>AI: generateItinerary(context + prefs)
    AI-->>G: Structured JSON Itinerary
    G->>U: Display Interactive Map & Timeline
    U->>G: Click "Save Roadmap"
    G->>DB: Persist to /itineraries
    DB-->>G: Success
    G->>U: Show Confirmation UI
```

### 7.2 Use Case Diagram
```mermaid
graph LR
    Traveler((Traveler))
    Artisan((Artisan))
    Finance((Finance Manager))

    Traveler --> UC1(Plan AI Trip)
    Traveler --> UC2(Book Riads)
    Artisan --> UC3(List Products)
    Finance --> UC4(Audit Expenses)
    Finance --> UC5(Manage Policies)
```

---

## 8. AI Integration & Prompt Engineering
### 8.1 Strategy
We utilize "Few-Shot Prompting" and "System Instructions" to steer Gemini into producing consistent, culturally accurate JSON.
- **Model:** `gemini-3.1-pro-preview` for complex planning.
- **Model:** `gemini-2.5-flash-image` for receipt OCR and parsing.

### 8.2 Structured Output
We enforce response schemas at the API level to prevent frontend runtime errors.

---

## 9. Security, RBAC & Compliance
### 9.1 RBAC Matrix
| Role | Itinerary Access | Booking Access | Expense Access | System Audit |
| :--- | :--- | :--- | :--- | :--- |
| User | Own only | Own only | Own only | No |
| Manager | Team read | Team read | Approve/Reject | No |
| Admin | Full | Full | Full | Yes |

### 9.2 Firestore Rules
Strict validation of schema and ownership at the database level.

---

## 10. API Strategy & Middleware
- **Endpoint Protection:** All non-public endpoints require a valid Firebase ID Token.
- **Rate Limiting:** Implemented at the Express level to protect Gemini API quotas.
- **Logging:** Every AI call is logged with its cost and tokens used.

---

## 11. Testing & Quality Assurance
### 11.1 Unit Testing (Vitest)
- Service logic validation (e.g., `aiService.ts` optimization logic).
- Hook state transitions (`useRoadmap.ts`).

### 11.2 E2E Testing (Playwright)
- Critical user paths: Sign in -> Plan Trip -> Save -> Logout.

---

## 12. Performance & Scalability
- **Code Splitting:** Dynamic imports for heavy components like `AdminDashboard`.
- **Image Optimization:** `SmartImage` component handles lazy-loading and WebP serving.
- **Caching:** LocalStorage caching for search results and static city data.

---

## 13. UI/UX Design Systems
- **Color Palette:** Majorelle Blue (#6150dc) for modern tech, Terracotta (#E2725B) for heritage.
- **Typography:** 'Be Vietnam Pro' for clarity and elegance.
- **Layouts:** Mobile-first bottom navigation for ease of use in-country.

---

## 14. Deployment & CI/CD
- **Pipeline:** GitHub -> GitHub Actions (Lint/Test) -> Docker Build -> Render.
- **Environment Management:** Encrypted secrets in Firebase and Render.

---

## 15. Operations & Monitoring
- **Metrics:** Track AI success rates and response times.
- **Audit Logs:** Every destructive action (Delete, Update) is recorded in `/auditLogs`.

---

## 16. Internationalization & Localization
- **Currency:** Support for MAD (Moroccan Dirham), EUR, and USD.
- **Languages:** English, French, and Arabic support architecture (React-i18next).

---

## 17. Accessibility (a11y)
- **WCAG 2.1 Compliance:** Focus on contrast, aria-labels, and keyboard navigation.

---

## 18. Future Roadmap
- **VR Medinas:** Immersive 360 pre-trip tours.
- **Blockchain Payments:** Secure escrow for bazaar transactions.
- **Real-time Translation:** Audio-to-audio Arabic translation for travelers.

---

## 19. Data Dictionary
- `userId`: Unique identifier from Firebase Auth.
- `itineraryId`: 9-char alphanumeric hash.
- `isCompliant`: Boolean flag for business expense validation.

---

## 20. Conclusion
Morocco Sojourn is more than a guide; it's a technical masterpiece of AI integration and user-centric design. This architecture ensures it remains resilient and delightful for years to come.
