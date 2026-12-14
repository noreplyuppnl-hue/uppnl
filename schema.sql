CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  link TEXT DEFAULT '#',
  is_new INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reg_no TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  father_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT,
  scheme_name TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now', '+5 hours', '+30 minutes'))
);

INSERT INTO notices (title, link, is_new) VALUES 
('वर्ष 2026-27 के लिए विभिन्न पदों एवं प्रशिक्षण कार्यक्रमों हेतु ऑनलाइन आवेदन प्रारंभ।', '#applyModal', 1),
('नवीन प्रशिक्षण केंद्र पंजीकरण हेतु दिशा-निर्देश जारी किए गए हैं।', '#', 1);