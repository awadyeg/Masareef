# Masareef - Money Tracker App PRD

## Original Problem Statement
Create web-app optimized for mobile interface, as money tracker and expenses and loans, make it easy to add transaction.

## Architecture
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Auth**: JWT tokens with httpOnly cookies (bcrypt password hashing)
- **Currency**: AED (د.إ)

## User Personas
- Individual user tracking personal expenses, income, and loans
- Users who frequently lend/borrow money and need to track partial payments

## Core Requirements (Static)
- 24 predefined categories for transactions
- Expense/Income tracking with quick-add drawer
- Detailed loan management with due dates, partial payments, progress tracking
- Dashboard with balance, monthly summary, category breakdown
- Mobile-first design with bottom navigation + FAB

## What's Been Implemented (April 2026)
- [x] Email/password authentication (register, login, logout, refresh)
- [x] Admin seeding with brute force protection
- [x] Dashboard page (net balance, monthly income/expenses, category breakdown, recent transactions, loans summary)
- [x] Quick Add Transaction drawer (FAB trigger, expense/income toggle, amount, category pills, note, date)
- [x] Transactions page (month navigation, grouped by date, delete functionality)
- [x] Loans page (Owes Me / I Owe tabs, add loan, loan detail, partial payments, progress bars)
- [x] Profile page with logout
- [x] Bottom navigation with center FAB
- [x] Mobile-first responsive design (max-w-md, earthy light theme)
- [x] Outfit + Manrope typography

## Prioritized Backlog
### P0 (Critical)
- All core features implemented ✓

### P1 (High)
- Edit existing transactions
- Category-based filtering on transactions page
- Monthly spending charts/graphs (Recharts)
- Loan reminders/notifications for due dates

### P2 (Medium)
- Export transactions (CSV/PDF)
- Budget limits per category
- Recurring transactions
- Search transactions
- Settled loans history view
- Multi-currency support

## Next Tasks
- Add transaction editing capability
- Implement category filters on transactions page
- Add spending charts to dashboard
- Add loan due date reminders
