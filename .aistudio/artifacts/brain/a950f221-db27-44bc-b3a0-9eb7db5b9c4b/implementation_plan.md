# AIM Z6 Supply — Shia Islamic Syllabus Management System

A mobile-first educational platform for managing Shia Islamic classes, members, syllabus catalogues, syllabus requests, approvals, issuance, and analytics across dedicated Member and Administration portals backed by Firebase.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> **Strictly Free Firebase Tier Only + ImageKit Storage (Zero Cloud Functions)**
> Firebase is used **strictly on the free Spark tier** for **Firebase Authentication** and **Cloud Firestore** — with **zero Cloud Functions**, **zero Firebase Storage**, and **zero paid Firebase extensions**. All file uploads (syllabus PDFs, cover images, profile photos, request attachments, and help guide media) are handled by **`@imagekit/react`** (`aimz6supply` endpoint `https://ik.imagekit.io/aimz6supply`).

> [!WARNING]
> **Security Best Practice — ImageKit Private Key & Rotation**
> Your ImageKit private key will **never** be hardcoded in source code or exposed to the browser. Instead, it will be read exclusively on the server (`process.env.IMAGEKIT_PRIVATE_KEY` via AI Studio Secrets) inside authenticated Express API routes that mint short-lived one-time upload signatures (`token`, `expire`, `signature`) and handle authorized file deletions. Because the private key was pasted in chat, we strongly recommend **rotating it in your ImageKit Dashboard** and saving the new key in the **Secrets** panel (`IMAGEKIT_PRIVATE_KEY`).

> [!NOTE]
> **One-Time Firebase Console Step (Free)**: After Firebase is provisioned, enable **Email/Password** sign-in in Firebase Console (Authentication → Sign-in method → Email/Password) so admin-created member accounts can sign in and reset passwords. Google Sign-In is enabled automatically during provisioning.

- **Platform Brand Name (Confirmed)**: **AIM Z6 Supply** across headers, sidebar, authentication screen, HTML title, and document metadata.
- **Free Firebase Services Only (Confirmed)**: Uses **Firebase Authentication** + **Cloud Firestore** free tier only; **no Cloud Functions** or paid Blaze services.
- **File & Media Storage (Confirmed)**: **`@imagekit/react`** configured for `https://ik.imagekit.io/aimz6supply` with authenticated backend upload signing (`GET /api/imagekit-auth`) and admin delete/replace (`DELETE /api/imagekit-file/:fileId`). Public key & URL endpoint are configured via environment variables (`VITE_IMAGEKIT_PUBLIC_KEY`, `VITE_IMAGEKIT_URL_ENDPOINT`); private key stays strictly server-side (`IMAGEKIT_PRIVATE_KEY`).
- **Authentication Split (Confirmed)**: Administrators sign in with **Google Sign-In** (`signInWithPopup`); Class Members sign in with **Email & Password** created by administrators via a secondary client-side Firebase Auth instance (with self-service password reset—no Cloud Functions needed).
- **Demo Data & Role Preview (Confirmed)**: Includes an admin-only **one-click demo data seeder** (cleanly tagged and separable from production data, with a clear/reset action) plus a **Super Admin role preview toggle** to inspect the Application Admin and Class Member portals without switching accounts.
- **Initial Super Admin Bootstrap (Recommended Default)**: The first sign-in matching the project owner email (`zuhairabs@gmail.com`) is automatically provisioned with the **Super Admin** role; additional Application Admins or Super Admins can then be added from Settings / Admin Management.

---

## 1. Overview & Core Concept

- **What It Does**: Streamlines the entire syllabus lifecycle from end to end—class members submit structured syllabus requests with auto-populated profile data, administrators review, assign, approve, prepare (or link existing catalogue syllabuses), and issue syllabuses individually or across an entire class, while every status transition and issuance is permanently audited and visualized in live analytics.
- **Target Audience / Personas**:
  - **Super Admin**: Organization leadership overseeing admins, classes, categories, syllabus catalogue, all requests, help centre content, analytics, and system settings.
  - **Application Admin**: Assigned coordinators managing permitted classes, member rosters, reviewing/processing requests, updating syllabus details, and issuing materials.
  - **Class Member**: Teachers, coordinators, or learners enrolled in an active class who request syllabuses, track approval progress, access/download issued PDFs, browse the published catalogue, and read help guides.
