package app

import (
	"context"
	"sync/atomic"
	"testing"

	featurefiles "stovo-messenger/backend/internal/features/files"
	featuremessages "stovo-messenger/backend/internal/features/messages"
)

type fakeDetailStore struct {
	featuremessages.DetailStore
	batchDetails, batchStatuses, batchReactions, batchAttachments, single atomic.Int64
	details     map[string]featuremessages.Detail
	statuses    map[string][]featuremessages.Status
	reactions   map[string][]featuremessages.Reaction
	attachments map[string][]string
}

func (f *fakeDetailStore) LoadDetail(_ context.Context, id string) (featuremessages.Detail, error) {
	f.single.Add(1); return f.details[id], nil
}
func (f *fakeDetailStore) LoadDetailsBatch(_ context.Context, ids []string) (map[string]featuremessages.Detail, error) {
	f.batchDetails.Add(1); res := make(map[string]featuremessages.Detail, len(ids))
	for _, id := range ids { if d, ok := f.details[id]; ok { res[id] = d } }
	return res, nil
}
func (f *fakeDetailStore) ListStatusesBatch(_ context.Context, _ []string) (map[string][]featuremessages.Status, error) {
	f.batchStatuses.Add(1); return f.statuses, nil
}
func (f *fakeDetailStore) ListReactionsBatch(_ context.Context, _ []string) (map[string][]featuremessages.Reaction, error) {
	f.batchReactions.Add(1); return f.reactions, nil
}
func (f *fakeDetailStore) ListAttachmentFileIDsBatch(_ context.Context, _ []string) (map[string][]string, error) {
	f.batchAttachments.Add(1); return f.attachments, nil
}

type fakeAccessStore struct {
	featurefiles.AccessStore
	record featurefiles.AccessRecord
}

func (f *fakeAccessStore) LoadAccessRecord(_ context.Context, id, _ string) (featurefiles.AccessRecord, error) {
	r := f.record; r.ID = id; return r, nil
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
