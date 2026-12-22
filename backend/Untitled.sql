USE estatehub;

ALTER TABLE enquiries
ADD COLUMN user_id INT NULL,
ADD CONSTRAINT fk_enquiries_user
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE SET NULL;