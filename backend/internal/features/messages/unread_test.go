package messages

import (
	"context"
	"errors"
	"testing"
)

type unreadStoreFake struct {
	count int
	err   error
}

func (f unreadStoreFake) UnreadCount(context.Context, string, string) (int, error) {
	return f.count, f.err
}
func (f unreadStoreFake) UnreadCounts(context.Context, []string, string) (map[string]int, error) {
	return map[string]int{"chat": f.count}, f.err
}

func TestUnreadServiceDelegatesAndPropagatesErrors(t *testing.T) {
	svc := NewUnreadService(unreadStoreFake{count: 3})
	count, err := svc.Count(context.Background(), "chat", "user")
	if err != nil || count != 3 {
		t.Fatalf("count=%d err=%v", count, err)
	}
	counts, err := svc.Counts(context.Background(), []string{"chat"}, "user")
	if err != nil || counts["chat"] != 3 {
		t.Fatalf("counts=%+v err=%v", counts, err)
	}
	want := errors.New("store unavailable")
	_, err = NewUnreadService(unreadStoreFake{err: want}).Count(context.Background(), "chat", "user")
	if !errors.Is(err, want) {
		t.Fatalf("err=%v", err)
	}
}
