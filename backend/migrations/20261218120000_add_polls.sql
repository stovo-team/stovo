CREATE TABLE IF NOT EXISTS polls (
    id text PRIMARY KEY,
    chat_id text NOT NULL,
    message_id text NOT NULL UNIQUE,
    question text NOT NULL,
    is_anonymous boolean NOT NULL DEFAULT false,
    allow_multiple boolean NOT NULL DEFAULT false,
    is_quiz boolean NOT NULL DEFAULT false,
    correct_option_id text,
    explanation text,
    is_closed boolean NOT NULL DEFAULT false,
    created_at text NOT NULL,
    closed_at text
);

CREATE INDEX IF NOT EXISTS poll_chat_id ON polls (chat_id);

CREATE TABLE IF NOT EXISTS poll_options (
    id text PRIMARY KEY,
    poll_id text NOT NULL,
    text text NOT NULL,
    option_index integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS polloption_poll_id ON poll_options (poll_id);

CREATE TABLE IF NOT EXISTS poll_votes (
    id text PRIMARY KEY,
    poll_id text NOT NULL,
    option_id text NOT NULL,
    user_id text NOT NULL,
    created_at text NOT NULL
);

CREATE INDEX IF NOT EXISTS pollvote_poll_id_user_id ON poll_votes (poll_id, user_id);
CREATE INDEX IF NOT EXISTS pollvote_poll_id_option_id ON poll_votes (poll_id, option_id);
