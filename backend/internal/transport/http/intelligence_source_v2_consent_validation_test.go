package http

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSourceV2ConsentAcceptsIndependentCodexAndReplyGrants(t *testing.T) {
	for grant, enabled := range map[string]bool{"codex": true, "reply": false} {
		if !validSourceV2ConsentGrant(grant) {
			t.Fatalf("consent grant %q was rejected", grant)
		}
		if !validSourceV2ConsentGrants(map[string]bool{grant: enabled}) {
			t.Fatalf("independent consent grant %q=%v was rejected", grant, enabled)
		}
	}
}

func TestSourceV2ConsentRejectsUnknownGrant(t *testing.T) {
	if validSourceV2ConsentGrants(map[string]bool{"admin": true}) {
		t.Fatal("unknown consent grant was accepted")
	}
}

func TestSourceV2ConsentScopeRequiresExplicitConfirmationForAllChats(t *testing.T) {
	tests := []struct {
		name, kind, chatID string
		confirmed          bool
		want               bool
	}{
		{name: "existing single chat", kind: "chat", chatID: "chat-a", want: true},
		{name: "confirmed Space scope", kind: "space", confirmed: true, want: true},
		{name: "unconfirmed Space scope", kind: "space", want: false},
		{name: "chat scope without chat", kind: "chat", want: false},
		{name: "Space scope cannot smuggle a chat ID", kind: "space", chatID: "chat-a", confirmed: true, want: false},
		{name: "unknown scope", kind: "tenant", confirmed: true, want: false},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if got := validSourceV2ConsentScope(test.kind, test.chatID, test.confirmed); got != test.want {
				t.Fatalf("validSourceV2ConsentScope(%q, %q, %v) = %v, want %v", test.kind, test.chatID, test.confirmed, got, test.want)
			}
		})
	}
}

func TestSourceV2ConsentClientCanOnlyRevokeWholeConnection(t *testing.T) {
	var userAuthCalls, clientRevokeCalls int
	var revokedConnection string
	handler := NewIntelligenceSourceV2ConsentHandler(IntelligenceSourceV2ConsentHandlerConfig{
		Authenticate: func(*http.Request) (IntelligenceSourceV2ConsentPrincipal, error) {
			userAuthCalls++
			return IntelligenceSourceV2ConsentPrincipal{UserID: "user", FamilyID: "family"}, nil
		},
		Operations: IntelligenceSourceV2ConsentOperations{
			Revoke: func(context.Context, *http.Request, IntelligenceSourceV2ConsentPrincipal, string, string) error {
				return nil
			},
			RevokeClient: func(_ context.Context, _ *http.Request, clientID, clientSecret, connectionID string) error {
				if clientID != "trusted-client" || clientSecret != "trusted-secret" {
					t.Fatalf("client credentials = %q / %q", clientID, clientSecret)
				}
				clientRevokeCalls++
				revokedConnection = connectionID
				return nil
			},
		},
	})
	request := httptest.NewRequest(http.MethodPost, "/revoke", strings.NewReader(`{"connection_id":"source-1","grant":"connection"}`))
	request.SetBasicAuth("trusted-client", "trusted-secret")
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusOK || response.Body.String() != `{"revoked":true}`+"\n" {
		t.Fatalf("client revoke response = %d %q", response.Code, response.Body.String())
	}
	if clientRevokeCalls != 1 || revokedConnection != "source-1" || userAuthCalls != 0 {
		t.Fatalf("client revoke calls=%d id=%q user auth calls=%d", clientRevokeCalls, revokedConnection, userAuthCalls)
	}

	request = httptest.NewRequest(http.MethodPost, "/revoke", strings.NewReader(`{"connection_id":"source-1","grant":"read"}`))
	request.SetBasicAuth("trusted-client", "trusted-secret")
	request.Header.Set("Content-Type", "application/json")
	response = httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusBadRequest || clientRevokeCalls != 1 {
		t.Fatalf("client grant revoke response = %d calls=%d", response.Code, clientRevokeCalls)
	}
}
