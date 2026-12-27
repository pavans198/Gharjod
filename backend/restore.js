import fs from 'fs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
dotenv.config();
const db = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'estatehub', dateStrings: true
});

// usage: node restore.js backups/<folder>   (only into an empty database)
const folder = process.argv[2];
if (!folder || !fs.existsSync(folder + '/data.json')) { console.log('Give a backup folder'); process.exit(1); }
const data = JSON.parse(fs.readFileSync(folder + '/data.json', 'utf8'));
for (const name of Object.keys(data)) {
  const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM ??', [name]);
  if (total) { console.log('STOP: table ' + name + ' is not empty'); process.exit(1); }
}
await db.query('SET FOREIGN_KEY_CHECKS = 0');
await db.beginTransaction();
for (const [name, rows] of Object.entries(data)) {
  for (const row of rows) await db.query('INSERT INTO ?? SET ?', [name, row]);
}
await db.commit();
await db.query('SET FOREIGN_KEY_CHECKS = 1');
if (fs.existsSync(folder + '/uploads')) fs.cpSync(folder + '/uploads', 'uploads', { recursive: true });
console.log('Restore finished');
await db.end();
