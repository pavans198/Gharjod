import fs from 'fs';
import { pool } from './src/db.js';
import { savePhoto } from './src/photos.js';

// copies the photos already on this computer into the database
console.log('Database: ' + (process.env.DB_HOST || 'localhost'));
try {
  const names = fs.existsSync('uploads') ? fs.readdirSync('uploads').filter(n => /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(n)) : [];
  for (const name of names) await savePhoto(name, fs.readFileSync('uploads/' + name));
  console.log('DONE - ' + names.length + ' photos saved in the database');
} catch (error) {
  console.log('STOP: ' + error.message);
  process.exitCode = 1;
}
await pool.end();
