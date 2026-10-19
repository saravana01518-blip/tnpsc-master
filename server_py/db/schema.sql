-- ============================================================================
-- TNPSC Master — Production MySQL 8.0+ Schema
-- Complete relational data model with utf8mb4 for Tamil and English content.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS tnpsc_master
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE tnpsc_master;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS quiz_answers;
DROP TABLE IF EXISTS quiz_sessions;
DROP TABLE IF EXISTS options;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS topics;
DROP TABLE IF EXISTS exam_subjects;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS exams;
DROP TABLE IF EXISTS user_stats;
DROP TABLE IF EXISTS user_preferences;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
-- 1. EXAMS & SUBJECTS HIERARCHY
-- ---------------------------------------------------------------------------

CREATE TABLE exams (
  id          VARCHAR(32)  NOT NULL,
  num_label   VARCHAR(8)   NOT NULL,          -- 'I', 'II', 'IIA', 'IV', 'V'
  name_en     VARCHAR(120) NOT NULL,
  name_ta     VARCHAR(160) NOT NULL,
  order_index INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE subjects (
  id          VARCHAR(32)  NOT NULL,
  name_en     VARCHAR(120) NOT NULL,
  name_ta     VARCHAR(160) NOT NULL,
  icon_path   VARCHAR(512) NULL,              -- SVG path 'd' for mobile UI cards
  order_index INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- 2. USERS, PREFERENCES & STATS
-- ---------------------------------------------------------------------------

CREATE TABLE users (
  id             VARCHAR(36)  NOT NULL,       -- UUID string
  full_name      VARCHAR(120) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  mobile         VARCHAR(20)  NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('learner', 'admin') NOT NULL DEFAULT 'learner',
  target_exam_id VARCHAR(32)  NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_mobile (mobile),
  KEY ix_users_target_exam (target_exam_id),
  CONSTRAINT fk_users_target_exam
    FOREIGN KEY (target_exam_id) REFERENCES exams (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE user_preferences (
  user_id                VARCHAR(36)            NOT NULL,
  language_mode          ENUM('en', 'ta', 'both') NOT NULL DEFAULT 'en',
  timer_default          BOOLEAN                NOT NULL DEFAULT TRUE,
  default_question_count INT                    NOT NULL DEFAULT 10,
  reveal_after_answer    BOOLEAN                NOT NULL DEFAULT TRUE,
  dark_mode              BOOLEAN                NOT NULL DEFAULT FALSE,
  updated_at             TIMESTAMP              NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT ck_pref_question_count CHECK (default_question_count BETWEEN 1 AND 200),
  CONSTRAINT fk_prefs_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE user_stats (
  user_id               VARCHAR(36) NOT NULL,
  streak_days           INT         NOT NULL DEFAULT 0,
  last_active_date      DATE        NULL,
  total_quizzes         INT         NOT NULL DEFAULT 0,
  total_questions       INT         NOT NULL DEFAULT 0,
  total_correct         INT         NOT NULL DEFAULT 0,
  total_time_spent_secs INT         NOT NULL DEFAULT 0,
  updated_at            TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_stats_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- 3. QUESTIONS & OPTIONS
-- ---------------------------------------------------------------------------

CREATE TABLE questions (
  id               INT                            NOT NULL AUTO_INCREMENT,
  topic_id         INT                            NOT NULL,
  difficulty_level ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
  text_en          TEXT                           NOT NULL,
  text_ta          TEXT                           NOT NULL,
  explanation_en   TEXT                           NULL,
  explanation_ta   TEXT                           NULL,
  samacheer_ref    VARCHAR(120)                   NULL,
  memory_tip_en    VARCHAR(512)                   NULL,
  memory_tip_ta    VARCHAR(512)                   NULL,
  pyq_year         INT                            NULL,
  is_active        BOOLEAN                        NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMP                      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_questions_topic (topic_id, is_active),
  KEY ix_questions_difficulty (difficulty_level),
  CONSTRAINT fk_questions_topic
    FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE options (
  id             INT         NOT NULL AUTO_INCREMENT,
  question_id    INT         NOT NULL,
  text_en        TEXT        NOT NULL,
  text_ta        TEXT        NOT NULL,
  is_correct     BOOLEAN     NOT NULL DEFAULT FALSE,
  order_index    INT         NOT NULL DEFAULT 0,
  -- Generated column to enforce at most one correct option per question
  correct_marker INT         GENERATED ALWAYS AS (IF(is_correct, 1, NULL)) STORED,
  PRIMARY KEY (id),
  KEY ix_options_question (question_id, order_index),
  UNIQUE KEY uq_one_correct_per_question (question_id, correct_marker),
  CONSTRAINT fk_options_question
    FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- 4. QUIZ SESSIONS & ATTEMPTS
-- ---------------------------------------------------------------------------

CREATE TABLE quiz_sessions (
  id                VARCHAR(36) NOT NULL,     -- UUID string
  user_id           VARCHAR(36) NOT NULL,
  exam_id           VARCHAR(32) NOT NULL,
  subject_id        VARCHAR(32) NULL,
  topic_id          INT         NULL,
  quiz_type         ENUM('PRACTICE', 'MOCK_TEST', 'DAILY_CHALLENGE', 'PYQ', 'TOPIC_TEST', 'REVISION') NOT NULL DEFAULT 'PRACTICE',
  question_count    INT         NOT NULL DEFAULT 0,
  time_taken_secs   INT         NOT NULL DEFAULT 0,
  completed_at      TIMESTAMP   NULL,
  created_at        TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_sessions_user (user_id, completed_at, created_at),
  KEY ix_sessions_exam (exam_id),
  KEY ix_sessions_subject (subject_id),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_exam
    FOREIGN KEY (exam_id) REFERENCES exams (id) ON DELETE RESTRICT,
  CONSTRAINT fk_sessions_subject
    FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE SET NULL,
  CONSTRAINT fk_sessions_topic
    FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE quiz_answers (
  id                 INT         NOT NULL AUTO_INCREMENT,
  session_id         VARCHAR(36) NOT NULL,
  question_id        INT         NOT NULL,
  selected_option_id INT         NULL,
  order_index        INT         NOT NULL DEFAULT 0,
  is_correct         BOOLEAN     NULL,
  answered_at        TIMESTAMP   NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_session_question (session_id, question_id),
  KEY ix_answers_session (session_id, order_index),
  CONSTRAINT fk_answers_session
    FOREIGN KEY (session_id) REFERENCES quiz_sessions (id) ON DELETE CASCADE,
  CONSTRAINT fk_answers_question
    FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE RESTRICT,
  CONSTRAINT fk_answers_option
    FOREIGN KEY (selected_option_id) REFERENCES options (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
