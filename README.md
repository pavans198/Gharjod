# GharJod - Property Buy and Rent Portal

## Features
- Register and login: Customer, Agent, Admin
- Search and filter by location, type, price and bedrooms; sort by price
- Save properties, property page with similar properties
- Call, WhatsApp and enquiry to the agent
- Agent: add, edit, delete listings, upload photo, view enquiries
- Admin: approve or reject listings
- Profile update and password change

## Technology
- Frontend: React, Vite, CSS
- Backend: Node.js, Express
- Database: MySQL
- Security: JWT login, bcrypt password hashing, rate limiting, Helmet

## How to run
1. Import backend/schema.sql in MySQL Workbench (only for a new database).
2. Create backend/.env with DB_HOST, DB_USER, DB_PASSWORD, DB_NAME and JWT_SECRET.
3. Backend: cd backend, npm install, npm run dev
4. Frontend: npm install, npm run dev
5. Open http://localhost:5173

## Create an admin
Register a normal account, then run in MySQL Workbench:
UPDATE users SET role='admin' WHERE email='your-email';

## Future scope
Map view, email notifications, password reset, cloud photo storage.
