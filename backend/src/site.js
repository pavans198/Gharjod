import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import { fileURLToPath } from 'url';

// In production this one server gives both the website and the API
export function site(app) {
  if (process.env.NODE_ENV !== 'production') return;
  app.set('trust proxy', 1);
  const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
  if (!fs.existsSync(dist + 'index.html')) return console.error('Website not built: run npm run build first');
  const pages = express.Router();
  pages.use(helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: { directives: {
      scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client', 'https://checkout.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://accounts.google.com/gsi/', 'https://*.razorpay.com'],
      frameSrc: ["https://accounts.google.com/gsi/", 'https://*.razorpay.com'],
      upgradeInsecureRequests: null
    } }
  }));
  pages.use(express.static(dist));
  pages.use((req, res, next) => (req.method === 'GET' ? res.sendFile(dist + 'index.html') : next()));
  app.use((req, res, next) => (/^\/(api|uploads)(\/|$)/.test(req.path) ? next() : pages(req, res, next)));
}
