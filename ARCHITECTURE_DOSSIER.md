# Morocco Sojourn: Architectural Dossier & Technical Blueprint

**Version:** 2.0.0 (The "Intelligent Spend" Update)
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
6. [Data Model & Schema (V2 Expanded)](#6-data-model--schema)
7. [System Workflows & UML](#7-system-workflows--uml)
8. [AI Integration & Prompt Engineering](#8-ai-integration--prompt-engineering)
9. [Fintech & Sojourn Pay](#9-fintech--sojourn-pay)
10. [Sustainability & Eco-Sojourn](#10-sustainability--eco-sojourn)
11. [Corporate Event Hub](#11-corporate-event-hub)
12. [VAT Recovery & TVA Automator](#12-vat-recovery--tva-automator)
13. [Security, RBAC & Compliance](#13-security-rbac--compliance)
14. [Performance & Scalability](#14-performance--scalability)
15. [UI/UX Design Systems](#15-uiux-design-systems)
16. [Testing & Quality Assurance](#16-testing--quality-assurance)
17. [Deployment & CI/CD](#17-deployment--cicd)
18. [Internationalization & Localization](#18-internationalization--localization)
19. [Future Roadmap](#19-future-roadmap)
20. [Conclusion](#20-conclusion)

---

## 1. Executive Summary
Morocco Sojourn V2 transitions from a simple travel guide to a robust **Business Travel & Spend Management (T&E) platform**, heavily influenced by the "shadow work" eradication philosophy of Perk.com. The platform integrates high-fidelity generative AI (Google Gemini) with a secure, real-time cloud backbone (Firebase) to manage the entire lifecycle of a trip—from AI-driven discovery and booking to automated expense reconciliation, carbon offsetting, and Moroccan tax recovery.

---

## 2. Project Vision & Objectives
### 2.1 Vision
To become the "Operating System for Travel" in Morocco, harmonizing the country's rich physical heritage with a frictionless digital experience for modern professionals and travelers.

### 2.2 Core Objectives
- **Eliminate Shadow Work:** Automate the 90% of travel management that involves manual receipt matching, booking coordination, and policy checking.
- **Spend Intelligence:** Provide finance teams with real-time visibility into every Dirham (MAD) spent, with proactive policy enforcement via Sojourn Pay.
- **Environmental Stewardship:** Empower travelers to reduce their footprint through the Eco-Sojourn engine.
- **Localized Excellence:** Specifically tuned for the Moroccan market, including TVA rates, local payment gateways, and cultural nuances.

---

## 3. Technical Stack Deep Dive
### 3.1 Frontend: React 19 + Vite
We chose React 19 for its forward-thinking support for **Server Components** and improved concurrent rendering. Vite 6.0 provides the build infrastructure, offering sub-second Hot Module Replacement (HMR) and highly optimized production bundles through Rollup.
- **State Management:** A hybrid approach using React Context for global UI states (Auth, Navigation) and direct Firestore real-time listeners for high-frequency data (Spending, Itineraries).
- **Client-Side Routing:** `react-router-dom` for deep-linking and stateful navigation.

### 3.2 Styling: Tailwind CSS & Framer Motion
- **Tailwind CSS:** Enables a rigid design system through utility classes, ensuring that the Majorelle Blue and Terracotta palette is applied consistently across all components.
- **Framer Motion:** Used to animate the "Travel Flow." Layout transitions between the Roadmap and the final Itinerary use `layoutId` to provide a fluid, premium feel.

### 3.3 Backend: Node/Express & Firebase
- **Firebase Firestore:** A NoSQL document database chosen for its 99.99% availability and native real-time sync capabilities.
- **Express.js Middleware:** Acts as a secure proxy for the Google Gemini API, handling sensitive API keys and performing heavy audit logging.

---

## 4. Infrastructure & Cloud Architecture
The architecture is purely serverless and globally distributed:
- **CDN Layer:** Assets are served from edge locations via Render's Global CDN.
- **Compute Layer:** Logic is split between the client (React) and the serverless Express backend. In production, the Express backend is migrated to **Firebase Functions** for auto-scaling.
- **Secrets Management:** `GEMINI_API_KEY` and Firebase Admin keys are managed via **Google Cloud Secret Manager** to prevent any client-side exposure.

---

## 5. Component Architecture (Atomic Design)
### 5.1 Atoms
Atomic elements are stateless and pure:
- `VirtualCardAtom`: A CSS-heavy representation of a Sojourn Pay card.
- `ClimateIndicator`: Small icons for high/low temperatures and rain days.

### 5.2 Molecules
- `CityCard`: Combines `SmartImage`, weather atoms, and a booking trigger.
- `AuthModal`: A complex molecule managing the Firebase Auth flow and form validation.

### 5.3 Organisms
- `ItineraryGenerator`: The "brain" of the app, coordinating user inputs, AI calls, and map rendering.
- `SpendManagementDashboard`: An organism containing Recharts visualizations for company-wide spend analysis.

---

## 6. Data Model & Schema (V2 Expanded)
### 6.1 Core Entities
```mermaid
classDiagram
    class User {
        +string id
        +string role
        +string companyId
        +string[] favorites
    }

    class VirtualCard {
        +string id
        +string lastFour
        +number limit
        +number spent
        +string status
    }

    class Expense {
        +string id
        +number amount
        +string currency
        +number tvaAmount
        +boolean isCompliant
        +string carbonFootprint
    }

    class CorporateEvent {
        +string id
        +string title
        +string venueId
        +string[] attendees
    }

    User "1" -- "*" VirtualCard : manages
    User "1" -- "*" Expense : submits
    User "1" -- "*" CorporateEvent : hosts
    Expense "*" -- "1" CorporateEvent : associated
```

---

## 7. System Workflows & UML
### 7.1 Sequence Diagram: Intelligent Spend Approval
```mermaid
sequenceDiagram
    participant E as Employee
    participant AI as Sojourn AI
    participant PM as Policy Manager
    participant FM as Finance Manager

    E->>AI: Upload Riad Receipt
    AI->>AI: Extract Data (Merchant: Riad Ennakhil, Amount: 1200 MAD)
    AI->>PM: Validate vs Company Policy
    PM-->>AI: Policy Check: PASSED (Under 1500 MAD limit)
    AI->>FM: Notify of New Expense
    FM-->>AI: Auto-Approved (Threshold: <2000 MAD)
    AI->>E: Notified: "Reimbursement Initiated"
```

---

## 8. AI Integration & Prompt Engineering
### 8.1 Model Selection
- **Gemini 3.1 Pro:** Used for complex, multi-day itinerary generation where logical consistency and route optimization are paramount.
- **Gemini 2.5 Flash:** Used for real-time receipt parsing and "Sojourn Chat" assistance due to its low latency and high accuracy in OCR.

### 8.2 Prompt Patterns
We use **Structured Output** patterns. Every prompt includes a JSON Schema to ensure the AI returns data that perfectly fits our `types.ts` definitions.

---

## 9. Fintech & Sojourn Pay
V2 introduces a simulated fintech stack:
- **Policy-Powered Cards:** Cards can be locked to specific merchant categories (e.g., "Airlines" and "Hotels").
- **Real-Time Freezing:** Admins can freeze any employee card instantly via the `AdminDashboard`.

---

## 10. Sustainability & Eco-Sojourn
The platform calculates the carbon footprint of every trip:
- **Flights:** Based on distance between Moroccan hubs (CMN, RAK, AGA).
- **Transport:** Prioritizes **Al Boraq** (high-speed rail) as the low-carbon alternative to domestic flights.
- **Reporting:** Provides companies with a "Monthly ESG Report" on travel emissions.

---

## 11. Corporate Event Hub
Designed for the "retreat culture" in Morocco:
- **Venue Discovery:** Curated list of Riads and Desert Camps capable of hosting 20+ people.
- **RSVP Management:** Integrated within the app, allowing attendees to select their meal preferences and arrival times.

---

## 12. VAT Recovery & TVA Automator
Morocco has unique VAT (TVA) structures:
- **10%:** Standard for hotels, restaurants, and tourism services.
- **20%:** Standard for general business services and car rentals.
The **TVA Automator** identifies these rates on receipts and categorizes them for the DGI (Direction Générale des Impôts) filing.

---

## 13. Security, RBAC & Compliance
### 13.1 RBAC Definition
- **User:** Can plan, view, and record their own expenses.
- **Finance Manager:** Can view all company expenses, manage virtual cards, and export tax reports.
- **Artisan:** Can manage their Bazaar stall and products.

### 13.2 "Default Deny" Rules
Our Firestore rules are set to `allow read, write: if false` at the root, with explicit permissions added only where ownership or roles are verified.

---

## 14. Performance & Scalability
- **Bundle Optimization:** Manual chunking in `vite.config.ts` separates `react-leaflet` and `recharts` into vendor chunks to keep the initial load under 500kb.
- **Asset Strategy:** All images use `SmartImage` with `loading="lazy"` and `srcset` for mobile/desktop parity.

---

## 15. UI/UX Design Systems
- **Color Theory:**
  - `Majorelle Blue (#6150dc)`: Trust, Innovation.
  - `Terracotta (#E2725B)`: Earth, Moroccan Heritage.
- **Typography:** 'Be Vietnam Pro' is used throughout for its geometric readability and modern aesthetic.

---

## 16. Testing & Quality Assurance
- **Unit Testing:** 100% coverage on `travelPolicyService.ts` and `ocrService.ts`.
- **Integration Testing:** Mocking Firebase Auth and Firestore for `useRoadmap` hook tests.
- **Visual Testing:** Playwright is used to capture snapshots of the `ItineraryGenerator` across 10 different device profiles.

---

## 17. Deployment & CI/CD
Our CI/CD pipeline on GitHub Actions:
1. **Linting:** `tsc --noEmit` and ESLint check.
2. **Testing:** `npm test` (Vitest).
3. **Build:** `npm run build`.
4. **Deploy:** Automated push to Render with environment variable injection.

---

## 18. Internationalization & Localization
The app is built to support:
- **Languages:** English (primary), French (secondary), and Arabic (RTL support planned for V3).
- **Currencies:** MAD (default), USD, EUR with real-time conversion.

---

## 19. Future Roadmap
- **Blockchain Escrow:** Smart contracts for Artisan Bazaar purchases to ensure buyer protection.
- **Voice Concierge:** AI voice assistant trained on local Moroccan dialects (Darija).

---

## 20. Conclusion
The Morocco Sojourn architecture is a masterclass in modern full-stack development. By combining the speed of Vite, the power of React 19, and the intelligence of Gemini AI, we have created a platform that is not just a travel app, but a foundational tool for the future of Moroccan business and tourism.
