# Web Quality MCP

<img align="right" src="assets/logo.svg" alt="Terminal and monitor mark" width="80" height="80" />

**Engineering quality gate for frontend releases** — responsive layouts, bidirectional UI, and automated accessibility testing from one local MCP tool.

[Setup](#installation) · [Codex](#connect-to-codex) · [Tool reference](#tool-reference) · [Tests](#development-and-tests) · [Report an issue](https://github.com/ahmedsaeed1-eng/web-quality-mcp/issues)

[![CI on main](https://github.com/ahmedsaeed1-eng/web-quality-mcp/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/ahmedsaeed1-eng/web-quality-mcp/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush) [![GitHub stars](https://img.shields.io/github/stars/ahmedsaeed1-eng/web-quality-mcp?style=flat-square&label=GitHub%20stars)](https://github.com/ahmedsaeed1-eng/web-quality-mcp/stargazers) [![MIT license](https://img.shields.io/badge/license-MIT-0f766e?style=flat-square)](LICENSE) [![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-43853d?style=flat-square&logo=node.js&logoColor=white)](package.json) [![Model Context Protocol stdio](https://img.shields.io/badge/MCP-stdio-2563eb?style=flat-square)](server.json)

![Engineering-style report from a real local fixture audit](assets/audit-report.svg)

The report above visualizes a real disposable fixture audit: 8 completed viewport/direction cases, 12 layout findings and 8 accessibility violations from deliberately introduced defects. It is an illustration of JSON output, not a hosted dashboard or the result of auditing a production application. Findings repeat across cases.

## At a glance

| Check | Coverage |
| --- | --- |
| Responsive design | Four default widths: mobile, tablet, laptop and desktop |
| Direction | LTR and RTL, tested with isolated browser contexts |
| Layout | Horizontal overflow and likely text clipping |
| Accessibility | Automated axe-core rule results |
| Output | Structured JSON with per-case and aggregate results |

## What it checks

- Responsive viewport matrix: 360, 768, 1024, and 1440 CSS pixels by default.
- LTR and RTL directions, in fresh browser contexts for each combination.
- Document and element horizontal overflow.
- Likely clipped text in fixed-size or hidden-overflow containers.
- axe-core automated accessibility findings with rule ID, impact, affected
  nodes, selectors, and upstream guidance.
- Machine-readable JSON and a summary across all attempted viewports.

No crawling, form submission, remote site automation, or security testing.

## Package installation

Once this version is published to npm by the repository maintainer, register
the pinned local stdio server directly with Codex:

```sh
codex mcp add web-quality -- npx --yes ahmedsaeed-web-quality-mcp@0.1.0
```

Or install the exact release and use the installed command:

```sh
npm install -g ahmedsaeed-web-quality-mcp@0.1.0
codex mcp add web-quality -- web-quality-mcp
```

The package metadata declares the MCP Registry identity
`io.github.ahmedsaeed1-eng/web-quality-mcp`. The official registry entry is a separate
publication step after npm release; local stdio use does not require it.

Install its matching Chromium browser before running an audit:

```sh
npx --yes playwright@1.65.1 install chromium
```

The npm package name is intentionally distinct from an unrelated package
named `web-quality-mcp`. The installed command remains
`web-quality-mcp`, and the tool's loopback-only behavior is unchanged.

## Installation

Requires Node.js 20+ and a Chromium browser. The Linux build and integration tests were verified for version 0.1.0. Windows setup instructions are provided; Windows test results are not yet verified.

Clone and build:

```bash
git clone https://github.com/ahmedsaeed1-eng/web-quality-mcp.git
cd web-quality-mcp
npm ci
npx playwright install chromium
npm run build
```

Playwright may require additional OS libraries on Linux. Install those using
the official Playwright installation instructions on a machine you maintain.

## Connect to Codex

Register the locally built executable with the [Codex MCP configuration](https://developers.openai.com/codex/mcp):

```bash
codex mcp add web-quality -- node /absolute/path/to/web-quality-mcp/dist/server.js
```

Alternatively, add the following to your Codex user configuration:

```toml
[mcp_servers.web-quality]
command = "node"
args = ["/absolute/path/to/web-quality-mcp/dist/server.js"]
```

On Windows use the absolute path to your checked-out project's
`dist/server.js` file with forward slashes or escaped backslashes in TOML.
Restart/reload your MCP client as necessary and start your frontend dev server.

Example prompt:

> Run the web-quality local UI audit against http://localhost:3000/ at four
> viewport widths in RTL and LTR. Explain failures and propose corrections.

## Tool reference

`audit_local_ui` accepts the following arguments:

```json
{
  "url": "http://localhost:3000/",
  "widths": [360, 768, 1024, 1440],
  "directions": ["ltr", "rtl"],
  "height": 900
}
```

Only `url` is required. Custom widths must be integers between 240 and 1920
(up to four); height must be 320–1440. Directions can include one or both
of `ltr` and `rtl`. A successful invocation returns a structured JSON report
with `schemaVersion`, `cases`, `summary`, and explanatory `notes`.
Each case provides its viewport, direction, status, blocked request count,
layout findings, and accessibility violations. A completed page scan can still
have an incomplete axe check; inspect the per-case `accessibilityError` and
aggregate `accessibilityIncomplete`. Capped results are made explicit through
`layoutTruncated`, `accessibilityOmitted`, `layoutFindingsTruncated` (cases) and
`accessibilityRulesOmitted` (rules). Selector lists are also bounded.

### Actual fixture report

```json
{
  "schemaVersion": 1,
  "summary": {
    "tested": 8,
    "failed": 0,
    "accessibilityIncomplete": 0,
    "layoutFindingsTruncated": 0,
    "accessibilityRulesOmitted": 0,
    "layoutFindings": 12,
    "accessibilityViolations": 8
  }
}
```

## Intended scope and limitations

Use this with your own development server and disposable test data.
Only literal HTTP(S) loopback addresses `localhost`, `127.0.0.1`, and `[::1]`
are accepted; URLs with credentials are rejected. The fresh headless browser
allows only same-origin GET/HEAD page requests and blocks redirects,
cross-origin requests, WebSockets, and mutating methods. Network-dependent
fonts, scripts, authentication, and separate-origin APIs may not render as
expected. This is intentionally a narrow UI QA workflow, not a security sandbox.

Forcing the document direction is useful for layout checks, but is not a
translation or internationalization completeness test. Element overflow and
clipping checks are heuristics and may flag intentional scrolling or
truncation. Automated accessibility results are not a full WCAG certification;
manual keyboard, assistive-technology, and visual review remain essential.

The tool does not return page text or full DOM HTML. Selectors can contain
page-specific identifiers, so review reports before sharing them. No report
files are automatically written and no logs or telemetry are sent by the tool.
The browser and local page run in your environment.

## Development and tests

```bash
npm ci
npx playwright install chromium
npm run typecheck
npm run format:check
npm test
```

Tests use disposable localhost HTML fixtures and invoke the real MCP tool over
stdio with the official SDK client. They cover bad and clean layouts, the default eight viewport/direction cases,
a missing image alternative, incomplete accessibility checks, report
truncation, and blocked cross-origin/mutating requests. CI runs explicit
TypeScript and whitespace quality gates before tests on Node 20 and 22. Set `WQM_CHROMIUM_EXECUTABLE` if you explicitly
need to use a locally installed compatible Chromium executable.

## License and credit

Original project code is MIT licensed. This project uses Playwright, axe-core,
MCP SDK, and Zod under their respective licenses; see
[THIRD_PARTY.md](THIRD_PARTY.md). Upstream projects are independent of this
repository and do not endorse it.
