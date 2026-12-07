// Package familyprofiles implements family profile persistence for the
// family feature using Postgres.
package familyprofiles

import (
	"context"
	"database/sql"

	featurefamily "stovo-messenger/backend/internal/features/family"
)

type PostgresStore struct{ db *sql.DB }

func NewPostgresStore(db *sql.DB) *PostgresStore { return &PostgresStore{db: db} }

func (s *PostgresStore) UpdateProfile(ctx context.Context, familyID string, patch featurefamily.ProfilePatch) error {
	_, err := s.db.ExecContext(ctx, `
		UPDATE families
		SET name = COALESCE($1, name), storage_limit_mb = COALESCE($2, storage_limit_mb),
		    minimized_chat_layout = COALESCE($3, minimized_chat_layout),
		    rich_text_enabled = COALESCE($4, rich_text_enabled),
		    updated_at = $5
		WHERE id = $6`, patch.Name, patch.StorageLimitMB, patch.MinimizedChatLayout, patch.RichTextEnabled, patch.UpdatedAt, familyID)
	return err
}

func (s *PostgresStore) RichTextEnabled(ctx context.Context, familyID string) (bool, error) {
	var enabled bool
	err := s.db.QueryRowContext(ctx, `SELECT rich_text_enabled FROM families WHERE id = $1`, familyID).Scan(&enabled)
	if err != nil {
		return true, nil
	}
	return enabled, nil
}
