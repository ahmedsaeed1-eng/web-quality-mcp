import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const listen = server => new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => resolve(server.address().port));
});
const close = server => new Promise(resolve => server.close(resolve));
const fixture = css => `<!doctype html><html lang="en"><head><title>QA fixture</title>
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body><main><h1>Responsive fixture</h1><div id="wide">A wide card</div>
<p id="clipped">This intentionally long single-line text is clipped.</p>
<img src="/example.svg"><button>OK</button></main></body></html>`;

test("MCP stdio audit detects responsive and accessibility defects and blocks wrong-origin requests", {timeout: 120000}, async () => {
  let secondaryRequests = 0;
  let mutating = 0;
  const secondary = createServer((_req, res) => {secondaryRequests++; res.end("forbidden");});
  const other = await listen(secondary);
  const app = createServer((req, res) => {
    if (req.method !== "GET") {mutating++; res.end(); return;}
    if (req.url === "/example.svg") {res.setHeader("Content-Type","image/svg+xml"); res.end('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');return;}
    if (req.url === "/redirect") {res.writeHead(302, {Location: `http://127.0.0.1:${other}/`});res.end();return;}
    res.setHeader("Content-Type","text/html; charset=utf-8");
    if (req.url === "/many") {
      res.end('<!doctype html><html lang="en"><head><title>Many cards</title><style>p{width:900px}</style></head><body><main><h1>Many cards</h1>'+Array.from({length:50},(_,i)=>'<p>Card '+i+'</p>').join('')+'</main></body></html>');
      return;
    }
    if (req.url === "/csp") {
      res.setHeader("Content-Security-Policy","script-src 'none'");
      res.end('<!doctype html><html lang="en"><head><title>Script policy</title></head><body><main><h1>Policy page</h1></main></body></html>');
      return;
    }
    if (req.url === "/visibility") {
      res.end('<!doctype html><html lang="en"><head><title>Visibility</title></head><body><main><h1>Visibility</h1><div style="visibility:hidden"><p id="still-hidden" style="width:650px">Hidden</p><p id="visible-again" style="width:650px;visibility:visible">Visible</p></div></main></body></html>');
      return;
    }
    if (req.url === "/clean") {res.end('<!doctype html><html lang="en"><head><title>Clean</title></head><body><main><h1>Clean page</h1><p>Responsive content.</p></main></body></html>');return;}
    res.end(fixture("#wide{width:600px}#clipped{width:80px;overflow:hidden;white-space:nowrap}") +
      `<script>fetch("http://127.0.0.1:${other}/").catch(()=>{});fetch("/form",{method:"POST"}).catch(()=>{});</script>`);
  });
  const port = await listen(app);
  const client = new Client({name: "web-quality-mcp-test", version: "1.0.0"});
  try {
    await client.connect(new StdioClientTransport({command: process.execPath, args: ["dist/server.js"], env: {...process.env}, stderr: "inherit"}));
    const {tools} = await client.listTools();
    assert.deepEqual(tools.map(tool => tool.name), ["audit_local_ui"]);
    const result = await client.callTool({name: "audit_local_ui", arguments: {
      url: `http://127.0.0.1:${port}/`, widths: [360, 768], directions: ["ltr","rtl"], height: 700
    }});
    assert.equal(result.isError, undefined, JSON.stringify(result));
    const report = result.structuredContent;
    assert.equal(report.cases.length, 4);
    assert.equal(report.summary.accessibilityIncomplete,0);
    assert.equal(report.summary.layoutFindingsTruncated,0);
    assert.equal(report.summary.accessibilityRulesOmitted,0);
    assert.deepEqual(report.cases.map(item=>[item.width,item.direction]), [[360,"ltr"],[360,"rtl"],[768,"ltr"],[768,"rtl"]]);
    for (const item of report.cases) {
      assert.equal(item.completed, true, JSON.stringify(item));
      assert.equal(item.accessibilityError, undefined, JSON.stringify(item));
      assert(item.layout.some(f=>f.kind==="text-clipping" && f.selector==="#clipped"), JSON.stringify(item));
      assert(item.accessibility.some(f=>f.rule==="image-alt"), JSON.stringify(item));
      assert(item.blockedRequests>=2, JSON.stringify(item));
    }
    assert(report.cases.filter(item=>item.width===360).every(item=>item.layout.some(f=>f.kind==="viewport-overflow")));
    assert(report.cases.filter(item=>item.width===768).every(item=>!item.layout.some(f=>f.kind==="viewport-overflow")));
    assert.equal(secondaryRequests,0);
    assert.equal(mutating,0);
    const clean = await client.callTool({name: "audit_local_ui", arguments:{url:`http://127.0.0.1:${port}/clean`}});
    assert.equal(clean.structuredContent.cases.length,8);
    assert.deepEqual([...new Set(clean.structuredContent.cases.map(c=>c.width))],[360,768,1024,1440]);
    assert(clean.structuredContent.cases.every(c=>c.completed));
    assert.equal(clean.structuredContent.summary.layoutFindings,0);
    assert.equal(clean.structuredContent.summary.accessibilityViolations,0);
    const visibility = await client.callTool({name:"audit_local_ui",arguments:{url:`http://127.0.0.1:${port}/visibility`,widths:[360],directions:["ltr"]}});
    const selectors = visibility.structuredContent.cases[0].layout.map(finding => finding.selector);
    assert(selectors.includes("#visible-again"));
    assert(!selectors.includes("#still-hidden"));
    const many = await client.callTool({name:"audit_local_ui",arguments:{url:`http://127.0.0.1:${port}/many`,widths:[360],directions:["ltr"]}});
    assert.equal(many.structuredContent.cases[0].layout.length,40);
    assert.equal(many.structuredContent.cases[0].layoutTruncated,true);
    assert.equal(many.structuredContent.summary.layoutFindingsTruncated,1);
    const csp = await client.callTool({name:"audit_local_ui",arguments:{url:`http://127.0.0.1:${port}/csp`,widths:[360],directions:["ltr"]}});
    assert.equal(csp.structuredContent.cases[0].completed,true);
    assert(csp.structuredContent.cases[0].accessibilityError);
    assert.equal(csp.structuredContent.summary.accessibilityIncomplete,1);
    const redirect = await client.callTool({name:"audit_local_ui",arguments:{url:`http://127.0.0.1:${port}/redirect`,widths:[360],directions:["ltr"]}});
    assert.equal(redirect.structuredContent.cases[0].completed,false);
    assert.equal(redirect.structuredContent.summary.accessibilityIncomplete,1);
    assert.equal(secondaryRequests,0);
    const denied = await client.callTool({name:"audit_local_ui",arguments:{url:"https://example.com",widths:[360],directions:["ltr"]}});
    assert.equal(denied.isError,true);
  } finally {
    await client.close();
    await close(app);
    await close(secondary);
  }
});
