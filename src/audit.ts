import { chromium, type Browser } from "playwright";
import { createRequire } from "node:module";
import { localUrl, allowRequest } from "./policy.js";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
export const DEFAULT_WIDTHS = [360, 768, 1024, 1440] as const;
export const DEFAULT_DIRECTIONS = ["ltr", "rtl"] as const;
export type Direction = typeof DEFAULT_DIRECTIONS[number];

export interface AuditOptions {
  url: string;
  widths: number[];
  directions: Direction[];
  height: number;
}

export interface LayoutFinding {
  kind: "viewport-overflow" | "text-clipping";
  selector: string;
  detail: string;
}

export async function audit(options: AuditOptions) {
  const target = localUrl(options.url);
  if (!options.widths.length || options.widths.length > 4 ||
      options.widths.some(width => !Number.isInteger(width) || width < 240 || width > 1920) ||
      !options.directions.length || options.directions.length > 2 ||
      options.directions.some(direction => direction !== "ltr" && direction !== "rtl") ||
      !Number.isInteger(options.height) || options.height < 320 || options.height > 1440) {
    throw new Error("Unsupported audit dimensions.");
  }
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.WQM_CHROMIUM_EXECUTABLE || undefined
  });
  try {
    const cases = [];
    for (const width of new Set(options.widths)) {
      for (const direction of new Set(options.directions)) {
        cases.push(await auditCase(browser, target, width, options.height, direction));
      }
    }
    return {
      schemaVersion: 1,
      url: target.origin + target.pathname,
      cases,
      summary: {
        tested: cases.length,
        failed: cases.filter(item => !item.completed).length,
        accessibilityIncomplete: cases.filter(item => !item.completed || item.accessibilityError !== undefined).length,
        layoutFindingsTruncated: cases.filter(item => item.layoutTruncated).length,
        accessibilityRulesOmitted: cases.reduce((total, item) => total + item.accessibilityOmitted, 0),
        layoutFindings: cases.reduce((total, item) => total + item.layout.length, 0),
        accessibilityViolations: cases.reduce((total, item) => total + item.accessibility.length, 0)
      },
      notes: [
        "Only the selected local origin is loaded; cross-origin, mutating, and redirect requests are blocked.",
        "LTR/RTL are forced on the document root: this tests layout direction, not translations.",
        "Layout findings are heuristics and may include intentional scrolling or truncation.",
        "Automated accessibility checks cannot establish full WCAG compliance."
      ]
    };
  } finally {
    await browser.close();
  }
}

