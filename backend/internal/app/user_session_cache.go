package app

import (
	"sync"
	"time"
)

type userCacheEntry struct {
	user      userPublic
	expiresAt time.Time
}

type userSessionCache struct {
	mu      sync.RWMutex
	entries map[string]userCacheEntry
	ttl     time.Duration
}

func newUserSessionCache(ttl time.Duration) *userSessionCache {
	return &userSessionCache{entries: make(map[string]userCacheEntry), ttl: ttl}
}

func (c *userSessionCache) get(userID string) (userPublic, bool) {
	if c == nil {
		return userPublic{}, false
	}
	c.mu.RLock()
	entry, ok := c.entries[userID]
	c.mu.RUnlock()
	if !ok || time.Now().After(entry.expiresAt) {
		return userPublic{}, false
	}
	return entry.user, true
}

func (c *userSessionCache) set(userID string, user userPublic) {
	if c == nil {
		return
	}
	c.mu.Lock()
	c.entries[userID] = userCacheEntry{user: user, expiresAt: time.Now().Add(c.ttl)}
	c.mu.Unlock()
}

func (c *userSessionCache) invalidate(userID string) {
	if c == nil {
		return
	}
	c.mu.Lock()
	delete(c.entries, userID)
	c.mu.Unlock()
}
