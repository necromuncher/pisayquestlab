CREATE TABLE IF NOT EXISTS verified_purchases (
  purchase_token TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  product_id TEXT NOT NULL CHECK (product_id IN ('stars_50', 'stars_150', 'pro_ad_free')),
  granted_stars INTEGER NOT NULL DEFAULT 0 CHECK (granted_stars >= 0),
  verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS verified_purchases_user_idx
  ON verified_purchases(user_id, verified_at);

CREATE TABLE IF NOT EXISTS user_entitlements (
  user_id TEXT PRIMARY KEY NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0 CHECK (stars >= 0),
  is_pro INTEGER NOT NULL DEFAULT 0 CHECK (is_pro IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
