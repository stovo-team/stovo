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
		// Keep the MCP server id stable and descriptive. A connector's display
		// name (or the agent application's name) should not become its config key.
		safeName = "stovo-messenger"
		command = fmt.Sprintf(`codex mcp add %s --url %s --header "Authorization: Bearer %s"`, safeName, mcpURL, rawToken)
	case "openclaw", "hermes":
		command = fmt.Sprintf("# Add HTTP MCP server %q\n# URL: %s\n# Header: Authorization: Bearer %s", name, mcpURL, rawToken)
	default:
		command = fmt.Sprintf(`claude mcp add --transport http --scope user %s %s --header "Authorization: Bearer %s"`, safeName, mcpURL, rawToken)
	}
	prompt := fmt.Sprintf(
		"Connect Stovo to your agent via MCP server named %q.\n"+
			"MCP URL: %s\n"+
			"Authorization: Bearer %s\n\n"+
			"Use the provided client-specific setup command. This is a Streamable HTTP server: set the Authorization header directly; do not add an env field or configure a local stdio command.\n\n"+
			"Use this token only for the Stovo Messenger MCP server. If Stovo Insight search is enabled, configure its separate MCP server at %s and complete its own OAuth sign-in; this endpoint connects directly to Insight, not through the Messenger Space URL. Never reuse the Messenger token for Insight.\n\n"+
			"This URL is bound to one Stovo Space; do not use it for another Space.\n\n"+
			"To test the connection, first save the server and restart/reload the agent if it requests that. Then send this test prompt: ‘Call stovo_connection_status and tell me whether the connection is ready. Do not list chats or send messages.’\n\n"+
			"If status is ready, call stovo_list_chats only when the user asks to see chats. Read history or send messages only when authorized or requested.",
		safeName, mcpURL, rawToken, insightMCPURL,
	)
	if provider == "codex" {
		prompt += "\n\nIncoming chat mentions require the Local Codex Bridge to be paired and running; adding this MCP server alone does not start a background listener."
	}
	return ConnectArtifacts{URL: mcpURL, CLICommand: command, SetupPrompt: prompt}
}
