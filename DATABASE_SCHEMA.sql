-- SkillMatrix. Локальная схема SQLite по моделям SQLAlchemy из storage.py.
-- Начальную конфигурацию загружает storage.setup() из catalog.seed().
PRAGMA foreign_keys = ON;
BEGIN;

-- Учётные записи. У локального пользователя поле email содержит
-- служебный идентификатор. В state находятся профиль и результаты обучения.
CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER NOT NULL PRIMARY KEY,
    email VARCHAR(240),
    password VARCHAR,
    nonce VARCHAR,
    state JSON,
    UNIQUE (email)
);

-- Версии требований к навыкам, банка вопросов и параметров расчёта.
CREATE TABLE IF NOT EXISTS versions (
    id INTEGER NOT NULL PRIMARY KEY,
    config JSON
);

-- Лабораторные эксперименты. История диагностики хранится в accounts.state.
CREATE TABLE IF NOT EXISTS events (
    id INTEGER NOT NULL PRIMARY KEY,
    owner INTEGER,
    version INTEGER,
    kind VARCHAR,
    payload JSON,
    FOREIGN KEY(owner) REFERENCES accounts(id),
    FOREIGN KEY(version) REFERENCES versions(id)
);

-- SQLite индексирует первичные ключи и создаёт уникальный индекс для email.
-- Индекс владельца используется при получении списка запусков пользователя.
CREATE INDEX IF NOT EXISTS ix_events_owner ON events(owner);
COMMIT;

-- 1. Какой профиль выбран и сколько попыток сохранено по всем профилям?
-- В примерах 1 и 3 число 1 обозначает идентификатор пользователя.
SELECT id, json_extract(state, '$.profile') AS profile,
       json_array_length(state, '$.history') AS attempt_count,
       json_array_length(state, '$.done') AS completed_blocks
FROM accounts
WHERE id = 1;

-- 2. Сколько вопросов содержит последняя версия конфигурации?
SELECT id AS version_id, json_array_length(config, '$.bank') AS question_count
FROM versions
ORDER BY id DESC
LIMIT 1;

-- 3. С какими параметрами пользователь запускал последние эксперименты?
SELECT e.id AS run_id, e.version AS version_id,
       json_extract(e.payload, '$.args') AS parameters
FROM events AS e
WHERE e.owner = 1 AND e.kind = 'lab'
ORDER BY e.id DESC
LIMIT 25;
