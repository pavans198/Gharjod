import express from 'express';
import { security } from './security.js';
import { accountSession, accountRoutes, checkAccount, notifyEnquiry } from './account.js';
import adminRoutes from './routes/admin.js';
import consoleRoutes from './routes/console.js';
import verifyRoutes from './routes/verify.js';
import profileRoutes from './routes/profile.js';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { auth, agent, lister } from './middleware/auth.js';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { pool } from './db.js';
import { savePhoto, sendPhoto } from './photos.js';
import authRoutes from './routes/auth.js';
import { site } from './site.js';
import featuredRoutes from './routes/featured.js';
import passwordRoutes from './routes/password.js';
import otpRoutes, { checkSignup } from './routes/otp.js';
import propertyRoutes from './routes/properties.js';
import wantRoutes from './routes/wants.js';
import bizRoutes, { planLimit } from './routes/biz.js';
import trustRoutes from './routes/trust.js';
import detailRoutes from './routes/details.js';
import reportRoutes from './routes/reports.js';
import enquiryRoutes from './routes/enquiries.js';

dotenv.config();

const app = express();

site(app);
app.use(helmet());

app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174').split(',')
}));

app.use(express.json({ limit: '100kb' }));
app.post('/api/auth/register', checkAccount);
app.use(accountSession);
app.use(security);
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 900, message: { message: 'Too many requests. Try again later.' } }));
app.use('/api/upload', rateLimit({ windowMs: 60 * 60 * 1000, limit: 60, message: { message: 'Too many uploads. Try again later.' } }));

const loginLimiter = rateLimit({
  skipSuccessfulRequests: true,
  windowMs: 15 * 60 * 1000,
  limit: 15, // login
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
    if (b[k] && !(Number.isInteger(Number(b[k])) && Number(b[k]) >= 0 && Number(b[k]) <= (k === 'area_sqft' ? 500000000 : 1000000))) return bad(k + ' must be a whole number, 0 or more');
  }
  if (b.image_url && !/^https?:\/\//i.test(b.image_url)) return bad('Image URL must start with http or https');
  next();
}
app.use('/api/properties', checkListing);

const uploadDir = fileURLToPath(new URL('../uploads/', import.meta.url));
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', (req, res, next) => {
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(uploadDir));
app.get('/uploads/:name', sendPhoto);

app.post('/api/upload', auth, lister,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }),
  (req, res, next) => {
    const b = req.body;
    let ext = null;
    if (Buffer.isBuffer(b) && b.length > 12) {
      if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ext = 'jpg';
      else if (b.toString('hex', 0, 4) === '89504e47') ext = 'png';
      else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') ext = 'webp';
    }
    if (!ext) return res.status(400).json({ message: 'Only JPG, PNG or WEBP photos are allowed' });
    const name = crypto.randomUUID() + '.' + ext;
    savePhoto(name, b).then(() => res.status(201).json({ url: req.protocol + '://' + req.get('host') + '/uploads/' + name })).catch(next);
  });
app.use('/api/upload', (err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Photo must be under 3 MB' });
  next(err);
});

app.use('/api/account', accountRoutes);
app.post('/api/enquiries', notifyEnquiry);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/console', consoleRoutes);
app.use('/api/verify', verifyRoutes);
app.post('/api/auth/register', checkSignup);
app.use('/api/otp', otpRoutes);
app.use('/api/auth', passwordRoutes);
app.use('/api/featured', featuredRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/properties', planLimit);
app.use('/api/properties', propertyRoutes);
app.use('/api/wants', wantRoutes);
app.use('/api/biz', bizRoutes);
app.use('/api/trust', trustRoutes);
app.use('/api/details', detailRoutes);
app.use('/api/reports', reportRoutes);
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
