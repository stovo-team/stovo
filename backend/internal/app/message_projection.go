package app

import (
	"context"
	"encoding/json"
	"strings"

	featuremessages "stovo-messenger/backend/internal/features/messages"
)

func (s *Server) buildMessage(messageID, viewerID string) (messagePublic, error) {
	m, err := s.messageDetails.Load(context.Background(), messageID)
	if err != nil {
		return messagePublic{}, err
	}
	if !m.ChatFound {
		return messagePublic{}, errNotFound
	}
	familyID := m.FamilyID

	var message messagePublic
	message.ID = m.ID
	message.ChatID = m.ChatID
	message.SenderID = m.SenderID
	if m.SenderDisplayName != nil {
		name := *m.SenderDisplayName
		message.SenderDisplayName = &name
	}
	message.Type = m.Type
	message.Content = m.Content
	message.EncryptionProtocol = encryptionProtocolLegacyPlain
	if m.EncryptionProtocol != "" {
		message.EncryptionProtocol = m.EncryptionProtocol
	}
	message.Ciphertext = m.Ciphertext
	message.Nonce = m.Nonce
	message.EncryptionMetadata = m.EncryptionMetadata
	if message.Type == "call" && m.EncryptionMetadata != nil {
		var call callHistoryPublic
		if err := json.Unmarshal([]byte(*m.EncryptionMetadata), &call); err == nil {
			message.Call = &call
		}
	}
	if message.Type == "poll" {
		pollObj, err := s.polls.GetPollByMessageID(context.Background(), message.ID)
		if err == nil {
			pollPub, err := s.buildPollPublic(context.Background(), pollObj.ID, viewerID)
			if err == nil {
				message.Poll = &pollPub
			}
		}
	}
	if message.Type == "collection" {
		message.Collection = s.collectionCardForMessage(context.Background(), message.ID, viewerID)
	}
	if message.Type == "canvas" {
		message.Canvas = s.canvasCardForMessage(context.Background(), message.ID, viewerID)
	}
	if message.Type == "checklist" {
		message.Checklist = s.checklistCardForMessage(context.Background(), message.ID, viewerID)
	}
	message.KeyVersion = m.KeyVersion
	if message.EncryptionProtocol == encryptionProtocolServerAtRest && message.Ciphertext != nil && message.Nonce != nil {
		decrypted, err := s.decryptServerAtRest(familyID, *message.Ciphertext, *message.Nonce)
		if err == nil {
			message.Content = decrypted
		}
		message.Ciphertext = nil
		message.Nonce = nil
		message.EncryptionMetadata = nil
	}
	message.ReplyToMessageID = m.ReplyToMessageID
	message.ThreadRootMessageID = m.ThreadRootMessageID
	message.MessageKind = "chat"
	if strings.TrimSpace(m.MessageKind) != "" {
		message.MessageKind = m.MessageKind
	}
	message.CreatedAt = parseTime(m.CreatedAt)
	message.UpdatedAt = parseTime(m.UpdatedAt)
	if m.ForwardedFromMessageID != nil && m.ForwardedFromChatID != nil {
		message.ForwardedFrom = &messageForwardPublic{
			MessageID: *m.ForwardedFromMessageID,
			ChatID:    *m.ForwardedFromChatID,
		}
		sender, err := s.messageDetails.Sender(context.Background(), *m.ForwardedFromMessageID)
		if err == nil {
			message.ForwardedFrom.SenderID = sender.ID
			message.ForwardedFrom.SenderDisplayName = sender.DisplayName
		}
	}
	if m.DeletedAt != nil {
		deleted := parseTime(*m.DeletedAt)
		message.DeletedAt = &deleted
	}
	message.IsEdited = m.IsEdited
	message.ImportAttribution, err = s.loadMessageImportAttribution(context.Background(), messageID)
	if err != nil {
		return messagePublic{}, err
	}

	statuses, err := s.messageDetails.Statuses(context.Background(), messageID)
	if err != nil {
		return messagePublic{}, err
	}
	message.Statuses = make([]messageStatusPublic, 0, len(statuses))
	for _, status := range statuses {
		message.Statuses = append(message.Statuses, messageStatusPublic{
			UserID:    status.UserID,
			Status:    status.Status,
			CreatedAt: parseTime(status.CreatedAt),
		})
	}

	reactions, err := s.messageDetails.Reactions(context.Background(), messageID)
	if err != nil {
		return messagePublic{}, err
	}
	message.Reactions = make([]messageReactionPublic, 0)
	reactionIndex := make(map[string]int)
	for _, reaction := range reactions {
		index, ok := reactionIndex[reaction.Emoji]
		if !ok {
			reactionIndex[reaction.Emoji] = len(message.Reactions)
			message.Reactions = append(message.Reactions, messageReactionPublic{
				Emoji:   reaction.Emoji,
				UserIDs: make([]string, 0, 1),
			})
			index = len(message.Reactions) - 1
		}
		message.Reactions[index].Count++
		message.Reactions[index].UserIDs = append(message.Reactions[index].UserIDs, reaction.UserID)
		if reaction.UserID == viewerID {
			message.Reactions[index].Reacted = true
		}
	}

	fileIDs, err := s.messageDetails.AttachmentFileIDs(context.Background(), messageID)
	if err != nil {
		return messagePublic{}, err
	}
	message.Attachments = make([]filePublic, 0, len(fileIDs))
	for _, fileID := range fileIDs {
		file, err := s.buildFilePublic(fileID, viewerID)
		if err == nil {
			message.Attachments = append(message.Attachments, file)
		}
	}
	return message, nil
}

