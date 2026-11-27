<div align="center">
  <img src="assets/logo.svg" alt="Web Quality MCP logo" width="144" height="144" />
  <h1>Web Quality MCP</h1>
  <p><strong>Responsive layouts. Accessible interfaces. Reliable releases.</strong></p>
  <p>A local UI quality gate for frontend developers and coding agents.</p>
  <p><a href="https://github.com/ahmedsaeed1-eng/web-quality-mcp/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/ahmedsaeed1-eng/web-quality-mcp/actions/workflows/ci.yml/badge.svg?branch=main&amp;event=push" alt="CI on main" /></a>
  <a href="package.json"><img src="https://img.shields.io/github/package-json/v/ahmedsaeed1-eng/web-quality-mcp?label=version&amp;color=0075ca&amp;style=flat-square" alt="Package version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/ahmedsaeed1-eng/web-quality-mcp?color=2b6f55&amp;style=flat-square" alt="Project license" /></a>
  <a href="#installation"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fahmedsaeed1-eng%2Fweb-quality-mcp%2Fmain%2Fpackage.json&amp;query=%24.engines.node&amp;label=Node.js&amp;logo=node.js&amp;logoColor=white&amp;color=43853d&amp;style=flat-square" alt="Supported Node.js versions" /></a></p>
  <p><a href="tsconfig.json"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript" /></a>
  <a href="https://modelcontextprotocol.io/"><img src="https://img.shields.io/badge/protocol-MCP-7c3aed?style=flat-square" alt="MCP" /></a>
  <a href="#what-it-checks"><img src="https://img.shields.io/badge/layout-RTL%20%7C%20LTR-0d9488?style=flat-square" alt="RTL & LTR" /></a></p>
  <p><a href="https://github.com/ahmedsaeed1-eng/web-quality-mcp/stargazers"><img src="https://img.shields.io/github/stars/ahmedsaeed1-eng/web-quality-mcp?style=flat-square&amp;color=2563eb" alt="GitHub stars" /></a>
  <a href="#development-and-tests"><img src="https://img.shields.io/badge/tested-Linux-111827?style=flat-square&amp;logo=linux&amp;logoColor=white" alt="Tested on Linux" /></a>
  <a href="#tool-reference"><img src="https://img.shields.io/badge/output-JSON-4f46e5?style=flat-square" alt="JSON output" /></a></p>
  <p><a href="#installation"><img src="https://img.shields.io/badge/QUICK_START-6d28d9?style=for-the-badge" alt="Quick start" /></a>
  <a href="#connect-to-codex"><img src="https://img.shields.io/badge/CONNECT_CODEX-2563eb?style=for-the-badge" alt="Connect Codex" /></a>
  <a href="https://github.com/ahmedsaeed1-eng/web-quality-mcp/issues"><img src="https://img.shields.io/badge/REPORT_AN_ISSUE-059669?style=for-the-badge&amp;logo=github&amp;logoColor=white" alt="Report an issue" /></a></p>
  <p><a href="#what-it-checks">Features</a> · <a href="#installation">Quick start</a> · <a href="#connect-to-codex">Codex setup</a> · <a href="#tool-reference">Tool reference</a> · <a href="#development-and-tests">Tests</a></p>
</div>

---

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
layout findings, and accessibility violations. Incomplete cases and
accessibility failures are explicitly marked. Rule and selector lists are
capped to help keep agent context manageable.

### Example report (illustrative)

```json
{
  "schemaVersion": 1,
  "summary": {
    "tested": 8,
    "failed": 0,
    "layoutFindings": 2,
    "accessibilityViolations": 1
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
npm test
```

Tests use disposable localhost HTML fixtures and invoke the real MCP tool over
stdio with the official SDK client. They cover bad and clean layouts, both
directions, multiple viewports, a missing image alternative, and blocked
cross-origin/mutating requests. Set `WQM_CHROMIUM_EXECUTABLE` if you explicitly
need to use a locally installed compatible Chromium executable.

## License and credit

Original project code is MIT licensed. This project uses Playwright, axe-core,
MCP SDK, and Zod under their respective licenses; see
[THIRD_PARTY.md](THIRD_PARTY.md). Upstream projects are independent of this
repository and do not endorse it.
