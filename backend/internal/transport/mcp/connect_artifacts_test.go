package mcp

import (
	"strings"
	"testing"
)

func TestBuildConnectArtifactsPreservesClientSpecificContracts(t *testing.T) {
	artifacts := BuildConnectArtifacts("https://stovo.test/mcp", "codex", "api", "codex", "Stovo", "token")
	if artifacts.URL != "https://stovo.test/mcp" {
		t.Fatalf("URL = %q", artifacts.URL)
	}
	if artifacts.CLICommand != `codex mcp add stovo-messenger --url https://stovo.test/mcp --header "Authorization: Bearer token"` {
		t.Fatalf("unexpected command: %q", artifacts.CLICommand)
	}
	if artifacts.SetupPrompt == "" {
		t.Fatal("setup prompt is empty")
	}
	if !strings.Contains(artifacts.SetupPrompt, `named "stovo-messenger"`) {
		t.Fatalf("expected prompt to contain the MCP server name: %s", artifacts.SetupPrompt)
	}
	if !strings.Contains(artifacts.SetupPrompt, "This URL is bound to one Stovo Space") || !strings.Contains(artifacts.SetupPrompt, "stovo_connection_status") {
		t.Fatalf("expected post-connection logic in prompt: %s", artifacts.SetupPrompt)
	}
	for _, want := range []string{"named \"stovo-messenger\"", "In your coding agent", "Do not add an env field", "local stdio command", "Use this token only for the Stovo Messenger MCP server", "complete its own OAuth sign-in", "never reuse the Messenger token for Insight", "To verify the connection", "call stovo_connection_status once", "Do not list chats, read history, send messages, or perform any other verification or action."} {
		if !strings.Contains(artifacts.SetupPrompt, want) {
			t.Errorf("expected prompt to contain %q: %s", want, artifacts.SetupPrompt)
		}
	}
	if !strings.Contains(artifacts.SetupPrompt, "https://intel.stovo.cc/mcp/") || !strings.Contains(artifacts.SetupPrompt, "not through the Messenger Space URL") {
		t.Fatalf("expected Insight setup to use its direct endpoint: %s", artifacts.SetupPrompt)
	}
	if !strings.Contains(artifacts.SetupPrompt, "Local Codex Bridge") || !strings.Contains(artifacts.SetupPrompt, "does not start a background listener") {
		t.Fatalf("expected Codex prompt to explain the background bridge requirement: %s", artifacts.SetupPrompt)
	}
	for _, unwanted := range []string{"Claude Code", "Codex CLI", "stovo_list_chats"} {
		if strings.Contains(artifacts.SetupPrompt, unwanted) {
			t.Errorf("expected prompt not to contain %q: %s", unwanted, artifacts.SetupPrompt)
		}
	}
	if strings.Contains(artifacts.SetupPrompt, "@") {
		t.Fatalf("expected prompt not to mention alias: %s", artifacts.SetupPrompt)
	}
}

func TestURLForServerDoesNotDuplicateServerRoute(t *testing.T) {
	if got, want := URLForServer("https://stovo.test/s/family", "family"), "https://stovo.test/s/family/mcp"; got != want {
		t.Fatalf("URLForServer = %q, want %q", got, want)
	}
}
