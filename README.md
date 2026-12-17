# Online Event Planner

A full-stack web app to browse events, choose a package, book a date and pay online.

## Features
- User and Admin registration with email OTP, login, forgot password
- 10 event categories with Basic, Standard and Premium packages
- Date availability check (max 3 bookings per day)
- Razorpay payment (test mode) with signature verification
- PDF receipt download, booking cancel, reviews and ratings
- Admin panel: dashboard stats, bookings, categories and packages, reviews

## Tech Stack
React (Vite), Flask, MySQL, Razorpay, ReportLab, Bcrypt

## Setup

### 1. Database
Run `data.sql` in MySQL Workbench.

### 2. Backend
    python -m venv venv
    venv\Scripts\activate
    python -m pip install -r requirements.txt
    copy .env.example .env      (then fill your values)
    python app.py

### 3. Frontend
    cd Frontend\frontend
    npm install
    npm run dev

Open http://localhost:5173

## Razorpay test payment
Card 4100 2800 0000 1007, any future expiry, any CVV. UPI: success@razorpay.

## Project structure
    app.py        Flask API (auth, bookings, payments, admin)
    cmail.py      Email sending
    otp.py        OTP generator
    data.sql      Database schema and sample data
    Frontend/     React app