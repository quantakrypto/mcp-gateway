import assert from "node:assert/strict";
import test from "node:test";
import { SERVER_VERSION } from "@quantakrypto/mcp";
import { mcpServer } from "../src/lib/mcp-server.ts";

const expected = [
  "apply_triage",
  "apply_verified_patch",
  "check_dependency",
  "compare_scans",
  "explain_finding",
  "get_fix_examples",
  "list_rules",
  "remediate_findings",
  "score_delta",
  "suggest_hybrid",
  "triage_findings",
  "verify_fix",
];

function checkFields(schema, path) {
  for (const [name, field] of Object.entries(schema.properties ?? {})) {
    assert.ok(field.description?.trim(), path + "." + name);
    checkFields(field, path + "." + name);
  }
  if (schema.items) checkFields(schema.items, path + "[]");
}

function checkTools(tools) {
  assert.deepEqual(tools.map((t) => t.name).sort(), expected);
  for (const tool of tools) {
    assert.match(tool.name, /^[a-z_]{1,64}$/);
    assert.ok(tool.title?.trim() && tool.description?.trim(), tool.name);
    assert.equal(tool.inputSchema.type, "object");
    checkFields(tool.inputSchema, tool.name);
    assert.deepEqual(
      tool.annotations,
      {
        title: tool.title,
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      tool.name,
    );
    assert.equal("handler" in tool, false);
  }
}

const rpc = (method, params = {}) => ({ jsonrpc: "2.0", id: 1, method, params });
const call = (name) => rpc("tools/call", { name, arguments: {} });

test("only reviewed content tools are discoverable and callable", async () => {
  checkTools((await mcpServer.handle(rpc("tools/list"))).result.tools);
  for (const name of ["scan_path", "inventory_crypto", "generate_cbom", "plan_migration", "probe_endpoint"]) {
    assert.match((await mcpServer.handle(call(name))).error.message, /unknown tool/);
  }
  assert.match((await mcpServer.handle(call("list_rules"))).result.content[0].text, /detector catalog/);
});

const origin = process.env.MCP_TEST_ORIGIN;
test("HTTP discovery advertises the installed server and protects execution", { skip: !origin }, async () => {
  const request = async (path, body) => {
    const response = await fetch(new URL(path, origin), {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    assert.match(response.headers.get("strict-transport-security") ?? "", /max-age=31536000/);
    return response;
  };
  const initialize = await request(
    "/mcp",
    rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "directory-check", version: "1" },
    }),
  );
  const { result } = await initialize.json();
  assert.equal(result.serverInfo.version, SERVER_VERSION);
  assert.equal(result.serverInfo.websiteUrl, "https://quantakrypto.com/mcp");
  assert.doesNotMatch(result.instructions, /scan_path|inventory_crypto|probe_endpoint/);
  checkTools((await (await request("/mcp", rpc("tools/list"))).json()).result.tools);
  for (const body of [call("list_rules"), rpc("resources/read"), rpc("prompts/get")]) {
    const denial = await request("/mcp", body);
    assert.equal(denial.status, 401);
    assert.match(denial.headers.get("www-authenticate") ?? "", /^Bearer .*resource_metadata=/i);
    await denial.body?.cancel();
  }
  const resource = await (await request("/.well-known/oauth-protected-resource")).json();
  assert.equal(resource.resource, new URL("/mcp", origin).href);
  const oauth = await (await request("/.well-known/oauth-authorization-server")).json();
  assert.ok(resource.authorization_servers.includes(oauth.issuer));
  assert.ok(oauth.code_challenge_methods_supported.includes("S256"));
  assert.equal(new URL(oauth.authorization_endpoint).origin, new URL(origin).origin);
});
