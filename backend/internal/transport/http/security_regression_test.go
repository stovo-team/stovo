package http

import "testing"

func TestSanitizeLogField(t *testing.T) {
	got := sanitizeLogField("/api/test\r\nforged=1\x1b")
	if got != "/api/test  forged=1 " {
		t.Fatalf("sanitizeLogField() = %q", got)
	}
}

func TestIsSecureCookieContext(t *testing.T) {
	if !isSecureCookieContext("https://stovo.app") {
		t.Fatal("expected https URL to be secure")
	}
	if !isSecureCookieContext("") {
		t.Fatal("expected empty URL to default to secure")
	}
	if isSecureCookieContext("http://localhost:5174") {
		t.Fatal("expected http URL to allow non-secure cookie for local dev")
	}
}
