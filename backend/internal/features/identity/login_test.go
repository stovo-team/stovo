package identity

import (
	"context"
	"errors"
	"testing"
)

type loginAccountStoreFake struct {
	account  LoginAccount
	accounts []LoginAccount
	err      error
	got      string
	gotIDs   []string
}

func (f *loginAccountStoreFake) LoginAccountByUsername(_ context.Context, username string) (LoginAccount, error) {
	f.got = username
	return f.account, f.err
}

func (f *loginAccountStoreFake) LoginAccountByID(_ context.Context, id string) (LoginAccount, error) {
	f.got = id
	return f.account, f.err
}

func (f *loginAccountStoreFake) LoginAccountsByIDs(_ context.Context, ids []string) ([]LoginAccount, error) {
	f.gotIDs = append([]string(nil), ids...)
	return f.accounts, f.err
}

func TestLoginAccountServiceDelegatesLookup(t *testing.T) {
	store := &loginAccountStoreFake{account: LoginAccount{ID: "user-1"}}
	got, err := NewLoginAccountService(store).ByUsername(context.Background(), "Ada")
	if err != nil || got.ID != "user-1" || store.got != "Ada" {
		t.Fatalf("got account=%+v err=%v username=%q", got, err, store.got)
	}
}

func TestLoginAccountServicePropagatesStoreError(t *testing.T) {
	want := errors.New("store unavailable")
	_, err := NewLoginAccountService(&loginAccountStoreFake{err: want}).ByUsername(context.Background(), "Ada")
	if !errors.Is(err, want) {
		t.Fatalf("got %v, want %v", err, want)
	}
}

func TestLoginAccountServiceDelegatesIDLookup(t *testing.T) {
	store := &loginAccountStoreFake{account: LoginAccount{ID: "user-1"}}
	got, err := NewLoginAccountService(store).ByID(context.Background(), "user-1")
	if err != nil || got.ID != "user-1" || store.got != "user-1" {
		t.Fatalf("got account=%+v err=%v id=%q", got, err, store.got)
	}
}

func TestLoginAccountServiceDelegatesBatchIDLookup(t *testing.T) {
	store := &loginAccountStoreFake{accounts: []LoginAccount{{ID: "user-1"}, {ID: "user-2"}}}
	got, err := NewLoginAccountService(store).ByIDs(context.Background(), []string{"user-1", "user-2"})
	if err != nil || len(got) != 2 || got[0].ID != "user-1" || len(store.gotIDs) != 2 {
		t.Fatalf("got accounts=%+v err=%v ids=%v", got, err, store.gotIDs)
	}
}
