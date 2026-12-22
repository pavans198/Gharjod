import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import propertyRoutes from './routes/properties.js';
import enquiryRoutes from './routes/enquiries.js';

dotenv.config();

const app = express();

app.use(helmet());

app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174').split(',')
}));

app.use(express.json({ limit: '2mb' }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Too many login attempts. Please try again after 15 minutes.'
  }
});

app.get('/api/health', (req, res) =>
  res.json({ ok: true, service: 'GharJod API' })
);

app.use('/api/auth/login', loginLimiter);
const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Too many enquiries. Please try again later.' }
});
app.post('/api/enquiries', enquiryLimiter);

function checkListing(req, res, next) {
  if (req.method !== 'POST' && req.method !== 'PUT') return next();
  const b = req.body || {};
  const bad = message => res.status(400).json({ message });
  const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
  if (!text(b.title, 200) || !text(b.location, 200)) return bad('Title and location are required (max 200 characters)');
  if (!['Buy', 'Rent'].includes(b.purpose)) return bad('Purpose must be Buy or Rent');
  if (!text(b.property_type, 60)) return bad('Property type is required');
  if (!(Number(b.price) > 0 && Number(b.price) < 1e12)) return bad('Price must be a positive number');
  for (const k of ['area_sqft', 'bedrooms', 'bathrooms']) {
    if (b[k] && !(Number.isInteger(Number(b[k])) && Number(b[k]) >= 0 && Number(b[k]) <= 1000000)) return bad(k + ' must be a whole number, 0 or more');
  }
  if (b.image_url && !/^https?:\/\//i.test(b.image_url)) return bad('Image URL must start with http or https');
  next();
}
app.use('/api/properties', checkListing);

app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/enquiries', enquiryRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Unexpected server error' });
});

const port = process.env.PORT || 5000;

pool.getConnection()
  .then(connection => {
    connection.release();
    app.listen(port, () => {
      console.log(`GharJod API running on ${port}`);
    });
  })
  .catch(error => {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  });
