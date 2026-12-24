#!/usr/bin/env node
/**
 * Local mock of Google OAuth for browser testing.
 * Not used in production.
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_GOOGLE_PORT || 4030);
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "google-test-client-id";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "google-test-client-secret";
const DEFAULT_EMAIL = process.env.MOCK_GOOGLE_EMAIL || "gmail.browser@example.com";

const codes = new Map();
const tokens = new Map();

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (req.method === "GET" && url.pathname === "/o/oauth2/v2/auth") {
    const redirectUri = url.searchParams.get("redirect_uri") || "";
    const state = url.searchParams.get("state") || "";
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html>
<html><body style="font-family:sans-serif;padding:2rem">
  <h1>Mock Google sign-in</h1>
  <p>This page stands in for Gmail during local testing.</p>
  <form method="GET" action="/approve">
    <input type="hidden" name="redirect_uri" value="${redirectUri.replace(/"/g, "&quot;")}" />
    <input type="hidden" name="state" value="${state.replace(/"/g, "&quot;")}" />
    <label>Email <input name="email" value="${DEFAULT_EMAIL}" /></label>
    <button type="submit">Continue</button>
  </form>
</body></html>`);
    return;
  }
  if (req.method === "GET" && url.pathname === "/approve") {
    const redirectUri = url.searchParams.get("redirect_uri") || "";
    const state = url.searchParams.get("state") || "";
    const email = (url.searchParams.get("email") || DEFAULT_EMAIL).trim().toLowerCase();
    const code = `code_${Date.now()}`;
    codes.set(code, { email, redirectUri });
    const next = new URL(redirectUri);
    next.searchParams.set("code", code);
    next.searchParams.set("state", state);
    res.writeHead(302, { Location: next.toString() });
    res.end();
    return;
  }
  if (req.method === "POST" && url.pathname === "/token") {
    const body = new URLSearchParams(await readBody(req));
    const stored = codes.get(body.get("code") || "");
    if (!stored || body.get("client_id") !== CLIENT_ID || body.get("client_secret") !== CLIENT_SECRET) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "invalid_grant" }));
      return;
    }
    codes.delete(body.get("code") || "");
    const token = `token_${stored.email}`;
    tokens.set(token, stored.email);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ access_token: token, token_type: "Bearer" }));
    return;
  }
  if (req.method === "GET" && url.pathname === "/userinfo") {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    const email = tokens.get(token);
    if (!email) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "invalid_token" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ email, email_verified: true, sub: `sub-${email}` }));
    return;
  }
  res.writeHead(404).end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock Google OAuth listening on http://127.0.0.1:${PORT}`);
});
