CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY NOT NULL,
  subject TEXT NOT NULL CHECK (subject IN ('english', 'math', 'science')),
  topic TEXT NOT NULL,
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS questions_subject_topic_idx
  ON questions(subject, topic);

CREATE TABLE IF NOT EXISTS issued_questions (
  user_id TEXT NOT NULL,
  question_id TEXT NOT NULL REFERENCES questions(id),
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS issued_questions_user_idx
  ON issued_questions(user_id, issued_at);
