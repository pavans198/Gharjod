# GharJod

A responsive real estate listing frontend prototype and Express/MySQL API scaffold.

## Frontend
From project root:
```bash
npm install
npm run dev
```

## Backend setup
1. Install MySQL (XAMPP is fine).
2. Import `backend/schema.sql` in phpMyAdmin.
3. In `backend`, copy `.env.example` to `.env`, update DB credentials and a strong JWT secret.
4. Install and run:
```bash
cd backend
npm install
npm run dev
```
API runs at `http://localhost:5000`.

## API routes
- `GET /api/health`
- `POST /api/auth/register` (agent account)
- `POST /api/auth/login`
- `GET /api/properties` (approved listings; optional query params: purpose, type, location, maxPrice)
- `GET /api/properties/:id`
- `POST /api/properties` (agent token; pending moderation)
- `GET /api/properties/admin/pending` (admin token)
- `PATCH /api/properties/:id/status` (admin token; approved/rejected)
- `POST /api/enquiries`
- `GET /api/enquiries` (admin token)

## Admin bootstrap
Create an account through register, then manually promote its role to admin in MySQL:
```sql
UPDATE users SET role='admin' WHERE email='your-email@example.com';
```

## Notes
This scaffold is not yet wired to the prototype frontend and does not include image upload/storage, deployment, production security review, password reset, CAPTCHA, or admin UI. Image URLs are used for now. Do not deploy with sample secrets.
