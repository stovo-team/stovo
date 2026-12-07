package family

import "context"

// ProfilePatch represents mutable family settings without exposing an Ent
// model or persistence parameter object to HTTP code.
type ProfilePatch struct {
	Name                *string
	StorageLimitMB      *int64
	MinimizedChatLayout *bool
	RichTextEnabled     *bool
	UpdatedAt           string
}

type ProfileStore interface {
	UpdateProfile(context.Context, string, ProfilePatch) error
	RichTextEnabled(context.Context, string) (bool, error)
}

type ProfileService struct{ store ProfileStore }

func NewProfileService(store ProfileStore) *ProfileService { return &ProfileService{store: store} }

func (s *ProfileService) Update(ctx context.Context, familyID string, patch ProfilePatch) error {
	return s.store.UpdateProfile(ctx, familyID, patch)
}

func (s *ProfileService) RichTextEnabled(ctx context.Context, familyID string) (bool, error) {
	return s.store.RichTextEnabled(ctx, familyID)
}
