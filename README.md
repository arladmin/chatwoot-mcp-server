# chatwoot-mcp-server

Read-only MCP server for Chatwoot, exposed over StreamableHTTP. TypeScript, StreamableHTTP transport, IP allowlist + shared secret, GHCR image published from GitHub Actions, deployed via Portainer.

**v0.1 scope: read-only.** No conversations are modified, no messages are sent, no labels or assignments are changed. Write tools can be added in v0.2.

## Tools (14)

### Conversations (6)
- `list_conversations` — filters: `assignee_type`, `status`, `q`, `inbox_id`, `team_id`, `labels`, `page`, `updated_within`
- `get_conversation` — full conversation + messages
- `get_conversation_counts` — `mine_count`, `unassigned_count`, `assigned_count`, `all_count`
- `filter_conversations` — advanced boolean filter via `POST /conversations/filter` (POST but non-mutating)
- `get_conversation_labels` — labels currently on a conversation
- `get_reporting_events` — first response time, resolution time, SLA metrics

### Messages (1)
- `list_messages` — paginated via `before` / `after` message IDs

### Contacts (3)
- `search_contacts`, `get_contact`, `get_contact_conversations`

### Metadata (4)
- `list_inboxes`, `list_agents`, `list_teams`, `list_account_labels`

All endpoints verified against [Chatwoot Developer Docs](https://developers.chatwoot.com/api-reference). Auth header: `api_access_token`. Base path: `{CHATWOOT_URL}/api/v1/accounts/{ACCOUNT_ID}`.

## Configuration

| Var | Purpose |
|---|---|
| `CHATWOOT_URL` | Base URL of your Chatwoot instance, no trailing slash |
| `CHATWOOT_API_TOKEN` | User API access token (Profile → Access Token) |
| `CHATWOOT_ACCOUNT_ID` | Numeric account ID from the dashboard URL |
| `PORT` | Default `3000` |
| `ALLOWED_CIDRS` | Comma-separated CIDRs. Populate with [Anthropic's IP ranges](https://docs.claude.com/en/api/ip-addresses) for Claude custom-connector access |
| `MCP_SHARED_SECRET` | Optional `X-MCP-Secret` header value |
| `LOG_LEVEL` | `error` / `warn` / `info` / `debug` |

For read-only use, create a dedicated bot user in Chatwoot with **Agent** role on the inboxes you want exposed, and use that user's API token. An admin token gives the MCP more permissions than it needs.

## Deploy flow (GitHub → GHCR → Portainer)

### 1. Push to GitHub

```bash
gh repo create <owner>/chatwoot-mcp-server --private --source=. --remote=origin --push
```

The two workflows in `.github/workflows/` will trigger on push to `main`:
- `ci.yml` — TypeScript typecheck
- `docker-publish.yml` — builds and pushes `ghcr.io/<owner>/chatwoot-mcp-server:main` (and tag-based images on semver tags)

After the first successful run, the image is at:
```
ghcr.io/<owner>/chatwoot-mcp-server:main
```

By default GHCR packages created by Actions are **private**. Either make it public (Packages → Package settings → Change visibility) or add a registry credential in Portainer (Personal Access Token with `read:packages`).

### 2. Portainer stack (GHCR pull)

Portainer → Stacks → **Add stack** → Build method: **Repository**.

- Repository URL: `https://github.com/<owner>/chatwoot-mcp-server`
- Reference: `refs/heads/main`
- Compose path: `docker-compose.ghcr.yml`
- Environment variables:
  ```
  GHCR_OWNER=<owner>
  IMAGE_TAG=main
  CHATWOOT_URL=<your chatwoot url>
  CHATWOOT_API_TOKEN=<paste>
  CHATWOOT_ACCOUNT_ID=<numeric id>
  ALLOWED_CIDRS=<anthropic CIDRs, comma-separated>
  MCP_SHARED_SECRET=<random string, 32+ chars>
  LOG_LEVEL=info
  ```
- Enable "Automatic updates" if you want Portainer to re-pull on push to main. Otherwise redeploy manually.

### 3. Nginx Proxy Manager

Add a proxy host `<your public hostname>` → `http://<droplet-ip>:3000`. Enable SSL + Force SSL + WebSockets (required for SSE streaming from StreamableHTTP).

### 4. Verify

```bash
export BASE=https://<your public hostname>
export SECRET=<your MCP_SHARED_SECRET>

# Health
curl $BASE/healthz

# MCP initialise
curl -sD - -X POST $BASE/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "X-MCP-Secret: $SECRET" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1.0"}}}'

# tools/list — grab mcp-session-id from initialise response headers first
curl -s -X POST $BASE/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "X-MCP-Secret: $SECRET" \
  -H "Mcp-Session-Id: <sid>" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

## Wire into Claude

### Claude.ai (custom connector)
Settings → Connectors → Add custom connector → URL: `https://<your public hostname>/mcp`. Add custom header `X-MCP-Secret: <value>` if you set a shared secret.

### Claude Desktop (Windows) via `mcp-remote`
In `%APPDATA%\Claude\claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "chatwoot": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://<your public hostname>/mcp",
        "--header",
        "X-MCP-Secret:${CHATWOOT_MCP_SECRET}"
      ],
      "env": {
        "CHATWOOT_MCP_SECRET": "<same value as MCP_SHARED_SECRET>"
      }
    }
  }
}
```

## Local dev

```bash
npm install
cp .env.example .env  # fill in CHATWOOT_URL, CHATWOOT_API_TOKEN, CHATWOOT_ACCOUNT_ID
npm run dev
```

## Roadmap

- v0.2 — optional write tools behind `ALLOW_WRITES=true` flag: `send_message`, `toggle_conversation_status`, `update_conversation`, `add_labels`, `assign_conversation`
- v0.3 — webhook receiver for event-driven flows