- **Key Value**: Eliminates scattered messaging and manual tracking by giving members transparent request timelines and instant access to issued PDFs, while giving admins structured workflow control, class-wide distribution with member-level traceability, and real-time Firestore reporting.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Authentication & Role Routing**:
   - Unified branded sign-in screen split into two clear modes: **Member Login** (Email & Password + Forgot Password reset flow) and **Administrator Login** (Continue with Google).
   - Once authenticated, users are routed automatically to their role-appropriate portal (Member Portal vs. Admin Portal). Unauthorized routes redirect safely.
2. **Member Request Lifecycle**:
   - Member lands on a welcoming **Dashboard** displaying greeting, active class info, 4 summary KPIs (Total, Pending, Approved, Issued), recent requests, recently issued syllabuses, latest request status timeline, announcements, and a primary **Request New Syllabus** action.
   - **Request Syllabus** auto-fills Member Name, Member ID, Class Name, and Class Category from the member's profile. Member selects Syllabus Category, Subject/Topic, Language, Level, Academic Year, optional Quantity, Notes, and optional supporting file uploaded via **ImageKit** with live progress bar. Zod validation runs inline, followed by a **Review Screen** before final submission. Submitting generates a unique reference number (e.g., `REQ-2026-XXXX`), creates the initial status history entry, shows a confirmation view, and links straight to **My Requests**.
   - **My Requests** lists personal requests with search, status filter, and sorting. Members can open details, inspect the visual status timeline, read public admin remarks (never internal notes), or cancel a request before it enters processing (`Submitted` / `Awaiting Information`).
   - **My Syllabuses** displays every issued syllabus with metadata, issuing admin, instructions, attachments, inline PDF preview modal, and direct download.
   - **Syllabus Catalogue** offers searchable, multi-facet filtering across all published, visible catalogue items (Class Category, Class, Subject, Language, Level, Academic Year, Type).
   - **Help & FAQ** and **My Profile** provide categorized guides, expandable FAQs, support contacts, and profile photo/contact updates.
3. **Admin Request Processing & Issuance**:
   - **Admin Dashboard** displays 8 KPI cards (Total Members, Total Classes, Total Requests, Pending, Under Review, Approved, Issued, Rejected), date-range filtering, 6 live Recharts visualizations driven strictly by Firestore records, pending actions queue, recent requests, recently issued syllabuses, and class-wise activity.
   - **Syllabus Request Management** presents a dense, filterable management table (transforming into structured cards on mobile) with 12 data columns, filters for Status, Class Category, Class, Member, Language, Date Range, and Academic Year, and row/detail actions across the full **10-status lifecycle**:
     `Submitted → Under Review → Awaiting Information → Approved → In Preparation → Ready to Issue → Issued → Completed` (plus `Rejected` and `Cancelled`).
   - Every transition enforces valid next states, records previous/new status, acting admin UID, timestamp, and remarks in a dedicated history record. **Internal admin notes** are stored separately from member-visible remarks so members can never read them.
   - During processing, an admin can **link an existing published catalogue syllabus** or **create a new syllabus inline** without duplicating underlying records across multiple requests.
   - **Issuing Syllabuses** transitions a request to `Issued`, writes an immutable issuance record (preventing accidental duplicate issuance unless explicitly overridden with confirmation), and immediately surfaces the syllabus in the member's **My Syllabuses** view. Admins can also perform **class-wide distribution**, atomically creating traceable member-level issuance records for every active member in the target class via batched writes.
