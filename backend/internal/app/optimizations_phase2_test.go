package app

import (
	"context"
	"sync/atomic"
	"testing"

	featurechats "stovo-messenger/backend/internal/features/chats"
	featurefiles "stovo-messenger/backend/internal/features/files"
	featuremessages "stovo-messenger/backend/internal/features/messages"
)

type fakeDetailStore struct {
	featuremessages.DetailStore
	batchDetails, batchStatuses, batchReactions, batchAttachments, single atomic.Int64
	details                                                               map[string]featuremessages.Detail
	statuses                                                              map[string][]featuremessages.Status
	reactions                                                             map[string][]featuremessages.Reaction
	attachments                                                           map[string][]string
}

type fakeChatArchiveBatchStore struct {
	featurechats.ArchiveStore
	singleMembers, singlePreview atomic.Int64
	batchMembers, batchPreviews  atomic.Int64
}

type revisionChatListCache struct {
	*dummyCache
	revision int64
}

func (f *revisionChatListCache) Increment(_ context.Context, key string, _ int) (int64, error) {
	f.revision++
	f.store[key] = f.revision
	return f.revision, nil
}

func TestChatListCacheUsesRevisionAndInvalidates(t *testing.T) {
	cacheStore := &revisionChatListCache{dummyCache: newDummyCache()}
	server := &Server{cache: cacheStore}
	chats := []chatPublic{{ID: "c1"}}
	server.cacheChatList(context.Background(), "u1", 0, chats)
	got, revision, ok := server.loadCachedChatList(context.Background(), "u1")
	if !ok || revision != 0 || len(got) != 1 || got[0].ID != "c1" {
		t.Fatalf("load cached chat list = (%+v, %d, %v)", got, revision, ok)
	}
	server.bumpChatListRevision(context.Background())
	if _, _, ok := server.loadCachedChatList(context.Background(), "u1"); ok {
		t.Fatal("chat list cache remained valid after revision changed")
	}
}

func (f *fakeChatArchiveBatchStore) Members(context.Context, string) ([]featurechats.Member, error) {
	f.singleMembers.Add(1)
	return nil, nil
}
func (f *fakeChatArchiveBatchStore) MembersBatch(context.Context, []string) (map[string][]featurechats.Member, error) {
	f.batchMembers.Add(1)
	return map[string][]featurechats.Member{"c1": {}}, nil
}
func (f *fakeChatArchiveBatchStore) LastMessagePreview(context.Context, string) (featurechats.MessagePreview, error) {
	f.singlePreview.Add(1)
	return featurechats.MessagePreview{}, nil
}
func (f *fakeChatArchiveBatchStore) LastMessagePreviewsBatch(context.Context, []string) (map[string]featurechats.MessagePreview, error) {
	f.batchPreviews.Add(1)
	content := "latest"
	return map[string]featurechats.MessagePreview{"c1": {ID: "m1", SenderID: "u1", Type: "text", Content: &content, CreatedAt: "2026-11-29T10:00:00Z"}}, nil
}

func TestBuildChatPublicFromRow_UsesBatchedMembersAndPreview(t *testing.T) {
	archive := &fakeChatArchiveBatchStore{}
	server := &Server{chatArchive: featurechats.NewArchiveService(archive), calls: NewCallManager()}
	chat, err := server.buildChatPublicFromRow(featurechats.ChatDetails{
		ID: "c1", FamilyID: "f1", Type: "group", CreatedAt: "2026-11-29T10:00:00Z", UpdatedAt: "2026-11-29T10:00:00Z",
	}, userPublic{ID: "u1", FamilyID: "f1"}, chatBatchData{
		hasMembersBatch: true,
		members:         []featurechats.Member{},
		hasPreviewBatch: true,
		preview:         &featurechats.MessagePreview{ID: "m1", SenderID: "u1", Type: "text", Content: ptrString("latest"), CreatedAt: "2026-11-29T10:00:00Z"},
		hasUnreadBatch:  true,
	})
	if err != nil || chat.LastMessageID == nil || *chat.LastMessageID != "m1" {
		t.Fatalf("batched chat projection = %+v, err=%v", chat, err)
	}
	if archive.singleMembers.Load() != 0 || archive.singlePreview.Load() != 0 || archive.batchMembers.Load() != 0 || archive.batchPreviews.Load() != 0 {
		t.Fatalf("projection unexpectedly reloaded members or preview: %+v", archive)
	}
}

