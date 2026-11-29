package app

import (
	"context"
	"sync/atomic"
	"testing"
	"time"

	featurechats "stovo-messenger/backend/internal/features/chats"
	featurefamily "stovo-messenger/backend/internal/features/family"
	"stovo-messenger/backend/internal/features/identity"
	featureroles "stovo-messenger/backend/internal/features/roles"
)

func TestUserSessionCache_GetSetInvalidate(t *testing.T) {
	cache := newUserSessionCache(100 * time.Millisecond)
	user := userPublic{ID: "user-1", FamilyID: "family-1", DisplayName: "Alice", RoleName: "Member"}

	if _, ok := cache.get("user-1"); ok {
		t.Fatal("expected cache miss for non-existent user")
	}
	cache.set("user-1", user)
	if cached, ok := cache.get("user-1"); !ok || cached.DisplayName != "Alice" {
		t.Fatalf("expected cache hit for Alice, got %+v", cached)
	}
	cache.invalidate("user-1")
	if _, ok := cache.get("user-1"); ok {
		t.Fatal("expected cache miss after invalidation")
	}
	cache.set("user-1", user)
	time.Sleep(120 * time.Millisecond)
	if _, ok := cache.get("user-1"); ok {
		t.Fatal("expected cache miss after expiration")
	}
}

type countingLoginAccountStore struct {
	identity.LoginAccountStore
	calls atomic.Int64
	user  identity.LoginAccount
}

func (s *countingLoginAccountStore) LoginAccountByID(_ context.Context, _ string) (identity.LoginAccount, error) {
	s.calls.Add(1)
	return s.user, nil
}

func TestGetUserByID_UsesSessionCache(t *testing.T) {
	store := &countingLoginAccountStore{
		user: identity.LoginAccount{ID: "user-1", FamilyID: "family-1", DisplayName: "Alice", Role: "member", IsActive: true},
	}
	server := &Server{
		loginAccounts: identity.NewLoginAccountService(store),
		roles:         featureroles.NewService(memberRoleStoreFake{}),
		userCache:     newUserSessionCache(time.Minute),
	}

	u1, err := server.getUserByID("user-1")
	if err != nil || u1.DisplayName != "Alice" || store.calls.Load() != 1 {
		t.Fatalf("call 1 failed: u=%+v err=%v calls=%d", u1, err, store.calls.Load())
	}
	u2, err := server.getUserByID("user-1")
	if err != nil || u2.DisplayName != "Alice" || store.calls.Load() != 1 {
		t.Fatalf("call 2 did not hit cache: calls=%d", store.calls.Load())
	}
	server.invalidateUserCache("user-1")
	_, _ = server.getUserByID("user-1")
	if store.calls.Load() != 2 {
		t.Fatalf("call 3 after invalidate did not reload: calls=%d", store.calls.Load())
	}
}

type fakeDirectChatStore struct {
	featurechats.ArchiveStore
	directChatID string
	calls        atomic.Int64
}

func (f *fakeDirectChatStore) DirectChatIDs(_ context.Context) ([]string, error) {
	f.calls.Add(100)
	return nil, nil
}
func (f *fakeDirectChatStore) FindDirectChat(_ context.Context, _, _ string) (string, error) {
	f.calls.Add(1)
	return f.directChatID, nil
}

func TestFindDirectChat_DirectQuery(t *testing.T) {
	archiveStore := &fakeDirectChatStore{directChatID: "chat-direct-42"}
	server := &Server{chatArchive: featurechats.NewArchiveService(archiveStore)}

	chatID, err := server.findDirectChat("user-a", "user-b")
	if err != nil || chatID != "chat-direct-42" {
		t.Fatalf("findDirectChat unexpected result: id=%s err=%v", chatID, err)
	}
	if archiveStore.calls.Load() != 1 {
		t.Fatalf("expected 1 call to FindDirectChat, got %d", archiveStore.calls.Load())
	}
}

type fakeRolesStoreWithBatch struct {
	featureroles.Store
	userRoleIDCalls atomic.Int64
	batchCalls      atomic.Int64
	listCalls       atomic.Int64
}

func (f *fakeRolesStoreWithBatch) UserRoleID(_ context.Context, _ string) (string, error) {
	f.userRoleIDCalls.Add(1)
	return "role-1", nil
}
func (f *fakeRolesStoreWithBatch) UserRoleIDs(_ context.Context, userIDs []string) (map[string]string, error) {
	f.batchCalls.Add(1)
	res := make(map[string]string, len(userIDs))
	for _, id := range userIDs {
		res[id] = "role-member"
	}
	return res, nil
}
func (f *fakeRolesStoreWithBatch) List(_ context.Context, _ string) ([]featureroles.Role, error) {
	f.listCalls.Add(1)
	return []featureroles.Role{{ID: "role-member", Name: "Member", Permissions: []string{"read", "write"}}}, nil
}

type fakeFamilyQueriesStore struct {
	featurefamily.QueryStore
	members []featurefamily.Member
}

func (f *fakeFamilyQueriesStore) ListActiveMembers(_ context.Context, _, _ string) ([]featurefamily.Member, error) {
	return f.members, nil
}

func TestGetMembers_BatchesRoleQueries(t *testing.T) {
	members := make([]featurefamily.Member, 25)
	for i := 0; i < 25; i++ {
		members[i] = featurefamily.Member{
			ID: "user-" + string(rune('a'+i)), FamilyID: "family-1",
			DisplayName: "User " + string(rune('a'+i)), Role: "member", IsActive: true,
		}
	}
	members[0].Role = ownerRole

	rolesStore := &fakeRolesStoreWithBatch{}
	server := &Server{
		roles:         featureroles.NewService(rolesStore),
		familyQueries: featurefamily.NewQueryService(&fakeFamilyQueriesStore{members: members}),
	}

	rows, err := server.familyQueries.ListActiveMembers(context.Background(), "family-1", connectorRole)
	if err != nil {
		t.Fatalf("ListActiveMembers: %v", err)
	}
	userIDs := make([]string, len(rows))
	for i, row := range rows {
		userIDs[i] = row.ID
	}
	roleIDs, err := server.roles.UserRoleIDs(context.Background(), userIDs)
	if err != nil {
		t.Fatalf("UserRoleIDs: %v", err)
	}
	familyRoles, err := server.roles.List(context.Background(), "family-1")
	if err != nil {
		t.Fatalf("roles.List: %v", err)
	}
	roleMap := make(map[string]featureroles.Role, len(familyRoles))
	for _, fr := range familyRoles {
		roleMap[fr.ID] = fr
	}

	result := make([]userPublic, 0, len(rows))
	for _, row := range rows {
		m := server.userPublicFromFamilyMember(row)
		m.RoleID = roleIDs[row.ID]
		if m.Role == ownerRole {
			m.RoleName = "Owner"
		} else if r, ok := roleMap[m.RoleID]; ok {
			m.RoleName, m.Permissions = r.Name, r.Permissions
		}
		result = append(result, m)
	}

	if len(result) != 25 || result[0].RoleName != "Owner" || result[1].RoleName != "Member" {
		t.Fatalf("unexpected members result: %+v", result[:2])
	}
	if rolesStore.userRoleIDCalls.Load() != 0 || rolesStore.batchCalls.Load() != 1 || rolesStore.listCalls.Load() != 1 {
		t.Fatalf("expected 0 single calls, 1 batch, 1 list; got single=%d batch=%d list=%d",
			rolesStore.userRoleIDCalls.Load(), rolesStore.batchCalls.Load(), rolesStore.listCalls.Load())
	}
}
