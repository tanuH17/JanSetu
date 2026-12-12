# JanSetu – Smart Public Service & Constituency Management Platform

**Connecting Citizens, Representatives, and Public Services.**

JanSetu is a civic-service web platform built with React, Vite, Tailwind CSS, Leaflet, and Supabase. It enables citizens to report localized civic issues with exact map coordinates and photo evidence, rally community support through unique upvotes, participate in constituency polls, and track public development projects, while giving elected representatives and department officials role-scoped workflows to triage, assign, and resolve grievances.

> **Project Notice:** JanSetu is an independent academic/civic-service project under active development. It is not an official government portal and is not connected to live municipal or government responder systems.

---

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. Technology Stack](#2-technology-stack)
- [3. Features and Modules](#3-features-and-modules)
- [4. Project Architecture](#4-project-architecture)
- [5. Database and Supabase Setup](#5-database-and-supabase-setup)
- [6. Installation and Local Development](#6-installation-and-local-development)
- [7. Mobile Testing and Network Access](#7-mobile-testing-and-network-access)
- [8. Deployment](#8-deployment)
- [9. Security and Privacy](#9-security-and-privacy)
- [10. Future Enhancements](#10-future-enhancements)
- [11. Contributors and Project Information](#11-contributors-and-project-information)

---

## 1. Project Overview

### Problem Statement
Citizens often lack a transparent, unified channel to report neighborhood infrastructure issues, verify exact problem locations, see how many residents share the same concern, and track whether elected representatives or municipal departments have taken action. Conversely, representatives and departments struggle to prioritize high-impact local issues, coordinate field workers, and communicate sanctioned public works clearly.

### Project Objectives
- Provide a clean, responsive digital interface for citizens to lodge, geocode, and track public grievances.
- Prioritize active complaints transparently based on unique citizen support counts rather than manual guesswork or density overlays.
- Enable elected representatives to monitor constituency trends, route complaints to departments, publish announcements, and run community polls.
- Equip department officials with task assignment, worker progress tracking, and resolution verification workflows.
- Enforce strict data isolation and role-based permissions at the database layer using PostgreSQL Row Level Security (RLS).

### Proposed Solution & Key Benefits
- **Exact Pin-Based Grievance Reporting:** Citizens select addresses via autocomplete, browser GPS, or a draggable Leaflet map pin, and attach up to 5 photos/videos via mobile camera or gallery.
- **Support-Driven Prioritization:** One-citizen-one-vote support records dynamically recalculate complaint priority (`low`, `medium`, `high`, `urgent`) using configurable database thresholds.
- **Role-Scoped Governance Dashboards:** Dedicated portals for Citizens, Elected Representatives, Department Officials, and System Administrators backed by Supabase Auth and PostgreSQL triggers.
- **Public Transparency:** Live citizen bulletin marquee, interactive constituency issue maps (with resolved issues clearly marked in green), and public photo galleries for sanctioned development projects.

### Intended Users
| Role | Primary Responsibilities |
| :--- | :--- |
| **Citizen** (`citizen`) | Lodge complaints with location & photos, support community issues, vote in constituency polls, view sanctioned projects/schemes, and rate resolved complaints. |
| **Elected Representative** (`representative`) | Monitor constituency complaints, route tickets to departments, publish official announcements, create polls, and register public projects. |
| **Department Official** (`department_official`) | Review department-assigned complaints, assign/reassign tasks to field workers/managers, track progress, upload resolution proof, and mark issues resolved. |
| **System Administrator** (`admin`) | Cross-department platform oversight, audit metrics, and configuration management. |

---

## 2. Technology Stack

All versions below are verified from `client/package.json` and `package.json`:

| Layer | Technology / Library | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `^19.2.8` | Component-based UI |
| **Build Tool** | Vite | `^8.3.0` | Dev server, HMR, and production bundling |
| **Routing** | React Router DOM | `^7.18.4` | SPA routing and role-protected route guards |
| **Styling** | Tailwind CSS & `@tailwindcss/vite` | `^4.3.3` | Responsive utility-first UI styling |
| **Icons** | Lucide React | `^1.62.0` | UI iconography |
| **Mapping** | Leaflet (`leaflet`, `react-leaflet`) | `^1.9.4` / `^5.0.0` | Interactive pin maps, draggable location picker, OpenStreetMap tiles |
| **Geocoding** | OpenStreetMap Nominatim API | — | Location search autocomplete & reverse geocoding (client-side fetch) |
| **Backend / BaaS** | Supabase (`@supabase/supabase-js`) | `^2.118.0` | Authentication, PostgreSQL database, RPCs, triggers, and Storage |
| **Mobile Wrapper** | Capacitor (`client/capacitor.config.json`) | — | Android project configuration (`com.jansetu.app`, `webDir: dist`) |
| **Linting** | ESLint (`eslint` + React Hooks/Refresh plugins) | `^10.10.0` | Static code quality checks |

> **Note on `server/`:** The `server/` directory is a legacy Express/Mongoose stub retained from early scaffolding. It is **not** used by the current application—do not start it. All authentication, database queries, and file storage are handled through Supabase.

---

## 3. Features and Modules

### Authentication and User Management
- **Multi-Role Sign-In & Registration:** Citizen self-registration (`/citizen/sign-up`) and role-specific/unified sign-in portals (`/sign-in`, `/citizen/sign-in`, `/representative/sign-in`, `/department/sign-in`, `/admin/sign-in`).
- **Session & Recovery Flows:** Email confirmation callback (`/auth/callback`), email verification notice (`/verify-email`), forgot password (`/forgot-password`), and password reset (`/reset-password`).
- **Route Guards:** `GuestRoute.jsx` waits for profile resolution before redirecting authenticated users to their role dashboard; `ProtectedRoute.jsx` enforces `allowedRoles` and routes unauthorized users to `/unauthorized`. Choosing a sign-in tab never grants a role—authorization is strictly read from `public.profiles.role`.
- **Profile Management:** Dedicated profile pages per role for updating personal details, uploading avatars (`AvatarUploader.jsx`), changing passwords (`ChangePasswordForm.jsx`), managing notification preferences (`NotificationPreferencesForm.jsx`), and requesting account deactivation (`AccountDeactivationModal.jsx`).

### Citizen Dashboard
- **Lodge a Complaint:** Accessible from the Citizen Dashboard via `LodgeComplaintModal.jsx` with a top page header, back-navigation arrow, and unsaved-changes confirmation guard.
- **Personal & Community Tracking:** View personal submitted grievances, browse ward/district complaints via `public_complaint_feed` sorted by citizen support count, and inspect full timelines and media in `ComplaintDetailsModal.jsx`.
- **Community Upvoting:** Toggle support (add or remove vote) on community issues; counts and dynamic priorities update immediately.
- **Citizen Engagement:** Live constituency bulletin marquee (`CitizenInformationMarquee.jsx`), national & local schemes directory (`SchemesModal.jsx`), interactive polls (`SurveyPollWidget.jsx`), emergency contact reference (`EmergencyAssistanceModal.jsx`), and post-resolution ratings (`ComplaintFeedbackModal.jsx`).

### Complaint Management
- **Structured Intake:** Title, department category (auto-mapped to `PWD`, `WATER`, `MUNICIPAL`, `POWER`, `HEALTH`, `EDUCATION`, or general), urgent public safety hazard flag, district, constituency, and detailed description.
- **Google Maps-Style Location Picker:**
  - Address search with debounced OpenStreetMap Nominatim autocomplete suggestions.
  - Browser GPS detection (`Use Current Location`) with automatic reverse geocoding.
  - Interactive Leaflet map preview with click-to-place and draggable marker adjustment.
  - Explicit coordinate (`latitude`, `longitude`) and address (`formatted_address`, `landmark`) validation before submission.
- **Camera & Gallery Photo Uploads:** Two dedicated options (**Capture Photo** using device camera `capture="environment"` and **Choose from Gallery** multi-select) supporting up to 5 images/videos (`JPG`, `PNG`, `WEBP`, `MP4`, `WEBM`, up to 20 MB each) stored in Supabase Storage (`complaint-attachments`) with paths saved in `complaints.media_paths` and `complaints.attachment_url`.
- **Support-Based Priority Calculation:**
  - Uniqueness enforced by `CONSTRAINT uq_complaint_citizen_upvote UNIQUE (complaint_id, citizen_id)` on `public.complaint_upvotes`.
  - Priority is calculated on the backend by `recalculate_complaint_priority()` using configurable thresholds from `public.priority_config` (default: `low`: 0–2, `medium`: 3–9, `high`: 10–24, `urgent`: 25+ unique citizen supports), mirrored in `client/src/lib/constants.js`.
  - Complaint `status` (`submitted`, `under_review`, `assigned`, `in_progress`, `resolved`, `rejected`) is tracked independently from `priority`.

### Interactive Mapping
- **Individual Location Pins Only:** `ConstituencyHeatmap.jsx` renders every geocoded complaint as an individual interactive Leaflet pin (all density heatmap layers, `leaflet.heat`, intensity gradients, and heatmap toggles have been removed).
- **Clear Visual Legend:** Resolved issues always render in **green (`#10b981`)** with a checkmark (`✓`); active issues are color-coded by dynamic priority (Urgent: Rose, High: Orange, Medium: Amber, Low: Slate).
- **Overlapping Pin Handling & Filtering:** Complaints sharing identical coordinates receive a small deterministic spiral offset so every ticket remains clickable. Users can filter by resolution state (`All`, `Active Only`, `Resolved Only`), category, priority, status, and date range.

### Representative Dashboard
- **Constituency Oversight:** View and filter all complaints in the representative's assigned constituency sorted by citizen support count, review top-supported issues, and inspect citizen feedback (`ConstituencyFeedbackSection.jsx`).
- **Triage & Routing:** Update complaint status and assign tickets to municipal departments (`UpdateComplaintModal.jsx`).
- **Constituent Engagement:** Publish pinned or general announcements (`CreateAnnouncementModal.jsx`), create polls with expiration dates and optional hidden results until voted (`CreateSurveyModal.jsx`), close polls manually, and register public projects (`CreateProjectModal.jsx`).

### Department Official & Admin Dashboards
- **Department Task Queue:** View department-assigned complaints sorted by support count, filter by status/priority/search, and monitor territorial pins on the map.
- **Worker & Manager Assignment Workflow:** Forward/assign tickets to department managers, engineers, supervisors, or workers (`AssignWorkerModal.jsx`), track assignment history in `complaint_assignments`, log progress percentages (`0–100%`) and field notes (`UpdateProgressModal.jsx`), and mark verified work as `resolved` with completion evidence.
- **Admin Dashboard (`/admin/dashboard`):** Cross-department KPI summary, department operational breakdown, and complaint audit table.

### Projects and Government Schemes
- **Sanctioned Project Media:** Authorized representatives and department officials can attach up to 5 project photos/videos when registering a project and set `sanction_status` (`sanctioned`, `in_progress`, `completed`, `proposed`).
- **Public Visibility:** Approved/sanctioned project photos are publicly visible to citizens and landing-page visitors across `CitizenDashboard.jsx`, `CitizenInformationMarquee.jsx`, `MarqueeItemModal.jsx`, and `ProjectDetailsModal.jsx` (showing name, description, location, sanction status, budget, and dates).
- **Government Schemes:** `SchemesModal.jsx` provides a searchable directory of central welfare schemes by category.

### Notifications and Escalations
- **Implemented:** In-app notification bell (`NotificationBell.jsx`) reading from `public.notifications`, with mark-as-read and delete controls. PostgreSQL triggers automatically generate notifications on complaint submission, complaint status/notes updates, department assignment, and worker task assignment.
- **Not Yet Implemented:** Automated time-based/SLA escalation cron jobs and external SMS/push/email dispatch for complaint status updates (only Supabase Auth emails are currently sent).

---

## 4. Project Architecture

```text
JanSetu/
├── .env.example                          # Root reference environment variables
├── package.json                          # Root dependency stub (leaflet)
├── README.md                             # Project documentation
├── client/                               # Active React + Vite frontend
│   ├── .env.example                      # Frontend environment template
│   ├── capacitor.config.json             # Capacitor Android configuration
│   ├── eslint.config.js                  # ESLint configuration
│   ├── index.html                        # SPA entry HTML
│   ├── package.json                      # Frontend dependencies & scripts
│   ├── vite.config.js                    # Vite + Tailwind plugin config
│   ├── android/                          # Capacitor Android native project
│   ├── scripts/
│   │   └── fix-capacitor-android-permissions.ps1
│   └── src/
│       ├── App.jsx                       # Router & role-based route setup
│       ├── main.jsx                      # React root mount
│       ├── index.css                     # Tailwind CSS + marquee animations
│       ├── context/
│       │   └── AuthContext.jsx           # Supabase session, profile & auth actions
│       ├── routes/
│       │   ├── GuestRoute.jsx            # Redirects authenticated users by role
│       │   └── ProtectedRoute.jsx        # Enforces allowedRoles per route
│       ├── lib/
│       │   ├── authErrors.js             # User-friendly auth error mapping
│       │   ├── constants.js              # Roles, statuses, jurisdictions, priority thresholds
│       │   ├── media.js                  # Media validation, private upload, public/signed URLs
│       │   ├── supabase.js               # Supabase browser client initialization
│       │   └── validation.js             # Input & password validation helpers
│       ├── components/
│       │   ├── analytics/                # ConstituencyHeatmap.jsx (pin map), AnalyticsReportsCard.jsx
│       │   ├── announcements/            # CreateAnnouncementModal.jsx
│       │   ├── auth/                     # AuthCard.jsx, PasswordInput.jsx, SignInForm.jsx
│       │   ├── common/                   # Navbar, Footer, CitizenInformationMarquee, MarqueeItemModal, SchemesModal, etc.
│       │   ├── complaints/               # LodgeComplaintModal, ComplaintDetailsModal, UpdateComplaintModal, ComplaintFeedbackModal
│       │   ├── department/               # AssignWorkerModal, UpdateProgressModal
│       │   ├── emergency/                # EmergencyAssistanceModal
│       │   ├── layout/                   # PublicLayout, DashboardLayout
│       │   ├── notifications/            # NotificationBell
│       │   ├── profile/                  # AvatarUploader, ChangePasswordForm, NotificationPreferencesForm, AccountDeactivationModal
│       │   ├── projects/                 # CreateProjectModal, ProjectDetailsModal
│       │   ├── representative/           # ConstituencyFeedbackSection
│       │   └── surveys/                  # SurveyPollWidget, CreateSurveyModal
│       └── pages/
│           ├── admin/                    # AdminDashboard.jsx
│           ├── auth/                     # Sign-in, Sign-up, Callback, Verify, Reset pages
│           ├── citizen/                  # CitizenDashboard.jsx, CitizenProfilePage.jsx
│           ├── department/               # DepartmentDashboard.jsx, DepartmentProfilePage.jsx
│           ├── public/                   # LandingPage, About, Contact, PrivacyPolicy, Terms
│           └── representative/           # RepresentativeDashboard.jsx, RepresentativeProfilePage.jsx
├── server/                               # Legacy Express/Mongoose stub (unused)
└── supabase/
    ├── migrations/                       # Ordered PostgreSQL & RLS migrations (11 files)
    ├── provision_admin_accounts.sql      # Example script for elevated account provisioning
    ├── seed.sql                          # Optional department reference seed data
    └── storage_setup.sql                 # Legacy storage reference (superseded by migrations)
```

---

## 5. Database and Supabase Setup

### Environment Variables
Create `client/.env.local` from `client/.env.example`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key-here
VITE_APP_NAME=JanSetu
VITE_APP_ENV=development
```

> **Security Rule:** Only use the public `anon` key in frontend environment variables. Never place a `service_role` key or database password in `client/`.

### Core Database Tables & Views
| Table / View | Purpose & Key Relationships |
| :--- | :--- |
| `public.profiles` | User profile, `role` (`citizen`, `representative`, `department_official`, `admin`), jurisdiction (`state`, `district`, `constituency`), and `department_id`. |
| `public.departments` | Civic department reference table (`PWD`, `WATER`, `MUNICIPAL`, `POWER`, `HEALTH`, `EDUCATION`). |
| `public.role_assignments` | Protected audit/provisioning table for elevated role assignments. |
| `public.complaints` | Citizen grievances with `citizen_id`, `department_id`, `assigned_official_id`, `latitude`, `longitude`, `formatted_address`, `landmark`, `media_paths`, `support_count`, `priority`, and `status`. |
| `public.complaint_upvotes` | Unique citizen support records (`UNIQUE (complaint_id, citizen_id)`) triggering priority recalculation. |
| `public.complaint_status_history` | Append-only trigger-maintained audit log of complaint submissions, status changes, assignments, and priority updates. |
| `public.complaint_assignments` | Department-to-worker/manager assignment history, progress percentages (`0–100`), instructions, and work notes. |
| `public.complaint_feedback` | 1–5 star ratings and comments submitted by citizens on their own resolved complaints (`UNIQUE (complaint_id)`). |
| `public.public_projects` | Infrastructure projects with `department_id`, `sanction_status`, `budget_inr`, `location_text`, `media_paths`, `project_image_url`, and dates. |
| `public.announcements` | Official notices authored by representatives/officials, readable publicly for the marquee. |
| `public.surveys` & `public.survey_votes` | Constituency polls with `expires_at`, `closed_at`, `hide_results_until_voted`, and atomic vote upsert via `cast_or_change_survey_vote`. |
| `public.notifications` | Trigger-populated user notifications (users can only mark read or delete their own rows). |
| `public.priority_config` | Configurable support-count thresholds (`low_min`, `medium_min`, `high_min`, `urgent_min`). |
| `public.public_complaint_feed` | Security-barrier view exposing non-sensitive complaint fields, coordinates, `support_count`, and media paths scoped by role/jurisdiction. |

### Storage Buckets & Policies
- `avatars` (**Private**): User-scoped `SELECT`/`INSERT`/`UPDATE`/`DELETE` restricted to folder `${auth.uid()}/...` (max 5 MB, JPG/PNG/WEBP).
- `complaint-attachments` (**Private**): Upload/delete restricted to uploader's UUID folder; `SELECT` allowed for uploader or authorized complaint viewers via `attachment_url`, `resolution_attachment_url`, or `media_paths` (max 20 MB, JPG/PNG/WEBP/MP4/WEBM).
- `project-media` (**Public Read / Official Write**): `SELECT` allowed for `anon` and `authenticated` when linked to a sanctioned project (`sanction_status IN ('sanctioned', 'in_progress', 'completed')`); `INSERT`/`UPDATE`/`DELETE` strictly restricted to `representative`, `department_official`, and `admin` (max 50 MB).

### Migration Execution Order
Run the migrations in `supabase/migrations/` in exact chronological order via the Supabase SQL Editor or Supabase CLI (`supabase db push`):

1. `20261027000001_initial_schema.sql`
2. `20261027000002_rls_hardening_role_assignments.sql`
3. `20261027000003_scope_future_module_policies.sql`
4. `20261111000001_complaint_tracking_and_rep_updates.sql`
5. `20261113000002_complete_jansetu_platform.sql`
6. `20261117000001_add_coordinates_and_multimedia.sql`
7. `20261117000002_workflow_audit_and_private_media.sql`
8. `20261118000001_fix_complaint_status_history_schema.sql`
9. `20261127000001_platform_upgrades_voting_assignment_polling.sql`
10. `20261211000001_map_location_media_and_support_priority.sql`
11. `20261212000001_complaint_feedback.sql`

> **Legacy Reference:** Do not run `supabase/storage_setup.sql`; bucket configuration and RLS policies are managed by the migrations above. Optionally run `supabase/seed.sql` for initial department rows, and customize `supabase/provision_admin_accounts.sql` before provisioning elevated accounts.

---

## 6. Installation and Local Development

### Prerequisites
- **Node.js** (v18+ or v20+ LTS recommended) and **npm**
- A **Supabase** project (free or paid tier)

### Setup Steps

1. **Clone the repository and navigate to the client directory:**
   ```bash
   git clone <your-repository-url>
   cd JanSetu/client
   ```

2. **Install frontend dependencies:**
   ```bash
   npm ci
   ```

3. **Configure environment variables:**
   ```powershell
   Copy-Item .env.example .env.local
   ```
   *(On macOS/Linux: `cp .env.example .env.local`)*  
   Open `client/.env.local` and set your `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

4. **Configure Supabase:**
   - Apply all 11 SQL migrations in `supabase/migrations/` in order.
   - In **Supabase Dashboard → Authentication → URL Configuration**, set Site URL to `http://localhost:5173` and add redirect URLs:
     - `http://localhost:5173/auth/callback`
     - `http://localhost:5173/reset-password`
   - In **Authentication → Providers → Email**, enable Email/Password sign-in.

5. **Start the local development server:**
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (typically `http://localhost:5173`).

6. **Run lint and production build checks:**
   ```bash
   npm run lint
   npm run build
   ```

---

## 7. Mobile Testing and Network Access

To test mobile-specific features (such as responsive layouts and camera capture on a physical phone) over the same Wi-Fi network, run the Vite dev server exposed to your local network.

> **Local Dev vs. Production:** Network-exposed Vite URLs (`http://<LAN-IP>:5173`) are strictly for local testing on your trusted Wi-Fi network and differ from your deployed HTTPS production domain. Note that some mobile browsers restrict `navigator.geolocation` or camera APIs on non-HTTPS origins; if prompted or blocked over `http://`, test over HTTPS (or via deployed preview/Capacitor build).

1. **Start Vite with network host binding from `JanSetu/client/`:**
   ```bash
   npm run dev -- --host 0.0.0.0
   ```

2. **Find your computer's local IPv4 address:**
   - **Windows (PowerShell/CMD):** Run `ipconfig` and look for `IPv4 Address` under your active Wi-Fi adapter (e.g., `192.168.1.24`).
   - **macOS/Linux:** Run `ifconfig` or `ip addr`.

3. **Open the URL on your phone:**
   Navigate to `http://<YOUR_IPV4_ADDRESS>:5173` in your phone's browser. Ensure Windows Defender Firewall (or local firewall) allows inbound TCP traffic on port `5173` for private networks.

4. **HMR, WebSockets, and Cache Troubleshooting:**
   - If Hot Module Replacement (HMR) fails to reconnect on mobile, verify both devices are on the same subnet without AP/client isolation enabled on the router.
   - If Supabase Auth redirects fail on the phone, temporarily add `http://<YOUR_IPV4_ADDRESS>:5173/auth/callback` to Supabase's Redirect URLs list (and remove it before production).
   - After switching branches or CSS changes, perform a hard refresh / clear site cache on the mobile browser if stale assets appear.

---

## 8. Deployment

JanSetu's frontend (`client/`) builds to a static Single-Page Application (SPA) suitable for static hosts such as **Vercel**, **Netlify**, or **Cloudflare Pages**.

> **Note:** No `vercel.json` or host-specific config file is currently committed in the repository, so configure the SPA rewrite rule directly on your hosting provider.

1. **Build Configuration:**
   - **Root Directory:** `client`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist` (produces `client/dist/`)

2. **Environment Variables on Host:**
   Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public anon key only).

3. **SPA History Fallback:**
   Configure a rewrite rule serving `index.html` for all non-file routes (`/auth/callback`, `/reset-password`, `/citizen/dashboard`, etc.) so direct URL loads do not return 404.

4. **Supabase Production Settings:**
   - Update **Authentication → URL Configuration** with your production HTTPS Site URL and exact `/auth/callback` and `/reset-password` redirect URLs.
   - Configure a custom production SMTP provider in Supabase Authentication settings to avoid built-in email rate limits.

---

## 9. Security and Privacy

- **Row Level Security (RLS):** Enabled across all application tables. Citizens can only modify their own profiles, upvotes, survey votes, and feedback; representatives are scoped to their `constituency`; department officials are scoped to their `department_id`.
- **Database Integrity Triggers:** `protect_complaint_report_fields()` blocks direct client tampering with complaint metadata, `enforce_complaint_status_transition()` validates role-based status transitions, and `recalculate_complaint_priority()` computes support counts and priorities server-side from `complaint_upvotes`.
- **Role-Based Authorization:** `public.role_assignments` has no browser write policy; elevated accounts (`representative`, `department_official`, `admin`) must be provisioned in Supabase by an administrator.
- **Public vs. Private Data:**
  - `avatars` and `complaint-attachments` use private buckets accessed via short-lived signed URLs (`resolvePrivateMediaUrl`).
  - `public_complaint_feed` omits sensitive personal fields (`citizen_id` is not exposed to anonymous users).
  - `project-media` allows public read access **only** for projects whose `sanction_status` is `sanctioned`, `in_progress`, or `completed`.
- **Credential Hygiene:** Never commit `.env.local` or expose `service_role` keys in frontend code.

---

## 10. Future Enhancements

The following capabilities are **not yet implemented** and represent planned future improvements:
- Automated SLA/time-based escalation rules and overdue complaint alerts.
- External SMS, WhatsApp, or email notifications for complaint status changes.
- Real-time emergency responder dispatch integration (the current emergency modal is informational).
- Live administrative UI for editing `priority_config` thresholds without SQL access.
- Removal of the unused legacy `server/` stub directory once no longer needed for reference.

---

## 11. Contributors and Project Information

### Contributors (from repository commit history)
- Tanushree Haveri (`tanu` / `Tanushree Haveri`)
- `Sukanya448`
- Soundarya K
- Srujan Shivanagoudar

### Project Context & License
- **Context:** Academic / college civic-service platform project (`JanSetu`).
- **License:** No `LICENSE` file is currently present in the repository.
