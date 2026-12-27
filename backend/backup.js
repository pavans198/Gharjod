import fs from 'fs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
dotenv.config();
const db = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'estatehub', dateStrings: true
});

const [tables] = await db.query('SHOW TABLES');
const data = {};
for (const row of tables) {
  const name = Object.values(row)[0];
  [data[name]] = await db.query('SELECT * FROM ??', [name]);
}
const folder = 'backups/' + new Date().toISOString().replace(/[:.]/g, '-');
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(folder + '/data.json', JSON.stringify(data, null, 2));
if (fs.existsSync('uploads')) fs.cpSync('uploads', folder + '/uploads', { recursive: true });
for (const [name, rows] of Object.entries(data)) console.log(name + ': ' + rows.length + ' rows');
console.log('Backup saved in backend/' + folder);
await db.end();
