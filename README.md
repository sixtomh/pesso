# Pesso — Smart Personal Savings App

Pesso is a minimalist, privacy-first Progressive Web App (PWA) for personal finance management inspired by Cash App and Apple's native design aesthetics. It allows you to organize savings with virtual envelopes, track visual goals, record activity, and protect your data locally without external servers.

---

## 🚀 Key Features

### 1. Savings Accounts & Virtual Envelopes
* **Real-Time Total Balance**: Live overview of total funds calculated across all active envelopes.
* **Virtual Envelopes**: Preconfigured and customizable envelopes (`Savings`, `Travels`, `Car`, `House`, `Investments`, `Emergencies`) for granular budgeting.
* **Account Quick-Actions**: Tap any account card on the dashboard to open a quick-action sheet showing balance, linked goal progress, and direct shortcuts to **Add Cash**, **Cash Out**, or **Transfer**.
* **Financial Precision**: Accurate two-decimal currency arithmetic (`roundMoney`) preventing floating-point discrepancies.

### 2. Visual Savings Goals
* **Goal Tracking**: Visual progress bars displaying current saved amount, target, and percentage reached.
* **Direct Goal Transfers**: Seamlessly move funds between goals in real time.
* **Milestone Alerts**: Color-coded badges for active, due today, overdue, and completed goals.
* **Automated Cleanup**: Completed goals older than 7 days are automatically purged from storage to maintain a clean workspace.

### 3. Activity History & Dynamic Reminders
* **Chronological Ledger**: Complete historical log of deposits, withdrawals, transfers, and goal achievements.
* **Multi-Filter & Real-Time Search**: Search by description and filter by category (`All`, `Added`, `Withdrawn`, `Transfers`) simultaneously.
* **Smart Reminders**: Automated alerts for approaching deadlines, low-balance warnings, and overdue targets.

### 4. Privacy & PIN Security
* **100% Local Storage**: All financial records, goals, and history are saved locally in the browser via IndexedDB. Zero tracking, zero third-party databases.
* **iOS-Style PIN Pad**: 4-digit numeric keypad with spring bounce animations and automatic lockout after 5 minutes of inactivity. Default PIN: `1234`.
* **Multi-Page Session Persistence**: Active browsing across any screen refreshes session activity, preventing premature logouts while actively using the app.
* **Secure PIN Management**: Change PIN directly in Profile with old-PIN verification.

### 5. Backup & Portability
* **JSON Export**: One-tap download of your complete profile, accounts, goals, and transaction history.
* **JSON Import**: Restore data or transfer records across devices, with instant bottom-menu balance synchronization.

### 6. Design & Appearance
* **Dual Theme Support**: Light mode, Dark mode, and automatic system synchronization.
* **High-Contrast Dark Mode**: Action buttons utilize corporate Pesso Blue (`#1C5CCF`) with crisp white typography for maximum legibility.
* **iOS Spring Transitions**: Physics-based micro-interactions (`cubic-bezier(0.34, 1.56, 0.64, 1)`) on buttons, cards, and modal sheets.

### 7. Progressive Web App (PWA) & Offline Support
* **Service Worker v1.3.1**: Comprehensive offline caching covering all application pages, styles, scripts, and typography.
* **Standard Icon Set**: Complete icon suite (`72x72`, `96x96`, `128x128`, `144x144`, `152x152`, `180x180`, `192x192`, `384x384`, `512x512`) meeting all PWA install criteria.
* **Landing Page (`download.html`)**: Sleek introductory showcase with installation instructions for iOS Safari and Android Chrome.

---

## 📈 Version History

### **v1.3.1** *(Latest Release)*
* **Comprehensive Bug Fixes**:
  * Fixed dark mode primary button contrast across all modals and views.
  * Resolved bottom floating menu displacement on modal open using `translateY` scaling.
  * Fixed withdrawal flow to close both warning and withdrawal modals and clear inputs.
  * Switched amount input fields to `inputmode="decimal"` for full mobile decimal keypad support.
  * Implemented `roundMoney` financial precision arithmetic across all transactions.
* **Interactive Savings Account Quick Actions**:
  * Tapping any account card opens a dedicated bottom sheet with balance, target progress, and pre-selected action shortcuts.
* **Multi-Page Session Synchronization**:
  * Unified user activity listeners across all views to prevent unexpected logouts during active sessions.
  * Corrected direct logout flow from Profile to Login.
  * Synchronized `pesso_balance` in `localStorage` upon JSON backup imports.
* **100% English Native Localization**:
  * Standardized all user-facing copy, modal forms, alerts, toasts, console logs, and landing pages to clean English.
* **PWA & Asset Completeness**:
  * Generated standard resolution icons (`72` through `512`) in `assets/icons/`.
  * Updated Service Worker caching to `pesso-v1.3.1` with relative path support.
  * Modernized `download.html` landing page.

### **v1.3.0**
* Subtitle alignment fixes in Goals and Activity headers.
* Updated transfer icon in navigation menu to `swap-horizontal-outline` with Pesso Blue branding.
* Removed occupation field from profile and export schemas.
* Added native overscroll bounce and spring transitions.
* Service Worker cache incremented to `v1.3.0`.

### **v1.2.22**
* PIN pad layout refinements and notification settings tweaks.

### **v1.2.0**
* JSON backup import/export integration with IndexedDB.
* In-app PIN change bottom sheet.

### **v1.1.0**
* Local IndexedDB persistence for envelopes, goals, and notifications.

### **v1.0.0**
* Initial Pesso interface, tab navigation, and envelope layout.

---

## 💻 Running Locally

Pesso requires no complex build steps or dependencies. You can run it with any static web server:

```bash
# Using Python
python -m http.server 3000

# Using Node.js (npx)
npx serve .

# Using PHP
php -S localhost:3000
```

Open your browser at `http://localhost:3000` to start exploring. Default PIN: **`1234`**.

---

## 📱 Installation as PWA

* **iOS (Safari)**: Open `download.html` or `login.html`, tap **Share** -> **Add to Home Screen** -> **Add**.
* **Android (Chrome)**: Open `download.html` or `login.html`, tap the **three dots** menu -> **Install app** / **Add to Home screen**.

---

## 📄 License

© 2026 Pesso. All rights reserved.
