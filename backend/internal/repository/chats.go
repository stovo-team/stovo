package repository

import (
	"context"
	"slices"
	"time"

	"entgo.io/ent/dialect/sql"

	"stovo-messenger/backend/ent"
	"stovo-messenger/backend/ent/chat"
	"stovo-messenger/backend/ent/chatmediaapproval"
	"stovo-messenger/backend/ent/chatmember"
	"stovo-messenger/backend/ent/chatpreference"
	"stovo-messenger/backend/ent/message"
	"stovo-messenger/backend/ent/messageattachment"
	"stovo-messenger/backend/ent/predicate"
	"stovo-messenger/backend/ent/user"
)

// CreateChatParams holds fields for creating a chat with members (and optional preferences).
type CreateChatParams struct {
	ID                 string
	FamilyID           string
	Type               string
	Title              *string
	CreatedBy          string
	MediaVisibility    string
	CommentsEnabled    *bool
	EncryptionProtocol string
	CreatedAt          string
	MemberIDs          []string
	CreatePreferences  bool
}

// AddChatMembersParams holds the memberships to add to an existing chat.
type AddChatMembersParams struct {
	ChatID    string
	UserIDs   []string
	CreatedAt string
}

// CreateChatWithMembers inserts a chat, memberships, and optionally preferences.
func (s *Store) CreateChatWithMembers(ctx context.Context, p CreateChatParams) error {
	return s.WithTx(ctx, func(tx *ent.Tx) error {
		create := tx.Chat.Create().
			SetID(p.ID).
			SetFamilyID(p.FamilyID).
			SetType(p.Type).
			SetCreatedBy(p.CreatedBy).
			SetMediaVisibility(p.MediaVisibility).
			SetEncryptionProtocol(p.EncryptionProtocol).
			SetCreatedAt(p.CreatedAt).
			SetUpdatedAt(p.CreatedAt)
		if p.Title != nil {
			create.SetTitle(*p.Title)
		}
		if p.CommentsEnabled != nil {
			create.SetCommentsEnabled(*p.CommentsEnabled)
		}
		if _, err := create.Save(ctx); err != nil {
			return err
		}
		for _, memberID := range p.MemberIDs {
			if err := tx.ChatMember.Create().
				SetID(p.ID).
				SetUserID(memberID).
				SetCreatedAt(p.CreatedAt).
				OnConflictColumns(chatmember.FieldID, chatmember.FieldUserID).
				Ignore().
				Exec(ctx); err != nil {
				return err
			}
			if p.CreatePreferences {
				if err := tx.ChatPreference.Create().
					SetID(p.ID).
					SetUserID(memberID).
					OnConflictColumns(chatpreference.FieldID, chatpreference.FieldUserID).
					Ignore().
					Exec(ctx); err != nil {
					return err
				}
			}
		}
		return nil
	})
}

// AddChatMembers adds memberships and their per-chat preferences atomically.
func (s *Store) AddChatMembers(ctx context.Context, p AddChatMembersParams) error {
	return s.WithTx(ctx, func(tx *ent.Tx) error {
		members := make([]*ent.ChatMemberCreate, 0, len(p.UserIDs))
		preferences := make([]*ent.ChatPreferenceCreate, 0, len(p.UserIDs))
		for _, userID := range p.UserIDs {
			members = append(members, tx.ChatMember.Create().
				SetID(p.ChatID).
				SetUserID(userID).
				SetCreatedAt(p.CreatedAt))
			preferences = append(preferences, tx.ChatPreference.Create().
				SetID(p.ChatID).
				SetUserID(userID))
		}
		if len(members) > 0 {
			if err := tx.ChatMember.CreateBulk(members...).
				OnConflictColumns(chatmember.FieldID, chatmember.FieldUserID).
				DoNothing().Exec(ctx); err != nil {
				return err
			}
			if err := tx.ChatPreference.CreateBulk(preferences...).
				OnConflictColumns(chatpreference.FieldID, chatpreference.FieldUserID).
				DoNothing().Exec(ctx); err != nil {
				return err
			}
		}
		_, err := tx.Chat.UpdateOneID(p.ChatID).SetUpdatedAt(p.CreatedAt).Save(ctx)
		return err
	})
}

// UpdateChatTitle sets title and updated_at.
func (s *Store) UpdateChatTitle(ctx context.Context, chatID, title, updatedAt string) error {
	_, err := s.Client.Chat.UpdateOneID(chatID).
		SetTitle(title).
		SetUpdatedAt(updatedAt).
		Save(ctx)
	return err
}

