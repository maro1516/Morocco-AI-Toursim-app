# Morocco Sojourn - UML Diagrams & Documentation

This document provides a comprehensive overview of the application's architecture and data flow using UML diagrams rendered with Mermaid.js.

## 1. Class Diagram (Data Models)
This diagram illustrates the relationships between the core entities in the system, reflecting the structure defined in `types.ts` and the Supabase schema.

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

    class ItineraryItem {
        +number day
        +string location
        +string[] activities
        +string tips
        +string commuteTime
        +string commuteFees
        +Coordinates coordinates
        +Place hotel
        +Place monument
        +Place bar
    }

    class Booking {
        +string id
        +string userId
        +string type
        +string itemName
        +string date
        +number amount
        +string status
        +string customerName
    }

    class Expense {
        +string id
        +string userId
        +number amount
        +string currency
        +string category
        +string date
        +string merchant
        +string status
        +boolean isCompliant
    }

    User "1" -- "*" SavedItinerary : owns
    User "1" -- "*" Booking : makes
    User "1" -- "*" Expense : records
    SavedItinerary "1" -- "*" ItineraryItem : contains
```

---

## 2. Sequence Diagram (AI Itinerary Generation)
This diagram shows the flow of data when a user generates and saves a new itinerary.

```mermaid
sequenceDiagram
    participant User as User (UI)
    participant App as App Component
    participant Gemini as Gemini Service
    participant AI as Google Gemini API
    participant Supabase as Supabase Service
    participant DB as Supabase PostgreSQL

    User->>App: Clicks "Generate My Itinerary"
    App->>Gemini: generateItinerary(prefs)
    Gemini->>AI: Send Prompt (Context + Preferences)
    AI-->>Gemini: Return JSON Itinerary
    Gemini-->>App: Return Itinerary Object
    App->>User: Display Itinerary & Map
    
    User->>App: Clicks "Save Roadmap"
    App->>Supabase: saveItinerary(itinerary)
    Supabase->>DB: upsert(itineraries)
    DB-->>Supabase: Success
    Supabase-->>App: Success
    App->>User: Show "Saved to Dashboard"
```

---

## 3. Use Case Diagram
This diagram defines the high-level interactions between different user roles and the system.

```mermaid
graph TD
    User((Traveler))
    Admin((Admin))
    Manager((Manager))

    User --> UC1(Generate AI Itinerary)
    User --> UC2(Save/View Itineraries)
    User --> UC3(Manage Bookings)
    User --> UC4(Record Expenses)

    Admin --> UC5(Audit Logs)
    Admin --> UC6(Manage All Users)
    Admin --> UC7(System Configuration)

    Manager --> UC8(Approve Expenses)
    Manager --> UC9(View Team Bookings)

    subgraph System
        UC1
        UC2
        UC3
        UC4
        UC5
        UC6
        UC7
        UC8
        UC9
    end
```

---

## 4. Component Architecture Diagram
This diagram shows the high-level architecture of the full-stack application.

```mermaid
graph LR
    subgraph Client (Browser)
        React[React UI]
        Services[Services Layer]
        State[React State/Hooks]
    end

    subgraph Server (Node.js)
        Express[Express Server]
        ViteMid[Vite Middleware]
    end

    subgraph External
        Supabase[Supabase Auth/PostgreSQL]
        Gemini[Google Gemini AI]
        Leaflet[OpenStreetMap/Leaflet]
    end

    React <--> State
    State <--> Services
    Services <--> Supabase
    Services <--> Gemini
    Express <--> ViteMid
    ViteMid <--> React
```

---

## 5. Documentation of Components

### Frontend (React)
- **App.tsx**: The central hub managing navigation, global state, and real-time Supabase subscriptions.
- **ItineraryGenerator.tsx**: Handles complex user input and coordinates with the AI service.
- **Dashboard.tsx**: Provides a multi-tab view for user data management.

### Services Layer
- **dataService.ts**: Encapsulates all Supabase logic, including real-time listeners and error handling.
- **geminiService.ts**: Manages AI prompts and structured JSON responses from Google Gemini.
- **storageService.ts**: Handles local persistence and audit logging.

### Backend (Express)
- **server.ts**: Serves the application and integrates Vite for a seamless development experience.

### Security (Supabase RLS)
- **Row Level Security (RLS)**: Implements the "Default Deny" policy with strict domain validation and size limits on all user-submitted data via Postgres policies.
