-- PayLow demo database
-- Tested structure: SQLite 3
-- For production, replace demo password hashes and add server-side validation.

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS cards;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'blocked')),
    role TEXT NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    card_token TEXT NOT NULL UNIQUE,
    last_four TEXT NOT NULL CHECK (length(last_four) = 4),
    expiry TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'blocked')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    details TEXT,
    amount INTEGER NOT NULL CHECK (amount >= 0),
    type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
    status TEXT NOT NULL DEFAULT 'completed'
        CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_cards_user_id ON cards(user_id);
CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_created_at ON transactions(created_at);

-- Demo users. Replace these hashes before using real accounts.
INSERT INTO users (name, phone, password_hash, balance, status, role) VALUES
    ('Администратор', '+998 90 000 00 00', '$2y$10$replaceWithGeneratedPasswordHash', 1000000, 'active', 'admin'),
    ('Алина Рахимова', '+998 90 111 22 33', '$2y$10$replaceWithGeneratedPasswordHash', 125000, 'active', 'user'),
    ('Дмитрий Иванов', '+998 93 222 33 44', '$2y$10$replaceWithGeneratedPasswordHash', 480000, 'active', 'user'),
    ('Сардор Усманов', '+998 99 333 44 55', '$2y$10$replaceWithGeneratedPasswordHash', 0, 'blocked', 'user'),
    ('Малика Азимова', '+998 97 444 55 66', '$2y$10$replaceWithGeneratedPasswordHash', 315000, 'active', 'user');

INSERT INTO cards (user_id, card_token, last_four, expiry, owner_name) VALUES
    (2, 'demo_token_86001234', '9012', '12/30', 'ALINA RAXIMOVA'),
    (3, 'demo_token_86005678', '5678', '08/29', 'DMITRY IVANOV');

INSERT INTO transactions (user_id, title, details, amount, type, status) VALUES
    (2, 'Пополнение баланса', 'Через PayLow', 50000, 'income', 'completed'),
    (2, 'Мобильная связь', 'Счёт 998901112233', 30000, 'expense', 'completed'),
    (3, 'Перевод', '+998 90 111 22 33', 75000, 'transfer', 'completed');

CREATE VIEW user_summary AS
SELECT
    u.id,
    u.name,
    u.phone,
    u.balance,
    u.status,
    u.role,
    u.created_at,
    COUNT(DISTINCT c.id) AS card_count,
    COUNT(t.id) AS transaction_count
FROM users u
LEFT JOIN cards c ON c.user_id = u.id
LEFT JOIN transactions t ON t.user_id = u.id
GROUP BY u.id, u.name, u.phone, u.balance, u.status, u.role, u.created_at;