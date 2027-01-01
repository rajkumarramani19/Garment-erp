-- Jia's own small database (binding JIA). It holds only who to alert and what was already told.
CREATE TABLE IF NOT EXISTS devices (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, site TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS told (what TEXT PRIMARY KEY);
