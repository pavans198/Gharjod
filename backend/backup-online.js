import fs from 'fs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

// saves the online database and photos to this computer
const c = dotenv.parse(fs.readFileSync('.env.cloud'));
let db;
try {
  db = await mysql.createConnection({
    host: c.DB_HOST, port: Number(c.DB_PORT || 3306), user: c.DB_USER, password: c.DB_PASSWORD,
    database: c.DB_NAME || 'estatehub', dateStrings: true, charset: 'utf8mb4',
    ssl: c.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined
  });
  await db.query("SET time_zone = '+05:30'");
  const folder = 'backups/online-' + new Date().toISOString().replace(/[:.]/g, '-');
  fs.mkdirSync(folder + '/uploads', { recursive: true });
  const [tables] = await db.query('SHOW TABLES');
  const data = {};
  for (const row of tables) {
    const table = Object.values(row)[0];
    if (table === 'photos') {
      const [list] = await db.query('SELECT name FROM photos');
      for (const { name } of list) {
        const [[photo]] = await db.query('SELECT data FROM photos WHERE name = ?', [name]);
        fs.writeFileSync(folder + '/uploads/' + name, photo.data);
      }
      console.log('photos: ' + list.length + ' files');
      continue;
    }
    const [rows] = await db.query('SELECT * FROM ??', [table]);
    for (const r of rows) for (const k in r) if (r[k] && typeof r[k] === 'object') r[k] = JSON.stringify(r[k]);
    data[table] = rows;
    console.log(table + ': ' + rows.length + ' rows');
  }
  fs.writeFileSync(folder + '/data.json', JSON.stringify(data, null, 2));
  console.log('DONE - backup saved in backend/' + folder);
} catch (error) {
  console.log('STOP: ' + error.message);
  process.exitCode = 1;
}
await db?.end();
