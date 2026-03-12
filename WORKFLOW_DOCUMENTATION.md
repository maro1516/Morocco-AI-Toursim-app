# Morocco Sojourn - Workflow & Clickable Elements Documentation

This document outlines the core workflows and interactive elements of the Morocco Sojourn application. This is intended to facilitate scaling to **Quotient AI** for production readiness across all pages.

## 1. Core Navigation Workflow
The application uses a tab-based navigation system managed in `App.tsx`.

### Clickable Elements:
- **Logo/Brand Name**: Resets to 'home' tab.
- **Navigation Links (Desktop)**: 
  - `Home`: `setTab('home')`
  - `Roadmap`: `setTab('roadmap')`
  - `Trip Planner`: `setTab('planner')`
  - `The Bazaar`: `setTab('bazaar')`
  - `Dashboard`: `setTab('dashboard')` (Requires Auth)
- **User Action Buttons**:
  - `Login/Register`: Opens `AuthModal`.
  - `Profile Icon`: Toggles user menu.
  - `Logout`: Calls `handleLogout` (Sign out from Firebase + Local Storage cleanup).
- **Mobile Menu Toggle**: Toggles sidebar visibility on small screens.

---

## 2. AI Itinerary Generation Workflow
Located in `components/ItineraryGenerator.tsx`.

### Clickable Elements:
- **Duration Slider**: Adjusts `duration` state (1-14 days).
- **Budget Buttons**: Selects `budget` ('backpacker', 'moderate', 'luxury').
- **Travel Style Buttons**: Selects `style` (8 options including new 'history', 'art', 'coastal', 'culinary').
- **Interest Tags**: Toggles interests in `selectedInterests` array.
- **Roadmap Toggle**: Toggles `includeRoadmap` to prioritize cities in the user's roadmap.
- **Generate Button**: Triggers `handleGenerate` which calls `geminiService.generateItinerary`.
- **Save Button**: (Post-generation) Saves itinerary to Firestore via `firestoreService.saveItinerary`.
- **Email Button**: (Post-generation) Logs an audit event for emailing the itinerary.
- **Map Markers**: Interactive Leaflet markers showing daily locations.

---

## 3. User Dashboard & Management
Located in `components/Dashboard.tsx`.

### Clickable Elements:
- **Sub-tab Switchers**:
  - `Overview`: General stats and AI insights.
  - `Itineraries`: List of saved trips.
  - `Bookings`: List of confirmed reservations.
  - `Preferences`: User settings and favorites.
- **Action Buttons**:
  - `Explore More`: Navigates to relevant sections.
  - `View Details`: Opens detailed view of a saved itinerary or booking.

---

## 4. Authentication Workflow
Located in `components/AuthModal.tsx`.

### Clickable Elements:
- **Provider Buttons**: Google, Apple, Microsoft, Yahoo OAuth.
- **Auth Mode Toggle**: Switch between "Sign In" and "Create Account".
- **Form Submit**: Executes `handleEmailAuth`.

---

## 5. Scaling to Quotient AI (Production Readiness)
To ensure all pages are production-ready for Quotient AI, follow these implementation standards:

### Standards:
1. **Unique IDs**: Every clickable element MUST have a unique `id` attribute for automated testing and tracking.
2. **Loading States**: Every async action (API call, Firestore write) MUST have a corresponding loading state (spinner/skeleton).
3. **Error Boundaries**: Wrap major sections in Error Boundaries to prevent app-wide crashes.
4. **Audit Logging**: All critical user actions (Save, Delete, Role Change) MUST be logged via `storageService.saveAuditLog` (synced to Firestore).
5. **Responsive Design**: Use Tailwind's responsive prefixes (`sm:`, `md:`, `lg:`) for all layout components.
6. **Accessibility**: Ensure `aria-label` is present on icon-only buttons.

### Implementation Checklist for New Pages:
- [ ] Define data model in `firebase-blueprint.json`.
- [ ] Add security rules in `firestore.rules`.
- [ ] Implement real-time listeners in `firestoreService.ts`.
- [ ] Add audit logging for all mutations.
- [ ] Verify responsive behavior on mobile/tablet/desktop.
- [ ] Add unique IDs to all interactive elements.
