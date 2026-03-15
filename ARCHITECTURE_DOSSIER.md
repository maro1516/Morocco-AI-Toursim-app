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
9. [Fintech & Sojourn Pay (New)](#9-fintech--sojourn-pay)
10. [Sustainability & Eco-Sojourn (New)](#10-sustainability--eco-sojourn)
11. [Corporate Event Hub (New)](#11-corporate-event-hub)
12. [VAT Recovery & TVA Automator (New)](#12-vat-recovery--tva-automator)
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
Morocco Sojourn V2 transitions from a travel guide to a **Business Travel & Spend Management (T&E) powerhouse**, inspired by industry leaders like Perk.com. It combines AI-driven itinerary planning with integrated fintech solutions, carbon footprint tracking, and corporate event management, all optimized for the Moroccan market.

---

## 2. Project Vision & Objectives
### 2.1 Vision
To eradicate "shadow work" in Moroccan business travel through seamless automation and intelligent spend control.

### 2.2 V2 Strategic Objectives
- **Financial Empowerment:** Issue virtual/physical cards with built-in policy controls.
- **Sustainability:** Real-time carbon emission calculation for every trip component.
- **Event Orchestration:** Manage large-scale corporate retreats in Riads and desert camps with centralized invoicing.
- **Tax Optimization:** Automate Moroccan TVA (VAT) extraction and recovery workflows.

---

## 3. Technical Stack Deep Dive
*(No changes from V1, but increased reliance on Recharts for financial dashboards)*

---

## 4. Infrastructure & Cloud Architecture
*(V2 adds a dedicated Fintech Middleware layer for card issuing simulations)*

---

## 5. Component Architecture (Atomic Design)
*(V2 adds Spend-specific organisms)*
- `VirtualCard.tsx`: Interactive card management molecule.
- `CarbonCounter.tsx`: Sustainability metrics atom.
- `EventPortal.tsx`: Corporate-grade dashboard organism.

---

## 6. Data Model & Schema (V2 Expanded)
The schema is expanded to support fintech and sustainability entities.

```mermaid
classDiagram
    class User {
        +string id
        +string role
        +string companyId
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
        +number tvaAmount
        +boolean isCompliant
        +string carbonFootprint
    }

    class CorporateEvent {
        +string id
        +string title
        +string budget
        +string[] attendees
        +string venueId
    }

    User "1" -- "*" VirtualCard : holds
    User "1" -- "*" Expense : records
    User "1" -- "*" CorporateEvent : manages
    Expense "*" -- "1" CorporateEvent : linked to
```

---

## 7. System Workflows & UML
### 7.1 Automated Expense & TVA Recovery
```mermaid
sequenceDiagram
    participant E as Employee
    participant A as Sojourn AI
    participant F as Finance Manager
    participant T as TVA Automator

    E->>A: Upload Receipt (e.g., Riad stay)
    A->>A: Parse OCR + Extract TVA (20% or 10%)
    A->>T: Log for recovery claim
    A->>F: Notify Compliance Score (98%)
    F->>F: Auto-Approve (per policy)
```

---

## 8. AI Integration & Prompt Engineering
V2 utilizes `gemini-3.1-pro-preview` for **Logistics Optimization** (finding the cheapest and lowest-carbon routes) and `gemini-2.5-flash-image` for high-speed receipt reconciliation.

---

## 9. Fintech & Sojourn Pay
- **Virtual Cards:** Instant issuance for trip-specific budgets.
- **Policy Enforcement:** Real-time blocking of non-compliant merchants (e.g., blocking bars if policy forbids it).
- **Cashback:** Integrated 1% "Sojourn Rewards" on Moroccan-partnered Riads.

---

## 10. Sustainability & Eco-Sojourn
- **Carbon Tracking:** Estimates CO2 for flights (CMN/RAK), train travel (Al Boraq), and car rentals.
- **Offsets:** Integration with Moroccan reforestation projects in the Atlas Mountains.

---

## 11. Corporate Event Hub
- **Group Booking:** Simplified RSVP and booking for desert retreats and city summits.
- **Centralized Invoicing:** One master bill for the entire company, avoiding individual reimbursements.

---

## 12. VAT Recovery & TVA Automator
- **Moroccan Context:** Specific logic for the 10% (tourism) vs 20% (general) VAT rates in Morocco.
- **Export Ready:** Generates DGI-compliant reports for Moroccan tax filings.

---

## 13. Security, RBAC & Compliance
V2 introduces the **"Finance Manager"** role with access to company-wide spend dashboards and card control panels.

---

## 14-18. Operations, Design, and Testing
*(Updated to include Fintech testing: simulating card transactions and policy failures)*

---

## 19. Future Roadmap
- **V3.0:** Full integration with Moroccan bank APIs (CIH, BMCE).
- **V3.0:** AI Travel Assistant with Voice Recognition in Darija.

---

## 20. Conclusion
Morocco Sojourn V2 is the ultimate "Perk for Morocco," bridging the gap between local travel charm and global enterprise efficiency.