4. **Master Data, Catalogue, Help & Analytics**:
   - **Class Categories**: Fully dynamic Firestore list (seeded with `IKP`, `IJP`, `IBP`, `Primary`, `Secondary`, `Advance`) supporting create, edit, display-order reordering, and activate/deactivate.
   - **Classes**: Create, edit, assign coordinators & admins, manage active/inactive state, add/remove members, and inspect class-level requests, distributions, and statistics.
   - **Members**: Add individual member (provisions Email/Password Firebase Auth account via secondary app instance without logging out the admin + creates Firestore user/member docs), edit details, assign/transfer classes, deactivate, inspect request/issuance history, and **bulk CSV import** with row-level preview and validation.
   - **Syllabus Management**: Create/edit Draft, Published, and Archived syllabus records with rich metadata (topics/chapters, learning objectives, instructions), cover image upload, PDF upload, supporting attachments, and member-visibility toggle. Archived items remain readable in historical issuances/requests but are excluded from new request selections.
   - **Help & FAQ Management**: Create, edit, reorder, categorize, publish/unpublish, or archive guides (with optional image/PDF uploads) and FAQs, plus manage dashboard announcements.
   - **Analytics & Reports**: Dedicated tab suite (Request, Syllabus, Class, Member analytics) with date-range and category filters, Recharts visualizations, and one-click **CSV export** for tabular reports.
   - **Settings**: Admin role management (Super Admin only), organization branding/contact info, academic year defaults, demo data seeder/cleaner, and Super Admin role preview toggle.

### Visual Identity & Theme

- **Aesthetic Direction**: Warm, minimal, academic, and trustworthy institutional aesthetic inspired by traditional manuscript paper and slate ink—free of heavy gradients, garish candy pills, or excessive ornamentation.
- **Color Palette & Mood** (mapped to CSS custom properties and shadcn/ui semantic tokens):
  - `--background` / Main Canvas (`primary`): `#FBF8F5` (warm off-white)
  - `--card` / Elevated Surfaces: `#FFFFFF` (primary data surfaces) and `#EEE5DA` (`secondary`, subtle structural panels)
  - `--border` / Separators (`darkPrimary`): `#D1C3B5` (soft beige 1px hairlines)
  - `--primary` / Primary CTAs & Active States (`supportBtn`): `#314F6A` (deep muted slate blue) with `#FFFFFF` text
  - `--accent` / Supporting Highlights & Focus Rings (`supportBg`): `#577A98`
  - `--heading` / Brand Text & Icons (`textPrimary`): `#7E655D` (muted warm brown)
  - `--foreground` / Body Text: `#302A27` (deep charcoal for crisp WCAG AA legibility) and `#807873` (warm grey muted labels)
  - `--highlight-bell` (`bellBg`): `#F6C582` · `--highlight-fav` (`favBg`): `#FFDCAC`
  - `--destructive` (`adBg`): `#EE6166` (alerts & destructive actions)
  - Semantic state colors: Green (`#16A34A` family) for Approved/Issued/Completed, Amber (`#D97706` family) for Pending/Under Review/Awaiting Info, Slate Blue (`#314F6A` / `#577A98`) for In Preparation/Ready to Issue, Muted Red (`#DC2626` / `#EE6166`) for Rejected/Cancelled—always paired with explicit text labels.
- **Global Background (`PageWrapper`)**:
  - Subtle, low-contrast seamless Islamic geometric pattern generated as a dedicated local visual asset (with a CSS/SVG fallback pattern) layered beneath a responsive translucent warm beige gradient:
    - **Mobile**: `min-h-[100svh]`, `16px` horizontal / `24px` vertical padding, gradient `linear-gradient(180deg, hsla(33, 37%, 89%, 0.85) 0%, hsla(33, 37%, 89%, 1) 40%)`.
    - **Desktop**: `min-h-[100svh]`, `40px` left padding, gradient `linear-gradient(180deg, hsla(33, 37%, 89%, 0.85) 0%, hsla(30, 43%, 97%, 1) 40%)`.
  - All major authenticated pages share `PageWrapper`; auth pages share the same palette and subtle background motif.
