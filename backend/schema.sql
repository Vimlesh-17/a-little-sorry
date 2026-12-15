CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY NOT NULL,
  timestamp TEXT NOT NULL,
  response_json TEXT NOT NULL CHECK (json_valid(response_json))
);
