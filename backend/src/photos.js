import { pool } from './db.js';

// photos are kept in the database, so they stay after the online server restarts
let ready;
const setup = () => (ready ||= pool.query('CREATE TABLE IF NOT EXISTS photos (name VARCHAR(60) PRIMARY KEY, data MEDIUMBLOB NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)')
  .catch(error => { ready = null; throw error; }));

export async function savePhoto(name, data) {
  await setup();
  await pool.query('INSERT IGNORE INTO photos (name, data) VALUES (?, ?)', [name, data]);
}

export async function sendPhoto(req, res, next) {
  const match = /^[0-9a-f-]{36}\.(jpg|png|webp)$/.exec(req.params.name);
  if (!match) return next();
  try {
    await setup();
    const [[photo]] = await pool.query('SELECT data FROM photos WHERE name = ?', [req.params.name]);
    if (!photo) return next();
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(match[1]).send(photo.data);
  } catch (error) { next(error); }
}