- **Typography & Hierarchy**:
  - **Headings & Display**: `Playfair Display` (weight 600–700, `text-wrap: balance`) in `#7E655D`.
  - **Body, Controls & Tables**: `Poppins` (weight 400–600), single-line controls (`whitespace-nowrap shrink-0`).
  - **Numeric Alignment**: `tabular-nums` on every KPI counter, table column, date, quantity, and chart readout.
- **Component Styling & Layout**:
  - **shadcn/ui** components themed directly to the custom tokens above (buttons, cards, dialogs, alert dialogs, tables, tabs, selects, inputs, textarea, sheet, skeleton, dropdown menus, scroll area, Sonner toasts).
  - **Desktop**: Collapsible sidebar (`256px` expanded / `72px` collapsed) + clean 3-zone top bar (breadcrumb trail, role preview indicator for Super Admin when active, profile menu / primary action) + full-width responsive content area.
  - **Mobile**: Compact sticky top bar + sticky bottom navigation bar with primary portal tabs and "More" drawer (aggregate sticky height kept $\le 15\%$ of viewport). Data tables automatically render as structured stacked cards on narrow screens.
  - **Single-Elevation Depth & Zero-Pill Discipline**: Flat crisp surfaces with 1px `#D1C3B5` borders (no nested cards-within-cards, no thick left accent bars). Static metadata (dates, categories, languages, levels) rendered as clean unboxed text separated by `·` dividers; concise semantic status indicators reserved strictly for real workflow/publication states.

### Interactive Feedback & Motion

- Subtle, fast transitions ($\le 200\text{ms}$, compositor-only `opacity`/`transform`) for dialogs, drawers, tabs, and row hover states.
- Geometry-matched skeleton loaders during Firestore reads, purposeful empty states with primary CTAs, React ErrorBoundary for structured Firestore error capture, confirmation `AlertDialog`s for destructive/irreversible actions (reject, cancel, delete, archive, duplicate issuance override, clear demo data), and Sonner toast notifications for every mutation.

---

## 3. Key Product Decisions & Trade-Offs

- **100% Free Firebase Spark Tier (Zero Cloud Functions)**:
  - *Chosen Approach*: Run all application workflows (request reference numbering via Firestore transactions/random-safe prefixes, status transition enforcement, batched class-wide issuance, member Auth creation, and analytics) directly via the client-side Firebase Web SDK guarded by strict `firestore.rules`.
  - *Why*: Eliminates any requirement for the Blaze pay-as-you-go plan, Cloud Functions, Cloud Scheduler, or server-side IAM credentials while remaining fully secure via Firestore Security Rules.
  - *Alternatives Considered*: Cloud Functions for emails, counters, and user provisioning (rejected because Cloud Functions require a paid Blaze billing plan).
- **Admin-Created Member Auth Without Admin SDK or Cloud Functions**:
  - *Chosen Approach*: Initialize a temporary named secondary Firebase App instance in the browser to call `createUserWithEmailAndPassword` when an admin creates a member, then immediately sign out and keep the admin's primary Google session intact. Also supports sending a free built-in Firebase password reset email (`sendPasswordResetEmail`) so members set their own password.
  - *Why*: Works on the free Spark tier with zero Cloud Functions, zero Admin SDK IAM requirements, and zero session disruption for the admin.
  - *Alternatives Considered*: Cloud Functions + Admin SDK (requires Blaze plan) or self-registration by members (contradicts confirmed requirement that admins create members).
- **Strict Separation of Internal Admin Notes**:
  - *Chosen Approach*: Store `internalNotes` in a dedicated admin-only subcollection under each request rather than on the member-readable request document.
  - *Why*: Firestore security rules enforce document-level read access; isolating internal notes in a subcollection guarantees members can never read them even via direct Firestore API queries.
  - *Alternatives Considered*: Hiding a field in the React UI only (insecure—leaks via network/Firestore reads).
