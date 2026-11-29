package chatarchives

import (
	"context"
	"stovo-messenger/backend/ent"
	featurechats "stovo-messenger/backend/internal/features/chats"
	"stovo-messenger/backend/internal/repository"
)

type Store struct{ repository *repository.Store }

func NewStore(repository *repository.Store) *Store { return &Store{repository: repository} }
func (s *Store) FindArchive(ctx context.Context, familyID, userID string) (string, error) {
	return s.repository.FindArchiveChatID(ctx, familyID, userID)
}
func (s *Store) EnsureArchive(ctx context.Context, command featurechats.CreateChat) (string, error) {
	return s.repository.EnsureArchiveChatID(ctx, repository.CreateChatParams{ID: command.ID, FamilyID: command.FamilyID, CreatedBy: command.CreatedBy, Title: command.Title, MediaVisibility: command.MediaVisibility, EncryptionProtocol: command.EncryptionProtocol, CreatedAt: command.CreatedAt})
}
func (s *Store) MediaApprovalUserIDs(ctx context.Context, chatID string) ([]string, error) {
	return s.repository.ListMediaApprovalUserIDs(ctx, chatID)
}
func (s *Store) MediaApprovalUserIDsBatch(ctx context.Context, chatIDs []string) (map[string][]string, error) {
	return s.repository.ListMediaApprovalUserIDsBatch(ctx, chatIDs)
}
func (s *Store) DirectChatIDs(ctx context.Context) ([]string, error) {
	return s.repository.ListDirectChatIDs(ctx)
}
func (s *Store) FindDirectChat(ctx context.Context, userA, userB string) (string, error) {
	return s.repository.FindDirectChatID(ctx, userA, userB)
}
func (s *Store) Members(ctx context.Context, chatID string) ([]featurechats.Member, error) {
	users, err := s.repository.ListActiveChatMemberUsers(ctx, chatID)
	if err != nil {
		return nil, err
	}
	return mapMembers(users), nil
}
func (s *Store) MembersBatch(ctx context.Context, chatIDs []string) (map[string][]featurechats.Member, error) {
	usersByChat, err := s.repository.ListActiveChatMembersBatch(ctx, chatIDs)
	if err != nil {
		return nil, err
	}
	out := make(map[string][]featurechats.Member, len(usersByChat))
	for chatID, users := range usersByChat {
		out[chatID] = mapMembers(users)
	}
	return out, nil
}
func mapMembers(users []*ent.User) []featurechats.Member {
	out := make([]featurechats.Member, 0, len(users))
	for _, u := range users {
		out = append(out, featurechats.Member{ID: u.ID, DisplayName: u.DisplayName, Username: u.Username, Role: u.Role, PublicKey: u.PublicKey, LastSeenVisibility: u.LastSeenVisibility, LastSeenAt: u.LastSeenAt, ProfilePhotoFileID: u.ProfilePhotoFileID, AvatarMode: u.ProfileAvatarMode, AvatarSymbolID: u.ProfileAvatarSymbolID, AvatarColorID: u.ProfileAvatarColorID})
	}
	return out
}
func (s *Store) ConnectorAlias(ctx context.Context, actorID string) (string, error) {
	return s.repository.MCPConnectorAliasForActor(ctx, actorID)
}
func (s *Store) LastMessagePreview(ctx context.Context, chatID string) (featurechats.MessagePreview, error) {
	p, err := s.repository.GetLastMessagePreview(ctx, chatID)
	if err != nil {
		return featurechats.MessagePreview{}, err
	}
	return featurechats.MessagePreview{
		ID: p.ID, SenderID: p.SenderID, SenderName: p.SenderName, Type: p.Type, Content: p.Content,
		EncryptionProtocol: p.EncryptionProtocol, Ciphertext: p.Ciphertext, Nonce: p.Nonce,
		CreatedAt: p.CreatedAt, AttachmentCount: p.AttachmentCount,
	}, nil
}
func (s *Store) LastMessagePreviewsBatch(ctx context.Context, chatIDs []string) (map[string]featurechats.MessagePreview, error) {
	previews, err := s.repository.GetLastMessagePreviewsBatch(ctx, chatIDs)
	if err != nil {
		return nil, err
	}
	out := make(map[string]featurechats.MessagePreview, len(previews))
	for chatID, p := range previews {
		out[chatID] = featurechats.MessagePreview{ID: p.ID, SenderID: p.SenderID, SenderName: p.SenderName,
			Type: p.Type, Content: p.Content, EncryptionProtocol: p.EncryptionProtocol, Ciphertext: p.Ciphertext,
			Nonce: p.Nonce, CreatedAt: p.CreatedAt, AttachmentCount: p.AttachmentCount}
	}
	return out, nil
}

var _ featurechats.ArchiveStore = (*Store)(nil)
