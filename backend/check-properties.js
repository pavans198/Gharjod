import dotenv from "dotenv";
dotenv.config();

import { pool } from "./src/db.js";

try {
  const [rows] = await pool.execute(
    "SELECT id, user_id, title, purpose, property_type, price, location, status, created_at FROM properties ORDER BY id DESC LIMIT 5"
  );

  console.table(rows);
} catch (error) {
  console.error("Database query failed:", error.message);
} finally {
  await pool.end();
}
