-- TNPSC Master — MySQL 8.0.13+ schema
-- Generated from the "TNPSC Master Data Model" ER diagram (er-diagram.html).
--
-- Engine notes:
--   * InnoDB + utf8mb4_0900_ai_ci throughout (Tamil content lives in every text column).
--   * UUID PKs are CHAR(36) with DEFAULT (UUID()); the API also passes explicit UUIDs
--     so it can return the id without a second round trip.
--   * MySQL has no partial unique index, so the "exactly one correct option"
--     rule from the diagram is enforced with a generated NULL-able column
--     (NULLs do not collide in a UNIQUE index) -- see options.correct_marker.

CREATE DATABASE IF NOT EXISTS tnpsc_master
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE tnpsc_master;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS quiz_answers, quiz_sessions, options, questions, topics,
                     exam_subjects, subjects, exams, user_stats, user_preferences, users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
-- CONTENT HIERARCHY
-- ---------------------------------------------------------------------------

CREATE TABLE exams (
  id          VARCHAR(32)  NOT NULL,
  num_label   VARCHAR(8)   NOT NULL,          -- 'I', 'II', 'IIA', 'IV', 'V'
  name_en     VARCHAR(120) NOT NULL,
  name_ta     VARCHAR(160) NOT NULL,
  order_index INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE subjects (
  id          VARCHAR(32)  NOT NULL,
  name_en     VARCHAR(120) NOT NULL,
  name_ta     VARCHAR(160) NOT NULL,
  icon_path   VARCHAR(512) NULL,              -- SVG path 'd' used by the app cards
  order_index INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE exam_subjects (
  id         INT          NOT NULL AUTO_INCREMENT,
  exam_id    VARCHAR(32)  NOT NULL,
  subject_id VARCHAR(32)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_exam_subject (exam_id, subject_id),
  KEY ix_exam_subjects_subject (subject_id),
  CONSTRAINT fk_exam_subjects_exam
    FOREIGN KEY (exam_id) REFERENCES exams (id) ON DELETE CASCADE,
  CONSTRAINT fk_exam_subjects_subject
    FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE topics (
  id          INT          NOT NULL AUTO_INCREMENT,
  subject_id  VARCHAR(32)  NOT NULL,
  name_en     VARCHAR(160) NOT NULL,
  name_ta     VARCHAR(200) NOT NULL,
  order_index INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_topics_subject (subject_id, order_index),
  UNIQUE KEY uq_topic_name (subject_id, name_en),
  CONSTRAINT fk_topics_subject
    FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- USERS & PREFERENCES
-- ---------------------------------------------------------------------------

CREATE TABLE users (
  id             CHAR(36)     NOT NULL DEFAULT (UUID()),
  full_name      VARCHAR(120) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  mobile         VARCHAR(20)  NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,       -- bcrypt / argon2id, never a raw password
  target_exam_id VARCHAR(32)  NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_mobile (mobile),
  KEY ix_users_target_exam (target_exam_id),
  CONSTRAINT fk_users_target_exam
    FOREIGN KEY (target_exam_id) REFERENCES exams (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE user_preferences (
  user_id                CHAR(36)               NOT NULL,
  language_mode          ENUM('EN','TA','BOTH') NOT NULL DEFAULT 'EN',
  timer_default          BOOLEAN                NOT NULL DEFAULT TRUE,
  default_question_count INT                    NOT NULL DEFAULT 10,
  reveal_after_answer    BOOLEAN                NOT NULL DEFAULT TRUE,
  dark_mode              BOOLEAN                NOT NULL DEFAULT FALSE,
  updated_at             TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT ck_pref_question_count CHECK (default_question_count BETWEEN 1 AND 200),
  CONSTRAINT fk_prefs_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE user_stats (
  user_id                   CHAR(36)  NOT NULL,
  streak_days               INT       NOT NULL DEFAULT 0,
  quizzes_done              INT       NOT NULL DEFAULT 0,
  total_questions_attempted INT       NOT NULL DEFAULT 0,
  total_correct             INT       NOT NULL DEFAULT 0,
  last_active_date          DATE      NULL,
  updated_at                TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_stats_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- QUESTION BANK
-- ---------------------------------------------------------------------------

CREATE TABLE questions (
  id               INT NOT NULL AUTO_INCREMENT,
  topic_id         INT NOT NULL,
  difficulty_level ENUM('EASY','MEDIUM','HARD') NOT NULL DEFAULT 'MEDIUM',
  text_en          TEXT NOT NULL,
  text_ta          TEXT NOT NULL,
  explanation_en   TEXT NULL,
  explanation_ta   TEXT NULL,
  samacheer_ref    VARCHAR(160) NULL,          -- e.g. 'Std 7 Tamil, Unit 2'
  memory_tip_en    TEXT NULL,
  memory_tip_ta    TEXT NULL,
  pyq_year         SMALLINT NULL,              -- set for Previous Year Questions
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_questions_topic (topic_id, is_active),
  KEY ix_questions_pyq (pyq_year),
  CONSTRAINT fk_questions_topic
    FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE options (
  id          INT NOT NULL AUTO_INCREMENT,
  question_id INT NOT NULL,
  text_en     TEXT NOT NULL,
  text_ta     TEXT NOT NULL,
  is_correct  BOOLEAN NOT NULL DEFAULT FALSE,
  order_index INT NOT NULL DEFAULT 0,
  -- MySQL has no partial unique index. This generated column is 1 for the
  -- correct option and NULL otherwise; NULLs never collide in a UNIQUE index,
  -- so a question can hold at most one correct option.
  correct_marker TINYINT GENERATED ALWAYS AS (IF(is_correct, 1, NULL)) STORED,
  PRIMARY KEY (id),
  KEY ix_options_question (question_id, order_index),
  UNIQUE KEY uq_one_correct_option (question_id, correct_marker),
  CONSTRAINT fk_options_question
    FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- USER SESSIONS
-- ---------------------------------------------------------------------------

CREATE TABLE quiz_sessions (
  id              CHAR(36) NOT NULL DEFAULT (UUID()),
  user_id         CHAR(36) NOT NULL,
  exam_id         VARCHAR(32) NOT NULL,
  -- The diagram stops at exam_id. The app's flow is exam -> subject -> unit ->
  -- topic, and the result screen breaks accuracy down per topic, so the chosen
  -- subject/topic are stored here too. See WIRING.md, "Deviations from the diagram".
  subject_id      VARCHAR(32) NULL,
  topic_id        INT NULL,
  quiz_type       ENUM('DAILY_CHALLENGE','PRACTICE','MOCK_TEST','TOPIC_TEST','REVISION','PYQ')
                    NOT NULL DEFAULT 'PRACTICE',
  question_count  INT NOT NULL DEFAULT 0,
  time_taken_secs INT NOT NULL DEFAULT 0,
  completed_at    TIMESTAMP NULL,             -- NULL while the attempt is in progress
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_sessions_user_created (user_id, created_at),
  KEY ix_sessions_exam (exam_id),
  KEY ix_sessions_subject (subject_id),
  KEY ix_sessions_topic (topic_id),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_exam
    FOREIGN KEY (exam_id) REFERENCES exams (id) ON DELETE RESTRICT,
  CONSTRAINT fk_sessions_subject
    FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE SET NULL,
  CONSTRAINT fk_sessions_topic
    FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE quiz_answers (
  id                 CHAR(36) NOT NULL DEFAULT (UUID()),
  session_id         CHAR(36) NOT NULL,
  question_id        INT NOT NULL,
  selected_option_id INT NULL,                -- NULL = skipped
  is_correct         BOOLEAN NOT NULL DEFAULT FALSE,
  -- The whole pool is written when the attempt opens, so the row's position in
  -- the paper has to be stored: the PK is a random UUID and answered_at moves
  -- as questions are answered, so neither can carry question order.
  order_index        INT NOT NULL DEFAULT 0,
  answered_at        TIMESTAMP NULL DEFAULT NULL,  -- NULL until the learner picks
  PRIMARY KEY (id),
  UNIQUE KEY uq_session_question (session_id, question_id),
  KEY ix_answers_session (session_id, order_index),
  KEY ix_answers_question (question_id),
  KEY ix_answers_option (selected_option_id),
  CONSTRAINT fk_answers_session
    FOREIGN KEY (session_id) REFERENCES quiz_sessions (id) ON DELETE CASCADE,
  CONSTRAINT fk_answers_question
    FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE,
  CONSTRAINT fk_answers_option
    FOREIGN KEY (selected_option_id) REFERENCES options (id) ON DELETE SET NULL
) ENGINE=InnoDB;
