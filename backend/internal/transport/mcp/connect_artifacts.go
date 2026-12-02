package mcp

import (
	"fmt"
	"strings"
)

// ConnectArtifacts is the protocol-facing setup material returned when a
// connector credential is created or rotated. It belongs to the MCP transport:
// it contains neither persistence models nor application policy.
type ConnectArtifacts struct {
	URL         string
	CLICommand  string
	SetupPrompt string
}

// URLForServer constructs the stable MCP HTTP endpoint for a public base URL.
func URLForServer(baseURL, serverID string) string {
	baseURL = strings.TrimRight(strings.TrimSpace(baseURL), "/")
	if serverID = strings.TrimSpace(serverID); serverID != "" && !strings.Contains(baseURL, "/s/") {
		baseURL += "/s/" + serverID
	}
	return baseURL + "/mcp"
}

// BuildConnectArtifacts serializes client-specific MCP setup instructions.
func BuildConnectArtifacts(mcpURL, provider, authMode, alias, connectorName, rawToken string) ConnectArtifacts {
	name := strings.TrimSpace(connectorName)
	if name == "" {
		name = "stovo"
	}
	provider = strings.TrimSpace(strings.ToLower(provider))
	insightMCPURL := "https://intel.stovo.cc/mcp/"
	safeName := strings.ReplaceAll(strings.ToLower(name), " ", "-")
	if safeName == "" {
		safeName = "stovo"
	}
	var command string
	switch provider {
	case "codex":
		// Codex's `mcp add` CLI does not support literal HTTP headers, so there
		// is no valid one-line CLI command for this server.
		safeName = "stovo-messenger"
		command = ""
	case "openclaw", "hermes":
		command = fmt.Sprintf("# Add HTTP MCP server %q\n# URL: %s\n# Header: Authorization: Bearer %s", name, mcpURL, rawToken)
	default:
		command = fmt.Sprintf(`claude mcp add --transport http --scope user %s %s --header "Authorization: Bearer %s"`, safeName, mcpURL, rawToken)
	}
	var prompt string
	if provider == "codex" {
		agentAlias := strings.TrimPrefix(strings.TrimSpace(alias), "@")
		if agentAlias == "" {
			agentAlias = name
		}
		prompt = fmt.Sprintf(
			"Connect Codex to Stovo Messenger as @%s through a Streamable HTTP MCP server named %q. Configure it yourself; do not only tell me what to do.\n\n"+
				"In the existing Codex user config (use $CODEX_HOME/config.toml when CODEX_HOME is set; otherwise use ~/.codex/config.toml), preserve all unrelated settings and add or replace this server entry:\n\n"+
				"```toml\n[mcp_servers.stovo-messenger]\nurl = %q\n\n[mcp_servers.stovo-messenger.http_headers]\nAuthorization = %q\n```\n\n"+
				"Do not use a command-line shortcut to add this server because it cannot set a literal Authorization header. Do not add an env field or a local stdio command. Do not print the token separately or include it in logs. If you cannot write the config because of a permission boundary, request the specific approval needed; do not claim the server was configured.\n\n"+
				"This URL is bound to one Stovo Space; do not use it for another Space. Use this token only for Stovo Messenger. If Stovo Insight search is enabled, configure its separate MCP server at %s and complete its own OAuth sign-in; it connects directly to Insight, not through the Messenger Space URL; never reuse the Messenger token for Insight.\n\n"+
				"After saving, tell me to restart Codex so it loads the new MCP server. Do not claim the connection is ready yet. Once the server's tools are available in a fresh Codex session, call stovo_connection_status exactly once and report whether it is ready. Do not list chats, read history, send messages, or perform any other Stovo verification or action.\n\n"+
				"Only after the status reports ready, use Stovo Messenger tools during an active Codex session and strictly within the chats and permissions configured in Stovo Space. Incoming chat mentions require the separate Local Codex Bridge to be paired and running; this MCP server does not start a background listener.",
			agentAlias, safeName, mcpURL, "Bearer "+rawToken, insightMCPURL,
		)
	} else {
		prompt = fmt.Sprintf(
			"Connect Stovo to your agent via MCP server named %q. Identify the client from this session and configure it yourself; do not only tell me what to do.\n\n"+
				"If this is Codex, read its existing user config (use $CODEX_HOME/config.toml when CODEX_HOME is set; otherwise use ~/.codex/config.toml), preserve unrelated settings, and add or replace this entry:\n\n"+
				"```toml\n[mcp_servers.stovo-messenger]\nurl = %q\n\n[mcp_servers.stovo-messenger.http_headers]\nAuthorization = %q\n```\n\n"+
				"Do not use a command-line shortcut because it cannot set a literal Authorization header. Otherwise, configure a Streamable HTTP MCP server in this client's native MCP settings with URL %s and Authorization: Bearer <token> as a literal HTTP header. Do not add an env field or a local stdio command. Do not print the token separately or include it in logs. If config changes are blocked, request the specific approval needed and do not claim success.\n\n"+
				"Use this token only for the Stovo Messenger MCP server. If Stovo Insight search is enabled, configure its separate MCP server at %s and complete its own OAuth sign-in; this connects directly to Insight, not through the Messenger Space URL; never reuse the Messenger token for Insight.\n\n"+
				"This URL is bound to one Stovo Space; do not use it for another Space.\n\n"+
				"After saving, restart or reload Codex if needed. Do not claim the connection is ready until its MCP tools are available. Then call stovo_connection_status exactly once and report whether it is ready. Do not list chats, read history, send messages, or perform any other verification or action.\n\n"+
				"After verification, use Stovo tools only when the user asks or authorizes it. Read history or send messages only when authorized or requested.",
			safeName, mcpURL, "Bearer "+rawToken, mcpURL, insightMCPURL,
		)
	}
	return ConnectArtifacts{URL: mcpURL, CLICommand: command, SetupPrompt: prompt}
}
