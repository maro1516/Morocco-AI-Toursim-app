
import React from 'react';
import { UMLVisualizer } from './UMLVisualizer';
import { motion } from 'framer-motion';
import { Share2, Database, Layout, ShieldCheck } from 'lucide-react';

export const ArchitectureView: React.FC = () => {
  const diagrams = [
    {
      title: "Data Model (Class Diagram)",
      description: "Illustrates the relationships between core entities: Users, Itineraries, Bookings, and Expenses.",
      chart: `
classDiagram
    class User {
        +string id
        +string email
        +string name
        +string role
        +string avatar
        +string[] favorites
    }

    class SavedItinerary {
        +string id
        +string userId
        +string title
        +string summary
        +string createdAt
        +string style
    }

    class Booking {
        +string id
        +string userId
        +string type
        +string itemName
        +number amount
        +string status
    }

    class Expense {
        +string id
        +string userId
        +number amount
        +string category
        +string status
    }

    User "1" -- "*" SavedItinerary : owns
    User "1" -- "*" Booking : makes
    User "1" -- "*" Expense : records
      `
    },
    {
      title: "AI Itinerary Generation (Sequence Diagram)",
      description: "The flow of data from user input to Gemini AI and final storage in Firestore.",
      chart: `
sequenceDiagram
    participant User as User (UI)
    participant App as App Component
    participant Gemini as Gemini Service
    participant AI as Google Gemini API
    participant Firestore as Firestore Service
    participant DB as Cloud Firestore

    User->>App: Clicks "Generate My Itinerary"
    App->>Gemini: generateItinerary(prefs)
    Gemini->>AI: Send Prompt (Context + Preferences)
    AI-->>Gemini: Return JSON Itinerary
    Gemini-->>App: Return Itinerary Object
    App->>User: Display Itinerary & Map
    
    User->>App: Clicks "Save Roadmap"
    App->>Firestore: saveItinerary(itinerary)
    Firestore->>DB: setDoc(itineraries/{id})
    DB-->>Firestore: Success
    Firestore-->>App: Success
    App->>User: Show "Saved to Dashboard"
      `
    },
    {
      title: "System Use Cases",
      description: "High-level interactions between different user roles and the system features.",
      chart: `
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

    Manager --> UC8(Approve Expenses)
    Manager --> UC9(View Team Bookings)

    subgraph System
        UC1
        UC2
        UC3
        UC4
        UC5
        UC6
        UC8
        UC9
    end
      `
    },
    {
      title: "Component Architecture",
      description: "The full-stack structure of Morocco Sojourn.",
      chart: `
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
        Firebase[Firebase Auth/Firestore]
        Gemini[Google Gemini AI]
        Leaflet[OpenStreetMap/Leaflet]
    end

    React <--> State
    State <--> Services
    Services <--> Firebase
    Services <--> Gemini
    Express <--> ViteMid
    ViteMid <--> React
      `
    }
  ];

  return (
    <div className="max-w-6xl mx-auto py-12 px-4">
      <div className="text-center mb-12">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gold/10 text-gold rounded-2xl text-xs font-bold uppercase tracking-widest mb-4"
        >
          <Share2 className="w-4 h-4" /> System Architecture
        </motion.div>
        <h2 className="text-4xl font-bold font-serif mb-4 text-slate-900">Technical Blueprint</h2>
        <p className="text-slate-600 max-w-2xl mx-auto">
          Visualizing the core logic, data structures, and service integrations that power the Morocco Sojourn AI travel platform.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900">Firestore</h4>
            <p className="text-xs text-slate-500">Real-time NoSQL</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center">
            <Layout className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900">React 19</h4>
            <p className="text-xs text-slate-500">Modern SPA</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900">Security</h4>
            <p className="text-xs text-slate-500">RBAC & Validation</p>
          </div>
        </div>
      </div>

      <div className="space-y-12">
        {diagrams.map((d, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <UMLVisualizer 
              title={d.title}
              description={d.description}
              chart={d.chart}
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
};
