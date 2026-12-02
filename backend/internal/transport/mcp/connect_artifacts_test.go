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
	if artifacts.CLICommand != "" {
		t.Fatalf("expected no unsupported Codex CLI command, got %q", artifacts.CLICommand)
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
	for _, want := range []string{"named \"stovo-messenger\"", "Configure it yourself", "$CODEX_HOME/config.toml", "~/.codex/config.toml", "http_headers", "Do not add an env field", "local stdio command", "Use this token only for Stovo Messenger", "complete its own OAuth sign-in", "never reuse the Messenger token for Insight", "restart Codex", "call stovo_connection_status exactly once", "Do not list chats, read history, send messages, or perform any other Stovo verification or action."} {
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
	if !strings.Contains(artifacts.SetupPrompt, "@codex") {
		t.Fatalf("expected prompt to include the configured agent alias: %s", artifacts.SetupPrompt)
	}
}

func TestBuildConnectArtifactsGenericPromptDetectsCodex(t *testing.T) {
	artifacts := BuildConnectArtifacts("https://stovo.test/mcp", "claude_code", "api", "codex", "Stovo", "token")
	for _, want := range []string{"Identify the client from this session", "If this is Codex", "$CODEX_HOME/config.toml", "http_headers", "literal Authorization header", "Do not add an env field", "Do not claim the connection is ready", "call stovo_connection_status exactly once"} {
		if !strings.Contains(artifacts.SetupPrompt, want) {
			t.Errorf("expected generic setup prompt to contain %q: %s", want, artifacts.SetupPrompt)
		}
	}
}

func TestURLForServerDoesNotDuplicateServerRoute(t *testing.T) {
	if got, want := URLForServer("https://stovo.test/s/family", "family"), "https://stovo.test/s/family/mcp"; got != want {
		t.Fatalf("URLForServer = %q, want %q", got, want)
	}
}