// UpdateChatDescription sets or clears description and bumps updated_at.
func (s *Store) UpdateChatDescription(ctx context.Context, chatID string, description *string, updatedAt string) error {
	upd := s.Client.Chat.UpdateOneID(chatID).SetUpdatedAt(updatedAt)
	if description == nil || *description == "" {
		upd.ClearDescription()
	} else {
		upd.SetDescription(*description)
	}
	_, err := upd.Save(ctx)
	return err
}

// UpdateChatPhoto sets or clears chat_photo_file_id and bumps updated_at.
func (s *Store) UpdateChatPhoto(ctx context.Context, chatID string, photoFileID *string, updatedAt string) error {
	upd := s.Client.Chat.UpdateOneID(chatID).SetUpdatedAt(updatedAt)
	if photoFileID == nil || *photoFileID == "" {
		upd.ClearChatPhotoFileID()
	} else {
		upd.SetChatPhotoFileID(*photoFileID)
	}
	_, err := upd.Save(ctx)
	return err
}

func (s *Store) UpdateChatAvatarChoices(ctx context.Context, chatID string, mode, symbolID, colorID *string, updatedAt string) error {
	upd := s.Client.Chat.UpdateOneID(chatID).SetUpdatedAt(updatedAt)
	if mode != nil {
		upd.SetChatAvatarMode(*mode)
	}
	if symbolID != nil {
		upd.SetChatAvatarSymbolID(*symbolID)
	}
	if colorID != nil {
		upd.SetChatAvatarColorID(*colorID)
	}
	_, err := upd.Save(ctx)
	return err
}

// UpdateChatCommentsEnabled sets comments_enabled and updated_at.
func (s *Store) UpdateChatCommentsEnabled(ctx context.Context, chatID string, enabled bool, updatedAt string) error {
	_, err := s.Client.Chat.UpdateOneID(chatID).
		SetCommentsEnabled(enabled).
		SetUpdatedAt(updatedAt).
		Save(ctx)
	return err
}

// UpdateChatPinPermission sets pin_permission and updated_at.
func (s *Store) UpdateChatPinPermission(ctx context.Context, chatID, permission, updatedAt string) error {
	_, err := s.Client.Chat.UpdateOneID(chatID).
		SetPinPermission(permission).
		SetUpdatedAt(updatedAt).
		Save(ctx)
	return err
}

// UpdateChatMessageDelay sets message_delay_seconds and returns the row that
// was committed, so callers do not need a second read to confirm the value.
func (s *Store) UpdateChatMessageDelay(ctx context.Context, chatID string, delaySeconds int, updatedAt string) (*ent.Chat, error) {
	updated, err := s.Client.Chat.UpdateOneID(chatID).
		SetMessageDelaySeconds(delaySeconds).
		SetUpdatedAt(updatedAt).
		Save(ctx)
	return updated, err
}

// UpdateChatPreferencesParams holds optional preference field updates.
type UpdateChatPreferencesParams struct {
	ChatID               string
	UserID               string
	IsMuted              *bool
	MutedUntil           *time.Time
	ClearMutedUntil      bool
	QuietHoursEnabled    *bool
	QuietHoursStart      *string
	QuietHoursEnd        *string
	NotificationMode     *string
	NotifySenderIDs      *[]string
	AlwaysNotifyMentions *bool
	IsPinned             *bool
	IsFavorite           *bool
	WallpaperFileID      *string // non-nil pointer means set; empty string clears
	ClearWallpaper       bool
}