- **ImageKit Media & PDF Storage (`@imagekit/react` + Express Auth Route)**:
  - *Chosen Approach*: Upload all PDFs, cover images, profile photos, request attachments, and help guide media directly from the browser to ImageKit (`https://ik.imagekit.io/aimz6supply`) into organized folders (`/members`, `/syllabuses/covers`, `/syllabuses/pdfs`, `/requests`, `/help`), authenticated by short-lived HMAC signatures minted on the Express server (`/api/imagekit-auth`) after verifying the caller's Firebase ID token. Authorized replacements/deletions invoke `DELETE /api/imagekit-file/:fileId` on the server so old files are cleaned up. Only lightweight file metadata (`fileId`, `name`, `url`, `filePath`, `size`, `contentType`, `uploadedAt`) is stored in Firestore.
  - *Why*: Completely free without requiring a Firebase Blaze plan or Cloud Functions, keeps the ImageKit private key securely server-side, optimizes image delivery via ImageKit CDN, and respects Firestore's 1 MB document limit.
  - *Alternatives Considered*: Firebase Storage (requires Blaze billing on new projects) or client-side private keys (insecure).
- **Role-Scoped Security & Quota Efficiency**:
  - *Chosen Approach*: Enforce RBAC in `firestore.rules` (validated with `@firebase/eslint-plugin-security-rules`) using tiered identity checks (`super_admin`, `app_admin`, `member`), bounded queries with `limit(...)`, deterministic pagination, one-time fetches for historical analytics/tables with refresh triggers, and targeted real-time listeners only where live updates matter.
  - *Why*: Prevents unauthorized data exposure across members/classes and stays well within Firestore Enterprise free-tier daily read/write limits.
- **Clean Demo Data Separation**:
  - *Chosen Approach*: Tag all seeded sample documents (`isDemo: true`) and guard the seeder behind a sentinel check + explicit Super Admin click. Provide a one-click "Clear Demo Data" action that removes only `isDemo: true` records.
  - *Why*: Keeps development/testing realistic without contaminating real production records or burning reads/writes on automatic mount seeding.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         AIM Z6 Supply (React + Vite SPA)                     │
├─────────────────────────────┬────────────────────────────────────────────────┤
│   Auth & Role Context       │   React Router (Protected & Role-Guarded)      │
│  ┌───────────────────────┐  │  ┌──────────────────┐  ┌────────────────────┐  │
│  │ Primary Firebase Auth │  │  │  Auth Screens    │  │  Shared Layout     │  │
│  │ • Google (Admins)     │  │  │  • Member Login  │  │  • Sidebar (Desk)  │  │
│  │ • Email/Pass (Members)│  │  │  • Admin Login   │  │  • BottomNav (Mob) │  │
│  │ • Role Preview State  │  │  │  • Reset Pass    │  │  • PageWrapper     │  │
│  └───────────────────────┘  │  └──────────────────┘  └─────────┬──────────┘  │
│  ┌───────────────────────┐  │                                  │             │
│  │ Secondary Auth App    │  │        ┌─────────────────────────┴──────────┐  │
│  │ (Admin creates member)│  │        ▼                                    ▼  │
│  └───────────────────────┘  │  ┌──────────────┐                  ┌─────────┐ │
├─────────────────────────────┤  │ Member Portal│                  │  Admin  │ │
│   Domain Service Layer      │  │ • Dashboard  │                  │  Portal │ │
│  • Firestore CRUD + Queries │  │ • Request    │                  │ • KPIs  │ │
│  • Batched Issuance Writes  │  │   Syllabus   │                  │   & 6   │ │
│  • Status Transition Guard  │  │ • My Requests│                  │   Charts│ │
│  • ImageKit Upload Manager  │  │ • My Syllabus│                  │ • Req   │ │
│  • CSV Import / Export      │  │ • Catalogue  │                  │   Queue │ │
│  • Zod Validation Schemas   │  │ • Help & FAQ │                  │ • Syll. │ │
│  • Structured Error Handler │  │ • My Profile │                  │   Mgmt  │ │
└──────┬───────────────┬──────┘  └──────────────┘                  │ • Class │ │
       │               │                                           │ • Categ.│ │
       ▼               ▼                                           │ • Membr │ │
