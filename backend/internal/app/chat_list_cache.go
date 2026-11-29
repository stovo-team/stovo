package app

import (
	"context"
	"encoding/json"
	"fmt"
	"time"
)

const chatListCacheTTL = 5 * time.Second

func chatListCacheKey(userID string, revision int64) string {
	return fmt.Sprintf("chat:list:v1:%s:%d", userID, revision)
}

func (s *Server) loadCachedChatList(ctx context.Context, userID string) ([]chatPublic, int64, bool) {
	if s.cache == nil {
		return nil, 0, false
	}
	revision := cacheRevision(ctx, s.cache, "chat:list:revision")
	raw, err := s.cache.Get(ctx, chatListCacheKey(userID, revision))
	if err != nil || raw == nil {
		return nil, revision, false
	}
	payload, err := json.Marshal(raw)
	if err != nil {
		return nil, revision, false
	}
	var chats []chatPublic
	if err := json.Unmarshal(payload, &chats); err != nil {
		return nil, revision, false
	}
	return chats, revision, true
}

func (s *Server) cacheChatList(ctx context.Context, userID string, revision int64, chats []chatPublic) {
	if s.cache == nil {
		return
	}
	if cacheRevision(ctx, s.cache, "chat:list:revision") != revision {
		return
	}
	if err := s.cache.Set(ctx, chatListCacheKey(userID, revision), chats, int(chatListCacheTTL.Seconds())); err != nil {
		if s.logger != nil {
			s.logger.Warnf("chat-list", "cache write failed user_id=%s: %v", userID, err)
		}
	}
}
