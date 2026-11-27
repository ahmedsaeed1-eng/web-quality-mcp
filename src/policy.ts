/** A UI QA tool is not a general browser automation or network scanning service. */
export function localUrl(raw: string): URL {
  // Validate the written host before WHATWG URL normalization (which accepts
  // several alternate numeric host spellings). Reject control characters.
  if (/[\u0000-\u001F\u007F]/.test(raw) ||
      !/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]+)?(?:[/?#]|$)/i.test(raw)) {
    throw new Error("Only literal loopback HTTP(S) URLs are supported.");
  }
  const url = new URL(raw);
  if (!(url.protocol === "http:" || url.protocol === "https:") ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.username || url.password) {
    throw new Error("Only HTTP(S) URLs on localhost, 127.0.0.1 or [::1] without embedded credentials are supported.");
  }
  return url;
}

export function allowRequest(raw: string, method: string, origin: string): boolean {
  try {
    return ["GET", "HEAD"].includes(method) && localUrl(raw).origin === origin;
  } catch {
    return false;
  }
}
