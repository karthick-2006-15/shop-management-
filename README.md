# Thangadurai Bakery – Shop Manager

A mobile-first, Progressive Web App (PWA) for **Thangadurai Bakery** to track daily income, daily expenses, customer credit balances, monthly fixed bills, and financial summaries without unnecessary ERP/POS complexity.

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Vite PWA, SheetJS (`xlsx`), jsPDF
- **Backend**: Node.js, Express.js, TypeScript, Mongoose, JWT, bcryptjs, Zod, Helmet, Express Rate Limit
- **Database**: MongoDB Atlas (with integer paise storage & `Asia/Kolkata` timezone handling)
- **Hosting**: FlareLax (App Hosting or Cloud/Ryzen VPS)

## Project Structure

```
.
├── backend/                # Express + TypeScript + Mongoose REST API
│   ├── src/
│   │   ├── config/         # Environment & MongoDB connection
│   │   ├── constants/      # Roles, payment methods, expense & bill categories
│   │   ├── middleware/     # JWT auth, RBAC guards, Zod validation
│   │   ├── models/         # Users, IncomeTransactions, Expenses, CreditPayments, MonthlyBills, DailyClosings, AuditLogs
│   │   ├── routes/         # REST API endpoints
│   │   ├── services/       # Financial calculation engine & audit logger
│   │   ├── scripts/        # Initial owner account seed script
│   │   └── utils/          # IST timezone, paise/rupee math, DTO serialization, error handling
│   └── tests/              # Automated integration & financial tests (Vitest + Supertest + MongoMemoryServer)
├── frontend/               # React + Vite + Tailwind CSS PWA
│   ├── public/             # PWA icons & Netlify SPA _redirects
│   ├── src/
│   │   ├── api/            # HTTP client with JWT handling
│   │   ├── components/     # Layout, Modals, Income/Expense/Credit forms
│   │   ├── context/        # AuthContext
│   │   ├── pages/          # Dashboard, Income, Expenses, Monthly Bills, Reports, Daily Closing, Settings, Login
│   │   ├── types/          # TypeScript interfaces & domain constants
│   │   └── utils/          # INR Indian formatting & IST date/time helpers
│   └── tests/              # Frontend formatting tests
├── deploy/                 # FlareLax VPS PM2 ecosystem & Nginx config examples
├── docs/
│   ├── API.md              # Complete REST API reference
│   ├── DEPLOYMENT.md       # FlareLax & MongoDB Atlas deployment & backup guide
│   ├── USER_MANUAL.md      # Owner & Staff User Manual
│   └── TESTING_REPORT.md   # Test suite & verification report
```

## Local Installation & Setup

### 1. Prerequisites
- Node.js 20+ (tested on Node v24)
- npm 10+
- A MongoDB Atlas connection string (or local MongoDB instance)

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, and initial owner seed credentials (`SEED_OWNER_USERNAME`, `SEED_OWNER_PASSWORD`).

Create the initial owner user:

```bash
npm run seed
```

Start the backend in development mode:

```bash
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser or mobile device on the same network.

## Running Tests & Builds

```bash
# Backend tests & TypeScript build
cd backend
npm test
npm run build

# Frontend tests & production PWA build
cd ../frontend
npm test
npm run build
```

## Documentation

- [API Documentation](docs/API.md)
- [Deployment & Backup Guide](docs/DEPLOYMENT.md)
- [Owner & Staff User Manual](docs/USER_MANUAL.md)
- [Testing Report](docs/TESTING_REPORT.md)