func (f *fakeDetailStore) LoadDetail(_ context.Context, id string) (featuremessages.Detail, error) {
	f.single.Add(1)
	return f.details[id], nil
}
func (f *fakeDetailStore) LoadDetailsBatch(_ context.Context, ids []string) (map[string]featuremessages.Detail, error) {
	f.batchDetails.Add(1)
	res := make(map[string]featuremessages.Detail, len(ids))
	for _, id := range ids {
		if d, ok := f.details[id]; ok {
			res[id] = d
		}
	}
	return res, nil
}
func (f *fakeDetailStore) ListStatusesBatch(_ context.Context, _ []string) (map[string][]featuremessages.Status, error) {
	f.batchStatuses.Add(1)
	return f.statuses, nil
}
func (f *fakeDetailStore) ListReactionsBatch(_ context.Context, _ []string) (map[string][]featuremessages.Reaction, error) {
	f.batchReactions.Add(1)
	return f.reactions, nil
}
func (f *fakeDetailStore) ListAttachmentFileIDsBatch(_ context.Context, _ []string) (map[string][]string, error) {
	f.batchAttachments.Add(1)
	return f.attachments, nil
}

type fakeAccessStore struct {
	featurefiles.AccessStore
	record featurefiles.AccessRecord
}

func (f *fakeAccessStore) LoadAccessRecord(_ context.Context, id, _ string) (featurefiles.AccessRecord, error) {
	r := f.record
	r.ID = id
	return r, nil
}

type fakeHistoryStore struct {
	featuremessages.HistoryStore
	ids []string
}

func (f *fakeHistoryStore) PageIDs(_ context.Context, _ featuremessages.HistoryPage) ([]string, error) {
	return f.ids, nil
}
func (f *fakeHistoryStore) ThreadCounts(_ context.Context, _ string, _ []string) (map[string]int, error) {
	return make(map[string]int), nil
}

func mkTestDetail(id string) featuremessages.Detail {
	txt := "msg"
	return featuremessages.Detail{ID: id, ChatID: "c1", SenderID: "u1", ChatFound: true, Content: &txt, Type: "text", CreatedAt: "2026-11-29T10:00:00Z", UpdatedAt: "2026-11-29T10:00:00Z"}
}

func TestBuildMessages_BatchesQueries(t *testing.T) {
	detailStore := &fakeDetailStore{
		details:     map[string]featuremessages.Detail{"m1": mkTestDetail("m1"), "m2": mkTestDetail("m2"), "m3": mkTestDetail("m3")},
		statuses:    map[string][]featuremessages.Status{"m1": {{UserID: "viewer", Status: "read", CreatedAt: "2026-11-29T10:00:05Z"}}},
		reactions:   map[string][]featuremessages.Reaction{"m2": {{UserID: "viewer", Emoji: "👍"}}},
		attachments: map[string][]string{"m3": {"file-1"}},
	}
	server := &Server{
		messageDetails: featuremessages.NewDetailService(detailStore),
		fileAccess:     featurefiles.NewAccessService(&fakeAccessStore{record: featurefiles.AccessRecord{FamilyID: "f1", SizeBytes: 100, MimeType: "image/png"}}),
	}
	messages, err := server.buildMessages(context.Background(), []string{"m1", "m2", "m3"}, "viewer")
	if err != nil || len(messages) != 3 {
		t.Fatalf("buildMessages unexpected: msgs=%d err=%v", len(messages), err)
	}
	if detailStore.single.Load() != 0 || detailStore.batchDetails.Load() != 1 || detailStore.batchStatuses.Load() != 1 || detailStore.batchReactions.Load() != 1 || detailStore.batchAttachments.Load() != 1 {
		t.Fatalf("batch counters incorrect: single=%d batchDet=%d", detailStore.single.Load(), detailStore.batchDetails.Load())
	}
	if len(messages[0].Statuses) != 1 || len(messages[1].Reactions) != 1 || len(messages[2].Attachments) != 1 {
		t.Fatalf("projection fields missing: %+v", messages)
	}
}

func TestListMessagesPage_BatchesMessageLoading(t *testing.T) {
	detailStore := &fakeDetailStore{details: map[string]featuremessages.Detail{"m1": mkTestDetail("m1"), "m2": mkTestDetail("m2")}}
	server := &Server{
		messageDetails: featuremessages.NewDetailService(detailStore),
		messageHistory: featuremessages.NewHistoryService(&fakeHistoryStore{ids: []string{"m1", "m2"}}),
	}
	messages, hasMore, err := server.listMessagesPage("c1", userPublic{ID: "viewer", FamilyID: "f1"}, "", 10, "", "")
	if err != nil || hasMore || len(messages) != 2 {
		t.Fatalf("listMessagesPage unexpected: msgs=%d hasMore=%v err=%v", len(messages), hasMore, err)
	}
	if detailStore.single.Load() != 0 || detailStore.batchDetails.Load() != 1 {
		t.Fatalf("N+1 detected: single=%d batch=%d", detailStore.single.Load(), detailStore.batchDetails.Load())
	}
}