async function auditCase(browser: Browser, target: URL, width: number, height: number, direction: Direction) {
  const context = await browser.newContext({
    viewport: { width, height }, serviceWorkers: "block", acceptDownloads: false
  });
  let blocked = 0;
  try {
    await context.route("**/*", async route => {
      const request = route.request();
      if (!allowRequest(request.url(), request.method(), target.origin)) {
        blocked++; await route.abort(); return;
      }
      // Playwright's route callback may not run for a subsequent redirect. Inspect
      // the first response without following any redirect and fail closed.
      try {
        const response = await route.fetch({maxRedirects: 0, maxRetries: 0, timeout: 8000});
        try {
          if ([301, 302, 303, 307, 308].includes(response.status())) {
            blocked++; await route.abort();
          } else {
            await route.fulfill({response});
          }
        } finally {
          // Avoid retaining each fetched body for the life of the context.
          await response.dispose().catch(() => {});
        }
      } catch {
        await route.abort();
      }
    });
    await context.routeWebSocket("**/*", ws => { blocked++; ws.close(); });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const response = await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 10000 });
    if (!response || !response.ok() || localUrl(page.url()).origin !== target.origin)
      throw new Error("Local page did not return a successful HTTP response.");
    await page.evaluate(async forced => {
      document.documentElement.dir = forced;
      await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 500))]);
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }, direction);
    const layoutReport = await page.evaluate(() => {
      const findings: LayoutFinding[] = [];
      const limit = 40;
      let truncated = false;
      const root = document.documentElement;
      const visibleWidth = root.clientWidth;
      const elementLabel = (el: Element) => {
        const parts: string[] = [];
        for (let cursor: Element | null = el; cursor && parts.length < 12; cursor = cursor.parentElement) {
          if (cursor.id) {
            const selector = "#" + CSS.escape(cursor.id);
            // Avoid returning a misleading partial escaped identifier.
            if (selector.length <= 150 && document.querySelectorAll(selector).length === 1) {
              parts.unshift(selector);
              break;
            }
          }
          let index = 1;
          for (let sibling = cursor.previousElementSibling; sibling; sibling = sibling.previousElementSibling)
            if (sibling.localName === cursor.localName) index++;
          parts.unshift(CSS.escape(cursor.localName) + ":nth-of-type(" + index + ")");
        }
        return parts.join(" > ");
      };
      const add = (kind: LayoutFinding["kind"], selector: string, detail: string) => {
        if (findings.length < limit) findings.push({kind, selector, detail});
        else truncated = true;
      };
      if (root.scrollWidth > visibleWidth + 2)
        add("viewport-overflow", "html", "Document exceeds viewport by " + (root.scrollWidth - visibleWidth) + " CSS px.");
      const excluded = new Set(["script", "style", "template", "noscript"]);
      for (const el of document.querySelectorAll("body *")) {
        if (truncated) break;
        if (!(el instanceof HTMLElement) || excluded.has(el.localName)) continue;
        const style = getComputedStyle(el);
        // A child can explicitly override inherited visibility.
        if (style.visibility === "hidden" || style.visibility === "collapse") continue;
        let ancestor: HTMLElement | null = el;
        let visible = true;
        while (ancestor) {
          const ancestorStyle = getComputedStyle(ancestor);
          if (ancestorStyle.display === "none" || Number(ancestorStyle.opacity) === 0) {
            visible = false; break;
          }
          ancestor = ancestor.parentElement;
        }
        if (!visible) continue;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        if (rect.left < -2 || rect.right > visibleWidth + 2) {
          const overflow = Math.ceil(Math.max(-rect.left, rect.right - visibleWidth));
          add("viewport-overflow", elementLabel(el), "Element extends " + overflow + " CSS px outside the viewport.");
        }
        // Restrict clipping checks to elements with direct non-whitespace text.
        const hasText = [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
        if (hasText && el.clientWidth > 0 && el.clientHeight > 0) {
          const clipping = (style.overflowX === "hidden" || style.overflowX === "clip") && el.scrollWidth > el.clientWidth + 2;
          const verticalClipping = (style.overflowY === "hidden" || style.overflowY === "clip") && el.scrollHeight > el.clientHeight + 2;
          if (clipping || verticalClipping)
            add("text-clipping", elementLabel(el), (clipping ? "Horizontal" : "") + (clipping && verticalClipping ? " and " : "") + (verticalClipping ? "vertical" : "") + " clipped text/content; verify intentional truncation.");
        }
      }
      return {findings, truncated};
    });
    let accessibility: {rule: string; impact: string | null; description: string; helpUrl: string; affectedNodes: number; selectors: string[]}[] = [];
    let accessibilityError: string | undefined;
    let accessibilityOmitted = 0;
    try {
      await page.addScriptTag({path: axePath});
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as {axe: typeof import("axe-core")}).axe;
        if (!axe) throw new Error("axe-core unavailable.");
        const results = await axe.run();
        return results.violations.map(v => ({
          rule: v.id,
          impact: v.impact ?? null,
          description: v.help,
          helpUrl: v.helpUrl,
          affectedNodes: v.nodes.length,
          selectors: v.nodes.slice(0, 12).map(node => node.target.map(part => typeof part === "string" ? part : JSON.stringify(part)).join(" > ").slice(0, 300))
        }));
      });
      accessibility = violations.slice(0, 40);
      accessibilityOmitted = Math.max(0, violations.length - accessibility.length);
    } catch {
      accessibilityError = "Accessibility checks could not complete; inspect local page behavior and content policy.";
    }
    return {
      width, height, direction, completed: true, blockedRequests: blocked,
      layout: layoutReport.findings, layoutTruncated: layoutReport.truncated,
      accessibility, accessibilityError, accessibilityOmitted
    };
  } catch {
    return {
      width, height, direction, completed: false, blockedRequests: blocked,
      layout: [] as LayoutFinding[], layoutTruncated: false, accessibility: [],
      accessibilityOmitted: 0, accessibilityError: undefined,
      error: "The local page could not be audited. Verify the development server, origin, and page response."
    };
  } finally {
    await context.close();
  }
}