// UpdateChatPreferences applies partial preference updates for a member.
func (s *Store) UpdateChatPreferences(ctx context.Context, p UpdateChatPreferencesParams) error {
	return s.WithTx(ctx, func(tx *ent.Tx) error {
		// Ensure preference row exists
		_ = tx.ChatPreference.Create().
			SetID(p.ChatID).
			SetUserID(p.UserID).
			OnConflictColumns(chatpreference.FieldID, chatpreference.FieldUserID).
			Ignore().
			Exec(ctx)

		u := tx.ChatPreference.Update().
			Where(chatpreference.IDEQ(p.ChatID), chatpreference.UserIDEQ(p.UserID))

		if p.IsMuted != nil {
			u.SetIsMuted(*p.IsMuted)
		}
		if p.ClearMutedUntil {
			u.ClearMutedUntil()
		} else if p.MutedUntil != nil {
			u.SetMutedUntil(*p.MutedUntil)
		}
		if p.QuietHoursEnabled != nil {
			u.SetQuietHoursEnabled(*p.QuietHoursEnabled)
		}
		if p.QuietHoursStart != nil {
			u.SetQuietHoursStart(*p.QuietHoursStart)
		}
		if p.QuietHoursEnd != nil {
			u.SetQuietHoursEnd(*p.QuietHoursEnd)
		}
		if p.NotificationMode != nil {
			u.SetNotificationMode(*p.NotificationMode)
		}
		if p.NotifySenderIDs != nil {
			u.SetNotifySenderIds(*p.NotifySenderIDs)
		}
		if p.AlwaysNotifyMentions != nil {
			u.SetAlwaysNotifyMentions(*p.AlwaysNotifyMentions)
		}
		if p.IsPinned != nil {
			u.SetIsPinned(*p.IsPinned)
		}
		if p.IsFavorite != nil {
			u.SetIsFavorite(*p.IsFavorite)
		}
		if p.ClearWallpaper {
			u.ClearWallpaperFileID()
		} else if p.WallpaperFileID != nil {
			u.SetWallpaperFileID(*p.WallpaperFileID)
		}
		return u.Exec(ctx)
	})
}

// ListChatIDsForUser returns chat_ids the user belongs to.
func (s *Store) ListChatIDsForUser(ctx context.Context, userID string) ([]string, error) {
	members, err := s.Client.ChatMember.Query().
		Where(chatmember.UserIDEQ(userID)).
		All(ctx)
	if err != nil {
		return nil, err
	}
	ids := make([]string, 0, len(members))
	for _, m := range members {
		ids = append(ids, m.ID)
	}
	return ids, nil
}

// ChatForMember is a chat row plus optional per-user preference.
type ChatForMember struct {
	Chat       *ent.Chat
	Preference *ent.ChatPreference
}

// GetChatForMember loads a chat the user is a member of, with preferences.
func (s *Store) GetChatForMember(ctx context.Context, chatID, userID string) (*ChatForMember, error) {
	n, err := s.Client.ChatMember.Query().
		Where(chatmember.IDEQ(chatID), chatmember.UserIDEQ(userID)).
		Count(ctx)
	if err != nil {
		return nil, err
	}
	if n == 0 && !s.IsMCPConnectorActorAllowedForChat(ctx, userID, chatID) {
		return nil, &ent.NotFoundError{}
	}
	c, err := s.Client.Chat.Get(ctx, chatID)
	if err != nil {
		return nil, err
	}
	out := &ChatForMember{Chat: c}
	pref, err := s.Client.ChatPreference.Query().
		Where(chatpreference.IDEQ(chatID), chatpreference.UserIDEQ(userID)).
		Only(ctx)
	if err == nil {
		out.Preference = pref
	} else if !ent.IsNotFound(err) {
		return nil, err
	}
	return out, nil
}

// ListChatsForUser loads all chats a user belongs to and attaches per-user preferences.
func (s *Store) ListChatsForUser(ctx context.Context, userID string) ([]*ChatForMember, error) {
	chats, err := s.Client.Chat.Query().
		Where(
			predicate.Chat(func(sel *sql.Selector) {
				cm := sql.Table(chatmember.Table)
				sel.Join(cm).On(sel.C(chat.FieldID), cm.C(chatmember.FieldID))
				sel.Where(sql.EQ(cm.C(chatmember.FieldUserID), userID))
			}),
		).
		All(ctx)
	if err != nil {
		return nil, err
	}
	if len(chats) == 0 {
		return nil, nil
	}
	chatIDs := make([]string, 0, len(chats))
	for _, c := range chats {
		chatIDs = append(chatIDs, c.ID)
	}
	prefs, err := s.Client.ChatPreference.Query().
		Where(
			chatpreference.UserIDEQ(userID),
			chatpreference.IDIn(chatIDs...),
		).
		All(ctx)
	if err != nil {
		return nil, err
	}
	prefByChatID := make(map[string]*ent.ChatPreference, len(prefs))
	for _, p := range prefs {
		prefByChatID[p.ID] = p
	}
	out := make([]*ChatForMember, 0, len(chats))
	for _, c := range chats {
		out = append(out, &ChatForMember{
			Chat:       c,
			Preference: prefByChatID[c.ID],
		})
	}
	return out, nil
}

