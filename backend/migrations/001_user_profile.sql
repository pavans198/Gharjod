-- Extra account details. Existing tables are not changed.
CREATE TABLE IF NOT EXISTS user_profile (
  user_id INT PRIMARY KEY,
  google_sub VARCHAR(64) NULL UNIQUE,
  picture VARCHAR(255) NULL,
  has_password TINYINT NOT NULL DEFAULT 1,
  email_verified TINYINT NOT NULL DEFAULT 0,
  notify_enquiry TINYINT NOT NULL DEFAULT 1,
  notify_copy TINYINT NOT NULL DEFAULT 0,
  logout_all_at BIGINT NOT NULL DEFAULT 0,
  last_login DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
