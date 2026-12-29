import fs from 'fs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

// copies the database on this computer to the online database in .env.cloud
const read = file => (fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {});
const local = read('.env'), online = read('.env.cloud');
if (!online.DB_HOST || !online.DB_USER || !online.DB_PASSWORD) { console.log('STOP: fill DB_HOST, DB_USER and DB_PASSWORD in backend/.env.cloud'); process.exit(1); }
const open = (c, database) => mysql.createConnection({
  host: c.DB_HOST || 'localhost', port: Number(c.DB_PORT || 3306), user: c.DB_USER || 'root', password: c.DB_PASSWORD || '',
  database, dateStrings: true, charset: 'utf8mb4',
  ssl: c.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined
});
const name = online.DB_NAME || 'estatehub';
let from, to;
try {
  from = await open(local, local.DB_NAME || 'estatehub');
  to = await open(online);
  await to.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4', [name]);
  await to.query('USE ??', [name]);
  // same time zone on both sides so saved times do not shift
  const [[zone]] = await from.query('SELECT TIMEDIFF(NOW(), UTC_TIMESTAMP()) AS d');
  const offset = (zone.d.startsWith('-') ? zone.d.slice(0, 6) : '+' + zone.d.slice(0, 5));
  await to.query('SET time_zone = ?', [offset]);
  await to.query('SET FOREIGN_KEY_CHECKS = 0');
  const [tables] = await from.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
  for (const row of tables) {
    const table = Object.values(row)[0];
    const [[made]] = await from.query('SHOW CREATE TABLE ??', [table]);
    await to.query(made['Create Table'].replace('CREATE TABLE', 'CREATE TABLE IF NOT EXISTS'));
    const [[{ total }]] = await to.query('SELECT COUNT(*) AS total FROM ??', [table]);
    if (total) { console.log(table + ': already has data, skipped'); continue; }
    const [rows] = await from.query('SELECT * FROM ??', [table]);
    if (rows.length) {
      const columns = Object.keys(rows[0]);
      const value = v => (v && typeof v === 'object' && !Buffer.isBuffer(v) ? JSON.stringify(v) : v);
      for (let i = 0; i < rows.length; i += 200) await to.query('INSERT INTO ?? (??) VALUES ?', [table, columns, rows.slice(i, i + 200).map(r => columns.map(c => value(r[c])))]);
    }
    console.log(table + ': ' + rows.length + ' rows copied');
  }
  await to.query('SET FOREIGN_KEY_CHECKS = 1');
  console.log('DONE - online database is ready');
} catch (error) {
  console.log('STOP: ' + error.message);
  process.exitCode = 1;
}
await from?.end();
await to?.end();
