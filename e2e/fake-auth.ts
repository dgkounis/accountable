/**
 * A stand-in for Supabase Auth, for the end-to-end tests, ui-check and `npm run dev:offline`
 * (decision 16). It answers only the requests the app makes: password sign-in, token refresh,
 * sign-out, the signed-in user and the public signing keys. Anything else is a 404.
 *
 *     node e2e/fake-auth.ts --port 8101
 *
 * It makes a new ES256 key each time it starts and knows one test user (TEST_USER in env.ts).
 * Node runs this file directly, so it uses only node: modules, ./env.ts and erasable syntax.
 */
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { parseArgs } from "node:util";
import { TEST_USER } from "./env.ts";

const TOKEN_SECONDS = 3600;
const KEY_ID = `stand-in-${randomBytes(4).toString("hex")}`;

const { values } = parseArgs({ options: { port: { type: "string", default: "8101" } } });
const port = Number(values.port);
const issuer = `http://127.0.0.1:${port}/auth/v1`;

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const publicJwk = { ...publicKey.export({ format: "jwk" }), kid: KEY_ID, alg: "ES256", use: "sig" };

/** Refresh tokens handed out and not yet used or signed out. */
const refreshTokens = new Set<string>();

function base64url(data: string | Buffer): string {
  return Buffer.from(data).toString("base64url");
}

function accessToken(now: number): string {
  const header = { alg: "ES256", typ: "JWT", kid: KEY_ID };
  const claims = {
    sub: TEST_USER.id,
    aud: "authenticated",
    iss: issuer,
    iat: now,
    exp: now + TOKEN_SECONDS,
    role: "authenticated",
    email: TEST_USER.email,
    user_metadata: { display_name: TEST_USER.name },
    app_metadata: { provider: "email" },
  };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signature = sign("sha256", Buffer.from(unsigned), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });
  return `${unsigned}.${base64url(signature)}`;
}

const user = {
  id: TEST_USER.id,
  aud: "authenticated",
  role: "authenticated",
  email: TEST_USER.email,
  user_metadata: { display_name: TEST_USER.name },
  app_metadata: { provider: "email", providers: ["email"] },
  created_at: "2026-01-01T00:00:00Z",
};

function session() {
  const now = Math.floor(Date.now() / 1000);
  const refreshToken = randomBytes(16).toString("hex");
  refreshTokens.add(refreshToken);
  return {
    access_token: accessToken(now),
    token_type: "bearer",
    expires_in: TOKEN_SECONDS,
    expires_at: now + TOKEN_SECONDS,
    refresh_token: refreshToken,
    user,
  };
}

function reply(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, body === undefined ? {} : { "Content-Type": "application/json" });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

function invalidCredentials(res: ServerResponse) {
  reply(res, 400, {
    code: 400,
    error_code: "invalid_credentials",
    msg: "Invalid login credentials",
  });
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let text = "";
  for await (const chunk of req) text += chunk;
  try {
    return JSON.parse(text || "{}");
  } catch {
    return {};
  }
}

async function token(req: IncomingMessage, res: ServerResponse, grantType: string | null) {
  const body = await readJson(req);
  if (grantType === "password") {
    const known = body.email === TEST_USER.email && body.password === TEST_USER.password;
    return known ? reply(res, 200, session()) : invalidCredentials(res);
  }
  if (grantType === "refresh_token" && refreshTokens.delete(String(body.refresh_token))) {
    return reply(res, 200, session());
  }
  return reply(res, 400, {
    code: 400,
    error_code: "refresh_token_not_found",
    msg: "Invalid Refresh Token",
  });
}

function allowBrowser(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    req.headers["access-control-request-headers"] ?? "*",
  );
  res.setHeader("Access-Control-Expose-Headers", "X-Supabase-Api-Version");
  res.setHeader("X-Supabase-Api-Version", "2024-01-01");
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  allowBrowser(req, res);
  const url = new URL(req.url ?? "/", issuer);
  const route = `${req.method} ${url.pathname}`;
  if (req.method === "OPTIONS") return reply(res, 204);
  if (route === "POST /auth/v1/token") return token(req, res, url.searchParams.get("grant_type"));
  if (route === "POST /auth/v1/logout") {
    refreshTokens.clear();
    return reply(res, 204);
  }
  if (route === "GET /auth/v1/user") return reply(res, 200, user);
  if (route === "GET /auth/v1/.well-known/jwks.json") return reply(res, 200, { keys: [publicJwk] });
  return reply(res, 404, {
    code: 404,
    msg: `The stand-in for Supabase Auth doesn't answer ${route}`,
  });
}

createServer((req, res) => {
  handle(req, res).catch(() => reply(res, 500, { code: 500, msg: "Stand-in error" }));
}).listen(port, "127.0.0.1", () => {
  console.log(`Stand-in for Supabase Auth on http://127.0.0.1:${port} (${TEST_USER.email})`);
});