// LastMessagePreview holds the latest non-deleted chat-kind message summary.
type LastMessagePreview struct {
	ID                 string
	SenderID           string
	SenderName         *string
	Type               string
	Content            *string
	EncryptionProtocol string
	Ciphertext         *string
	Nonce              *string
	CreatedAt          string
	AttachmentCount    int
}

// GetLastMessagePreview returns the newest chat-kind message for a chat, if any.
func (s *Store) GetLastMessagePreview(ctx context.Context, chatID string) (*LastMessagePreview, error) {
	m, err := s.Client.Message.Query().
		Where(
			message.ChatIDEQ(chatID),
			message.DeletedAtIsNil(),
			message.MessageKindEQ("chat"),
		).
		WithSender().
		Order(message.ByCreatedAt(sql.OrderDesc())).
		First(ctx)
	if err != nil {
		return nil, err
	}
	count, err := s.Client.MessageAttachment.Query().
		Where(messageattachment.IDEQ(m.ID)).
		Count(ctx)
	if err != nil {
		return nil, err
	}
	preview := &LastMessagePreview{
		ID:                 m.ID,
		SenderID:           m.SenderID,
		Type:               m.Type,
		Content:            m.Content,
		EncryptionProtocol: m.EncryptionProtocol,
		Ciphertext:         m.Ciphertext,
		Nonce:              m.Nonce,
		CreatedAt:          m.CreatedAt,
		AttachmentCount:    count,
	}
	if m.Edges.Sender != nil {
		name := m.Edges.Sender.DisplayName
		preview.SenderName = &name
	}
	return preview, nil
}

// GetLastMessagePreviewsBatch loads the latest visible message for each chat
// with a bounded number of queries.
func (s *Store) GetLastMessagePreviewsBatch(ctx context.Context, chatIDs []string) (map[string]*LastMessagePreview, error) {
	out := make(map[string]*LastMessagePreview, len(chatIDs))
	if len(chatIDs) == 0 {
		return out, nil
	}
	type latestChatMessage struct {
		ChatID        string `json:"chat_id"`
		LatestCreated string `json:"latest_created"`
	}
	latestTimes := make([]latestChatMessage, 0, len(chatIDs))
	err := s.Client.Message.Query().Where(
		message.ChatIDIn(chatIDs...), message.DeletedAtIsNil(), message.MessageKindEQ("chat"),
	).GroupBy(message.FieldChatID).Aggregate(ent.As(ent.Max(message.FieldCreatedAt), "latest_created")).Scan(ctx, &latestTimes)
	if err != nil {
		return nil, err
	}
	if len(latestTimes) == 0 {
		return out, nil
	}
	predicates := make([]predicate.Message, 0, len(latestTimes))
	for _, latest := range latestTimes {
		predicates = append(predicates, message.And(message.ChatIDEQ(latest.ChatID), message.CreatedAtEQ(latest.LatestCreated), message.DeletedAtIsNil(), message.MessageKindEQ("chat")))
	}
	messages, err := s.Client.Message.Query().Where(message.Or(predicates...)).WithSender().Order(message.ByCreatedAt(sql.OrderDesc()), message.ByID(sql.OrderDesc())).All(ctx)
	if err != nil {
		return nil, err
	}
	latest := make(map[string]*ent.Message, len(chatIDs))
	ids := make([]string, 0, len(chatIDs))
	for _, m := range messages {
		if _, exists := latest[m.ChatID]; exists {
			continue
		}
		latest[m.ChatID] = m
		ids = append(ids, m.ID)
	}
	attachmentCounts := make(map[string]int, len(ids))
	if len(ids) > 0 {
		attachments, err := s.Client.MessageAttachment.Query().Where(messageattachment.IDIn(ids...)).All(ctx)
		if err != nil {
			return nil, err
		}
		for _, a := range attachments {
			attachmentCounts[a.ID]++
		}
	}
	for chatID, m := range latest {
		p := &LastMessagePreview{ID: m.ID, SenderID: m.SenderID, Type: m.Type, Content: m.Content,
			EncryptionProtocol: m.EncryptionProtocol, Ciphertext: m.Ciphertext, Nonce: m.Nonce,
			CreatedAt: m.CreatedAt, AttachmentCount: attachmentCounts[m.ID]}
		if m.Edges.Sender != nil {
			name := m.Edges.Sender.DisplayName
			p.SenderName = &name
		}
		out[chatID] = p
	}
	return out, nil
}

