-- Chess Platform — database schema
-- Run via: npm run migrate  (from /server)
--
-- Safe to re-run: uses CREATE TABLE IF NOT EXISTS.
-- The target database itself is created/selected by migrate.js (from DB_NAME),
-- not hardcoded here, since hosts like Railway provision it under their own name.

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username      VARCHAR(32)  NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,          -- bcrypt hash (~60 chars)
  rating        INT UNSIGNED NOT NULL DEFAULT 1200,
  bio           VARCHAR(280) NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- games
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS games (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  white_player_id INT UNSIGNED NULL,
  black_player_id INT UNSIGNED NULL,
  pgn             MEDIUMTEXT   NULL,
  result          VARCHAR(15)  NULL,            -- e.g. '1-0', '0-1', '1/2-1/2', '*'
  time_control    VARCHAR(20)  NULL,            -- e.g. '5+0', '10+5'
  is_rated        TINYINT(1)   NOT NULL DEFAULT 0,
  is_private      TINYINT(1)   NOT NULL DEFAULT 0, -- room-code "play a friend" game
  started_at      TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at        TIMESTAMP    NULL,
  PRIMARY KEY (id),
  KEY idx_games_white (white_player_id),
  KEY idx_games_black (black_player_id),
  CONSTRAINT fk_games_white FOREIGN KEY (white_player_id)
    REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_games_black FOREIGN KEY (black_player_id)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- rating_history (one row per user per rated game, for a future rating graph)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rating_history (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  rating      INT UNSIGNED NOT NULL,          -- resulting rating after this game
  game_id     INT UNSIGNED NULL,
  recorded_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_rating_history_user (user_id),
  CONSTRAINT fk_rating_history_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_rating_history_game FOREIGN KEY (game_id)
    REFERENCES games (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- friends (friend requests + accepted friendships)
--   requester = user_id, addressee = friend_id
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS friends (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,             -- requester
  friend_id  INT UNSIGNED NOT NULL,             -- addressee
  status     ENUM('pending','accepted') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_friend_pair (user_id, friend_id),
  KEY idx_friends_user (user_id),
  KEY idx_friends_friend (friend_id),
  CONSTRAINT fk_friends_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_friends_friend FOREIGN KEY (friend_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- puzzles
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS puzzles (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  fen            VARCHAR(120) NOT NULL,
  solution_moves TEXT         NOT NULL,         -- space-separated UCI moves
  rating         INT UNSIGNED NULL,
  theme          VARCHAR(255) NULL,             -- comma-separated themes
  PRIMARY KEY (id),
  KEY idx_puzzles_rating (rating)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- puzzle_attempts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS puzzle_attempts (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  puzzle_id    INT UNSIGNED NOT NULL,
  solved       BOOLEAN      NOT NULL DEFAULT FALSE,
  attempted_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_attempts_user (user_id),
  KEY idx_attempts_puzzle (puzzle_id),
  CONSTRAINT fk_attempts_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_attempts_puzzle FOREIGN KEY (puzzle_id)
    REFERENCES puzzles (id) ON DELETE CASCADE
) ENGINE=InnoDB;
