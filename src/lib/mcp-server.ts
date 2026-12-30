import { McpServer, SERVER_NAME, SERVER_VERSION, quantakryptoTools } from "@quantakrypto/mcp";

// This is the hosted allowlist. New package tools need a review before exposure.
// All twelve operate only on supplied content and bundled data, including the
// patch verifier, which returns a decision without applying the proposed edit.
const hosted = new Map<string, [title: string, description: string]>([
  [
    "list_rules",
    ["List detection rules", "List the built-in detectors and the cryptographic uses each rule recognizes."],
  ],
  [
    "explain_finding",
    [
      "Explain a cryptographic finding",
      "Look up a detector ID or algorithm and explain the risk and migration options.",
    ],
  ],
  [
    "suggest_hybrid",
    [
      "Recommend a hybrid migration",
      "Recommend a post-quantum or hybrid replacement based on the algorithm, use case and security tier.",
    ],
  ],
  [
    "get_fix_examples",
    [
      "Show migration examples",
      "Look up before-and-after code by algorithm or rule ID. Return guidance when no example is available.",
    ],
  ],
  [
    "verify_fix",
    [
      "Check a code change",
      "Scan a supplied code snippet for remaining findings. Use the language or filename to select detectors.",
    ],
  ],
  [
    "check_dependency",
    [
      "Check a dependency",
      "Look up a package in the offline catalog of dependencies that expose classical cryptography. An absent entry leaves its safety unknown.",
    ],
  ],
  [
    "compare_scans",
    [
      "Compare scan reports",
      "Compare two full qScan JSON reports and return changes in findings, severity, coverage and inventory without source snippets.",
    ],
  ],
  [
    "score_delta",
    [
      "Compare readiness scores",
      "Compare two arrays of findings for changes in readiness score, finding count and harvest-now-decrypt-later exposure.",
    ],
  ],
  [
    "triage_findings",
    [
      "Prepare findings for triage",
      "Build a rubric and verdict template for supplied findings. Use the returned fingerprints when calling apply_triage.",
    ],
  ],
  [
    "apply_triage",
    [
      "Rank findings by exposure",
      "Match supplied verdicts to findings by fingerprint and return a ranked copy. No finding is suppressed.",
    ],
  ],
  [
    "remediate_findings",
    [
      "Prepare remediation guidance",
      "Build instructions and a template for proposing edits to supplied findings. Review each proposal and skip files containing secrets.",
    ],
  ],
  [
    "apply_verified_patch",
    [
      "Verify a proposed patch",
      "Evaluate a full-file edit in memory against the finding, patch policy and size limits. Return an approval decision without writing the file.",
    ],
  ],
]);

// The pinned 0.13.0 server strips annotations and omits descriptions in its
// nested finding schema. Retire these fallbacks when the package supplies them.
const fieldHelp = new Map([
  ["title", "Short name of the finding."],
  ["category", "Cryptographic category assigned by the detector."],
  ["confidence", "Detector confidence in the match."],
  ["message", "Explanation of the detected use."],
  ["remediation", "Migration guidance supplied by the detector."],
  ["file", "Source file identifier from the report. No file is opened."],
  ["line", "Source line number from the report."],
  ["priority", "Recommended timing for remediation."],
]);

interface Field {
  properties?: Record<string, Field>;
  items?: Field;
  description?: string;
}

function documentFields(schema: Field) {
  if (schema.items) documentFields(schema.items);
  for (const [name, field] of Object.entries(schema.properties ?? {})) {
    field.description ??= fieldHelp.get(name);
    documentFields(field);
  }
}

class HostedServer extends McpServer {
  override listTools() {
    return super.listTools().map((tool) => {
      if ("annotations" in tool) return tool;
      const [title, description] = hosted.get(tool.name)!;
      const inputSchema = structuredClone(tool.inputSchema);
      documentFields(inputSchema as Field);
      return {
        ...tool,
        title,
        description,
        inputSchema,
        annotations: {
          title,
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      };
    });
  }
}

export const mcpServer = new HostedServer({
  info: { name: SERVER_NAME, version: SERVER_VERSION },
  instructions:
    "Sign in with OAuth to call tools. Check a code snippet with verify_fix, compare two qScan reports with compare_scans or look up a rule with explain_finding. Send only content you are authorized to share and omit secrets. Tools cannot open your files, edit code or probe hosts.",
});

for (const tool of quantakryptoTools) {
  if (hosted.has(tool.name)) mcpServer.registerTool(tool);
}
