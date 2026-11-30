-- =============================================================================
-- SUTech Course Notice Board - database schema
--
-- Idempotent: safe to run on every backend start. It is executed by
-- src/db/init.js inside a transaction that holds a PostgreSQL advisory lock,
-- so several backend replicas starting at the same time cannot race.
-- It can also be applied manually:  psql -f schema.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name     VARCHAR(120) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('instructor', 'student')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS announcements (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title         VARCHAR(200) NOT NULL,
    description   TEXT         NOT NULL,
    course_code   VARCHAR(20)  NOT NULL,
    course_name   VARCHAR(150) NOT NULL,
    priority      VARCHAR(10)  NOT NULL DEFAULT 'normal'
                  CHECK (priority IN ('normal', 'important', 'urgent')),
    is_published  BOOLEAN      NOT NULL DEFAULT FALSE,
    published_at  TIMESTAMPTZ,
    instructor_id INTEGER      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- A published announcement must always carry its publication date.
    CONSTRAINT published_has_date CHECK (is_published = FALSE OR published_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_announcements_published
    ON announcements (is_published, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_announcements_instructor
    ON announcements (instructor_id);

CREATE INDEX IF NOT EXISTS idx_announcements_course
    ON announcements (course_code);
