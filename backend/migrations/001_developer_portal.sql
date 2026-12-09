ALTER TABLE developers
  ADD COLUMN id_user INT NULL,
  ADD UNIQUE KEY uq_developers_id_user (id_user),
  ADD CONSTRAINT fk_developers_user
    FOREIGN KEY (id_user) REFERENCES users (id_user)
    ON DELETE SET NULL;

ALTER TABLE inquiries
  MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Menunggu';

ALTER TABLE site_visits
  MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'Menunggu Konfirmasi';