// ListActiveChatMemberUsers returns people who are members of the chat.
// MCP connector identities are technical message principals, not chat members.
func (s *Store) ListActiveChatMemberUsers(ctx context.Context, chatID string) ([]*ent.User, error) {
	return s.Client.User.Query().
		Where(
			user.IsActiveEQ(1),
			user.RoleNEQ("connector"),
			predicate.User(func(sel *sql.Selector) {
				cm := sql.Table(chatmember.Table)
				sel.Join(cm).On(sel.C(user.FieldID), cm.C(chatmember.FieldUserID))
				sel.Where(sql.EQ(cm.C(chatmember.FieldID), chatID))
			}),
		).
		Order(user.ByDisplayName(sql.OrderAsc())).
		All(ctx)
}

// ListActiveChatMembersBatch loads memberships and users in two queries for a
// set of chats, avoiding one user query per chat.
func (s *Store) ListActiveChatMembersBatch(ctx context.Context, chatIDs []string) (map[string][]*ent.User, error) {
	out := make(map[string][]*ent.User, len(chatIDs))
	if len(chatIDs) == 0 {
		return out, nil
	}
	memberships, err := s.Client.ChatMember.Query().Where(chatmember.IDIn(chatIDs...)).All(ctx)
	if err != nil {
		return nil, err
	}
	userIDs := make([]string, 0, len(memberships))
	seen := make(map[string]struct{}, len(memberships))
	for _, m := range memberships {
		if _, ok := seen[m.UserID]; !ok {
			seen[m.UserID] = struct{}{}
			userIDs = append(userIDs, m.UserID)
		}
	}
	users, err := s.UsersByIDs(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	userByID := make(map[string]*ent.User, len(users))
	for _, u := range users {
		if u.IsActive == 1 && u.Role != "connector" {
			userByID[u.ID] = u
		}
	}
	for _, m := range memberships {
		if u := userByID[m.UserID]; u != nil {
			out[m.ID] = append(out[m.ID], u)
		}
	}
	for _, users := range out {
		slices.SortFunc(users, func(a, b *ent.User) int {
			if a.DisplayName < b.DisplayName {
				return -1
			}
			if a.DisplayName > b.DisplayName {
				return 1
			}
			return 0
		})
	}
	return out, nil
}

// UnreadMessageCount counts messages newer than the user's last_read_at (or all if unset).
func (s *Store) UnreadMessageCount(ctx context.Context, chatID, userID string) (int, error) {
	pref, err := s.Client.ChatPreference.Query().
		Where(chatpreference.IDEQ(chatID), chatpreference.UserIDEQ(userID)).
		Only(ctx)
	var lastReadAt *string
	if err == nil {
		lastReadAt = pref.LastReadAt
	} else if !ent.IsNotFound(err) {
		return 0, err
	}

	q := s.Client.Message.Query().Where(
		message.ChatIDEQ(chatID),
		message.SenderIDNEQ(userID),
		message.DeletedAtIsNil(),
	)
	if lastReadAt != nil {
		q = q.Where(message.CreatedAtGT(*lastReadAt))
	}
	return q.Count(ctx)
}

// ListMediaApprovalUserIDs returns user_ids that approved family media visibility.
func (s *Store) ListMediaApprovalUserIDs(ctx context.Context, chatID string) ([]string, error) {
	rows, err := s.Client.ChatMediaApproval.Query().
		Where(chatmediaapproval.IDEQ(chatID)).
		All(ctx)
	if err != nil {
		return nil, err
	}
	ids := make([]string, 0, len(rows))
	for _, r := range rows {
		ids = append(ids, r.UserID)
	}
	return ids, nil
}

// UnreadMessageCounts returns a map of chat_id -> unread message count for the given user across multiple chats.
func (s *Store) UnreadMessageCounts(ctx context.Context, chatIDs []string, userID string) (map[string]int, error) {
	result := make(map[string]int, len(chatIDs))
	if len(chatIDs) == 0 {
		return result, nil
	}
	prefs, err := s.Client.ChatPreference.Query().
		Where(chatpreference.IDIn(chatIDs...), chatpreference.UserIDEQ(userID)).
		All(ctx)
	if err != nil {
		return nil, err
	}
	lastReadMap := make(map[string]*string, len(prefs))
	for _, p := range prefs {
		lastReadMap[p.ID] = p.LastReadAt
	}
	orPreds := make([]predicate.Message, 0, len(chatIDs))
	for _, chatID := range chatIDs {
		conds := []predicate.Message{message.ChatIDEQ(chatID)}
		if lr, ok := lastReadMap[chatID]; ok && lr != nil {
			conds = append(conds, message.CreatedAtGT(*lr))
		}
		orPreds = append(orPreds, message.And(conds...))
	}
	var rows []struct {
		ChatID string `json:"chat_id"`
		Count  int    `json:"count"`
	}
	err = s.Client.Message.Query().
		Where(
			message.DeletedAtIsNil(),
			message.SenderIDNEQ(userID),
			message.Or(orPreds...),
		).
		GroupBy(message.FieldChatID).
		Aggregate(ent.Count()).
		Scan(ctx, &rows)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		result[r.ChatID] = r.Count
	}
	return result, nil
}