func formatStatuses(statuses []featuremessages.Status) []messageStatusPublic {
	result := make([]messageStatusPublic, len(statuses))
	for i, s := range statuses {
		result[i] = messageStatusPublic{UserID: s.UserID, Status: s.Status, CreatedAt: parseTime(s.CreatedAt)}
	}
	return result
}

func formatReactions(reactions []featuremessages.Reaction, viewerID string) []messageReactionPublic {
	res, idx := make([]messageReactionPublic, 0), make(map[string]int)
	for _, r := range reactions {
		i, ok := idx[r.Emoji]
		if !ok {
			i = len(res)
			idx[r.Emoji] = i
			res = append(res, messageReactionPublic{Emoji: r.Emoji, UserIDs: []string{}})
		}
		res[i].Count++
		res[i].UserIDs = append(res[i].UserIDs, r.UserID)
		if r.UserID == viewerID {
			res[i].Reacted = true
		}
	}
	return res
}

func (s *Server) buildMessages(ctx context.Context, messageIDs []string, viewerID string) ([]messagePublic, error) {
	if len(messageIDs) == 0 {
		return nil, nil
	}
	details, err := s.messageDetails.LoadBatch(ctx, messageIDs)
	if err != nil {
		return nil, err
	}
	statusesMap, err := s.messageDetails.StatusesBatch(ctx, messageIDs)
	if err != nil {
		return nil, err
	}
	reactionsMap, err := s.messageDetails.ReactionsBatch(ctx, messageIDs)
	if err != nil {
		return nil, err
	}
	attachmentsMap, err := s.messageDetails.AttachmentFileIDsBatch(ctx, messageIDs)
	if err != nil {
		return nil, err
	}
	attributionsMap, err := s.loadMessageImportAttributionsBatch(ctx, messageIDs)
	if err != nil {
		return nil, err
	}

	filesMap := make(map[string]filePublic)
	for _, fids := range attachmentsMap {
		for _, fid := range fids {
			if _, ok := filesMap[fid]; !ok {
				if file, err := s.buildFilePublic(fid, viewerID); err == nil {
					filesMap[fid] = file
				}
			}
		}
	}

	messages := make([]messagePublic, 0, len(messageIDs))
	for _, id := range messageIDs {
		m, ok := details[id]
		if !ok || !m.ChatFound {
			continue
		}
		var msg messagePublic
		msg.ID, msg.ChatID, msg.SenderID, msg.Type, msg.Content = m.ID, m.ChatID, m.SenderID, m.Type, m.Content
		if m.SenderDisplayName != nil {
			name := *m.SenderDisplayName
			msg.SenderDisplayName = &name
		}
		msg.EncryptionProtocol = encryptionProtocolLegacyPlain
		if m.EncryptionProtocol != "" {
			msg.EncryptionProtocol = m.EncryptionProtocol
		}
		msg.Ciphertext, msg.Nonce, msg.EncryptionMetadata = m.Ciphertext, m.Nonce, m.EncryptionMetadata
		if msg.Type == "call" && m.EncryptionMetadata != nil {
			var call callHistoryPublic
			if err := json.Unmarshal([]byte(*m.EncryptionMetadata), &call); err == nil {
				msg.Call = &call
			}
		}
		if msg.Type == "poll" {
			if p, err := s.polls.GetPollByMessageID(ctx, msg.ID); err == nil {
				if pub, err := s.buildPollPublic(ctx, p.ID, viewerID); err == nil {
					msg.Poll = &pub
				}
			}
		}
		if msg.Type == "collection" { msg.Collection = s.collectionCardForMessage(ctx, msg.ID, viewerID) }
		if msg.Type == "canvas" { msg.Canvas = s.canvasCardForMessage(ctx, msg.ID, viewerID) }
		if msg.Type == "checklist" { msg.Checklist = s.checklistCardForMessage(ctx, msg.ID, viewerID) }
		msg.KeyVersion = m.KeyVersion
		if msg.EncryptionProtocol == encryptionProtocolServerAtRest && msg.Ciphertext != nil && msg.Nonce != nil {
			if dec, err := s.decryptServerAtRest(m.FamilyID, *msg.Ciphertext, *msg.Nonce); err == nil {
				msg.Content = dec
			}
			msg.Ciphertext, msg.Nonce, msg.EncryptionMetadata = nil, nil, nil
		}
		msg.ReplyToMessageID, msg.ThreadRootMessageID = m.ReplyToMessageID, m.ThreadRootMessageID
		msg.MessageKind = "chat"
		if strings.TrimSpace(m.MessageKind) != "" { msg.MessageKind = m.MessageKind }
		msg.CreatedAt, msg.UpdatedAt = parseTime(m.CreatedAt), parseTime(m.UpdatedAt)
		if m.ForwardedFromMessageID != nil && m.ForwardedFromChatID != nil {
			msg.ForwardedFrom = &messageForwardPublic{MessageID: *m.ForwardedFromMessageID, ChatID: *m.ForwardedFromChatID}
			if sender, err := s.messageDetails.Sender(ctx, *m.ForwardedFromMessageID); err == nil {
				msg.ForwardedFrom.SenderID, msg.ForwardedFrom.SenderDisplayName = sender.ID, sender.DisplayName
			}
		}
		if m.DeletedAt != nil { del := parseTime(*m.DeletedAt); msg.DeletedAt = &del }
		msg.IsEdited = m.IsEdited
		msg.Statuses = formatStatuses(statusesMap[id])
		msg.Reactions = formatReactions(reactionsMap[id], viewerID)
		fids := attachmentsMap[id]
		msg.Attachments = make([]filePublic, 0, len(fids))
		for _, fid := range fids {
			if f, exists := filesMap[fid]; exists {
				msg.Attachments = append(msg.Attachments, f)
			}
		}
		if attr, ok := attributionsMap[id]; ok {
			msg.ImportAttribution = attr
		}
		messages = append(messages, msg)
	}
	return messages, nil
}