┌───────────────────────────┐  ┌────────────────────────────────┐  │ • Help  │ │
│ Firebase (Free Spark Tier)│  │ Express Server + ImageKit CDN  │  │ • Anlyt │ │
│ ┌───────────┐ ┌─────────┐ │  │ • GET /api/imagekit-auth       │  │ • Sett. │ │
│ │ Firestore │ │  Auth   │ │  │ • DELETE /api/imagekit-file    │  └─────────┘ │
│ │ + Rules   │ │ Google+ │ │  │ • @imagekit/react uploads      │              │
│ │ (8 Pillar)│ │ Email/Pw│ │  │   → ik.imagekit.io/aimz6supply │              │
│ └───────────┘ └─────────┘ │  └────────────────────────────────┘              │
└───────────────────────────┘                                                  │
```

### Data Model & Collections

- **users**: Auth UID-keyed role record (`role`: `super_admin` | `app_admin` | `member`, `email`, `displayName`, `photoURL`, `assignedClassIds`, `canManageHelp`, `active`, audit timestamps).
- **members**: Member profile linked via `uid` (`memberId`, `fullName`, `email`, `mobile`, `classId`, `className`, `classCategoryId`, `classCategoryName`, `academicYear`, `photoURL`, `photoPath`, `status`, `joiningDate`, `isDemo`, audit fields).
- **classCategories**: Dynamic categories (`name`, `code`, `description`, `displayOrder`, `active`, `isDemo`, audit fields). Initial seeded set: `IKP`, `IJP`, `IBP`, `Primary`, `Secondary`, `Advance`.
- **classes**: Educational classes (`name`, `code`, `categoryId`, `categoryName`, `description`, `academicYear`, `coordinatorName`, `assignedAdminUid`, `assignedAdminName`, `active`, `isDemo`, audit fields).
- **syllabusCatalogue**: Master syllabus records (`title`, `code`, `description`, `classCategoryId`, `classCategoryName`, `classId`, `className`, `subject`, `language`, `level`, `academicYear`, `syllabusType`, `topics[]`, `learningObjectives[]`, `instructions`, `coverImage`, `pdfDocument`, `attachments[]`, `isVisibleToMembers`, `publicationStatus`: `draft` | `published` | `archived`, `isDemo`, audit fields).
- **syllabusRequests**: Request lifecycle records (`requestId`, `memberId`, `memberUid`, `memberName`, `classId`, `className`, `classCategoryId`, `classCategoryName`, `syllabusId`, `syllabusTitle`, `syllabusCategory`, `subject`, `language`, `level`, `academicYear`, `quantity`, `description`, `attachments[]`, `status`, `assignedAdminUid`, `assignedAdminName`, `adminRemarks`, `submittedAt`, `issuedAt`, `completedAt`, `isDemo`, audit fields).
  - Subcollection **internalNotes**: Admin-only notes (`note`, `createdBy`, `createdByName`, `createdAt`) strictly inaccessible to members.
- **requestStatusHistory**: Immutable audit trail of every status transition (`requestDocId`, `requestId`, `memberUid`, `previousStatus`, `newStatus`, `changedBy`, `changedByName`, `remarks`, `timestamp`).
- **syllabusIssuances**: Traceable member-level issuance records (`issuanceType`: `individual` | `class_wide`, `requestDocId`, `requestId`, `memberDocId`, `memberUid`, `memberId`, `memberName`, `classId`, `className`, `syllabusId`, `syllabusTitle`, `syllabusCode`, `subject`, `language`, `level`, `academicYear`, `pdfDocument`, `attachments[]`, `instructions`, `remarks`, `issuedAt`, `issuedBy`, `issuedByName`, `isDemo`).
- **helpGuides**, **faqs**, **announcements**: Categorized, reorderable, publishable support content and member dashboard notices.
- **applicationSettings**: Singleton organization configuration (brand name, support email/phone, active academic year, request sequence prefix, demo seed status sentinel).

### Interactive Component & State Mapping

| View / Module | Primary Interactive Controls | State & Persistence Flow |
| :--- | :--- | :--- |
| **Auth Screen** | Member Email/Pass login, Forgot Password modal, Admin Google Sign-In button | Authenticates with Firebase Auth → fetches/bootstraps `users/{uid}` & `members` profile → routes to portal |
| **Request Syllabus Form** | Dynamic category/language/level selects, ImageKit file uploader, Review step, Submit CTA | React Hook Form + Zod validation → fetches signed params from `/api/imagekit-auth` → uploads attachment via `@imagekit/react` with progress → batch writes `syllabusRequests` + initial `requestStatusHistory` |
| **My Requests / Request Detail** | Search, status filter, sort, Timeline viewer, Cancel button (with `AlertDialog`) | Enforces member-scoped query (`where('memberUid', '==', uid)`); cancel allowed only when status is `submitted` or `awaiting_information` |
| **Admin Request Queue & Drawer** | 7-facet filter bar, status transition dropdown, Assign Admin, Link/Create Syllabus inline, Public Remarks, Internal Notes tab, Issue CTA | Validates allowed next status → batch updates request + appends `requestStatusHistory`; internal notes write strictly to admin subcollection |
| **Syllabus Issuance Modal** | Individual request issuance or Class-Wide distribution, duplicate check override dialog, instruction & attachment fields | Checks existing issuance for `(memberUid, syllabusId, academicYear)` → atomic batch write creates `syllabusIssuances` per member + updates request to `issued` |
| **Syllabus Catalogue & Mgmt** | Multi-facet search/filters, Draft/Published/Archived toggle, member visibility switch, Cover/PDF/Attachment ImageKit uploads, inline PDF preview | Uploads files via `@imagekit/react` with MIME/size checks & progress; delete/replace removes old `fileId` via `/api/imagekit-file/:fileId`; archives hide from new request selectors |
| **Classes & Categories** | Create/edit dialogs, display order up/down controls, active toggle, add/remove class members, class detail stats tab | Updates Firestore documents; denormalized labels stay synced on edit; class deletion prevented if active members/requests exist |
| **Members & CSV Import** | Create member (Auth + Firestore), edit/transfer class, deactivate, CSV file parser + validation preview table + batch import | Secondary Firebase Auth instance creates Email/Pass user without affecting admin session; optional password reset email dispatch |
| **Admin Dashboard & Analytics** | Date-range & category filters, 6 Recharts charts (line, donut, 2 bars, pie, area), tabbed reports, CSV export button | Computes live aggregations directly from Firestore documents; exports filtered tabular datasets to `.csv` download |
| **Settings & Role Preview** | Admin management (Super Admin), org defaults form, Seed Demo Data / Clear Demo Data buttons, Role Preview switcher | Preview switcher updates local UI context role while keeping real Super Admin auth session intact; demo actions operate only on `isDemo: true` docs |

### Visual Assets Strategy

We will generate a small, focused parallel batch of bespoke visual assets via `generate_image` (with CSS/SVG fallbacks registered in a centralized `ASSETS` constant):
1. **Seamless Islamic Geometric Pattern** (`1:1`): Ultra-subtle, low-contrast warm beige tone-on-tone geometric star/lattice tile for `PageWrapper`.
2. **AIM Z6 Supply Emblem** (`1:1`): Minimalist academic crest in warm brown (`#7E655D`) and slate blue (`#314F6A`) on cream background.
3. **Default Syllabus Cover Set** (`3:4`, 3 covers): Tasteful minimalist editorial covers for Fiqh/Jurisprudence, Quran/Tafsir, and Aqaid/History used for seeded demo syllabuses and fallback previews.

### End-to-End Verification Sequence

Once built, Firebase will be provisioned (`ProvisionFirebase`), hardened `firestore.rules` will be linted with `@firebase/eslint-plugin-security-rules` and deployed (`DeployRules`), and we will verify compilation, TypeScript linting, responsive layouts (mobile/tablet/desktop), and the full 11-step lifecycle (category → class → member → login → request → admin review/approve → link/create syllabus → issue → member `My Syllabuses` → live analytics update).