// ListMediaApprovalUserIDsBatch returns user_ids that approved family media visibility grouped by chat id.
func (s *Store) ListMediaApprovalUserIDsBatch(ctx context.Context, chatIDs []string) (map[string][]string, error) {
	result := make(map[string][]string, len(chatIDs))
	if len(chatIDs) == 0 {
		return result, nil
	}
	rows, err := s.Client.ChatMediaApproval.Query().
		Where(chatmediaapproval.IDIn(chatIDs...)).
		All(ctx)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		result[r.ID] = append(result[r.ID], r.UserID)
	}
	return result, nil
}

// ListDirectChatIDs returns all direct chat ids.
func (s *Store) ListDirectChatIDs(ctx context.Context) ([]string, error) {
	chats, err := s.Client.Chat.Query().
		Where(chat.TypeEQ("direct")).
		All(ctx)
	if err != nil {
		return nil, err
	}
	ids := make([]string, 0, len(chats))
	for _, c := range chats {
		ids = append(ids, c.ID)
	}
	return ids, nil
}

// FindDirectChatID returns the chat ID of a direct chat between userA and userB, if it exists.
func (s *Store) FindDirectChatID(ctx context.Context, userA, userB string) (string, error) {
	cm1 := sql.Table(chatmember.Table)
	cm2 := sql.Table(chatmember.Table)

	c, err := s.Client.Chat.Query().
		Where(
			chat.TypeEQ("direct"),
			predicate.Chat(func(sel *sql.Selector) {
				sel.Join(cm1).On(sel.C(chat.FieldID), cm1.C(chatmember.FieldID))
				sel.Join(cm2).On(sel.C(chat.FieldID), cm2.C(chatmember.FieldID))
				sel.Where(sql.And(
					sql.EQ(cm1.C(chatmember.FieldUserID), userA),
					sql.EQ(cm2.C(chatmember.FieldUserID), userB),
				))
			}),
		).
		First(ctx)
	if err != nil {
		if ent.IsNotFound(err) {
			return "", nil
		}
		return "", err
	}
	return c.ID, nil
}

// SetChatMediaVisibility clears approvals and sets media_visibility.
func (s *Store) SetChatMediaVisibility(ctx context.Context, chatID, visibility, updatedAt string) error {
	return s.WithTx(ctx, func(tx *ent.Tx) error {
		if _, err := tx.Chat.UpdateOneID(chatID).
			SetMediaVisibility(visibility).
			SetUpdatedAt(updatedAt).
			Save(ctx); err != nil {
			return err
		}
		_, err := tx.ChatMediaApproval.Delete().
			Where(chatmediaapproval.IDEQ(chatID)).
			Exec(ctx)
		return err
	})
}

// ApproveDirectMediaVisibility upserts the user's approval and promotes to family when both approve.
func (s *Store) ApproveDirectMediaVisibility(ctx context.Context, chatID, userID, createdAt, updatedAt string) error {
	return s.WithTx(ctx, func(tx *ent.Tx) error {
		if err := tx.ChatMediaApproval.Create().
			SetID(chatID).
			SetUserID(userID).
			SetCreatedAt(createdAt).
			OnConflictColumns(chatmediaapproval.FieldID, chatmediaapproval.FieldUserID).
			Ignore().
			Exec(ctx); err != nil {
			return err
		}
		count, err := tx.ChatMediaApproval.Query().
			Where(chatmediaapproval.IDEQ(chatID)).
			Count(ctx)
		if err != nil {
			return err
		}
		visibility := "members"
		if count >= 2 {
			visibility = "family"
		}
		_, err = tx.Chat.UpdateOneID(chatID).
			SetMediaVisibility(visibility).
			SetUpdatedAt(updatedAt).
			Save(ctx)
		return err
	})
}
