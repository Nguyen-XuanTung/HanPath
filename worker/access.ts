interface AccessConfig {
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ALLOWED_EMAIL?: string;
}
type Identity = { ok: true; email: string; accountKey: string } | { ok: false; status: number; error: string };
interface AccessKey extends JsonWebKey { kid?: string }
const keyCache = new Map<string, { at: number; keys: AccessKey[] }>();

export function accessConfig(env: AccessConfig) {
  const host = env.CF_ACCESS_TEAM_DOMAIN?.trim().toLowerCase().replace(/^https:\/\//, "").replace(/\/$/, "");
  const aud = env.CF_ACCESS_AUD?.trim();
  if (!host || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(host) || !aud) return null;
  return { issuer: `https://${host}`, aud };
}
function bytes(s: string): Uint8Array<ArrayBuffer> {
  if (!s || !/^[A-Za-z0-9_-]+$/.test(s)) throw Error();
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), ch => ch.charCodeAt(0));
}
function decode(s: string): Record<string, unknown> {
  const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes(s)));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error();
  return value as Record<string, unknown>;
}
async function keysFor(issuer: string): Promise<AccessKey[]> {
  const cached = keyCache.get(issuer);
  if (cached && Date.now() - cached.at < 300_000) return cached.keys;
  const r = await fetch(issuer + "/cdn-cgi/access/certs", { redirect: "error" });
  if (!r.ok) throw Error();
  const json: { keys?: AccessKey[] } = await r.json();
  if (!Array.isArray(json.keys)) throw Error();
  keyCache.set(issuer, { at: Date.now(), keys: json.keys });
  return json.keys;
}
export async function verifyAccess(request: Request, env: AccessConfig): Promise<Identity> {
  const jwt = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!jwt) return { ok: false, status: 401, error: "Hãy đăng nhập qua Cloudflare Access để đồng bộ." };
  const config = accessConfig(env);
  if (!config) return { ok: false, status: 503, error: "Chưa cấu hình đủ dịch vụ xác thực. Dữ liệu vẫn lưu trên thiết bị." };
  try {
    const p = jwt.split(".");
    if (jwt.length > 16_384 || p.length !== 3 || !p[0] || !p[1] || !p[2]) throw Error();
    const h = decode(p[0]), c = decode(p[1]), now = Math.floor(Date.now() / 1000);
    if (h.alg !== "RS256" || typeof h.kid !== "string" || !h.kid || c.iss !== config.issuer ||
        !(c.aud === config.aud || (Array.isArray(c.aud) && c.aud.includes(config.aud))) ||
        typeof c.exp !== "number" || c.exp <= now ||
        (c.nbf !== undefined && (typeof c.nbf !== "number" || c.nbf > now)) ||
        typeof c.sub !== "string" || !c.sub.trim() || c.sub.length > 256 ||
        typeof c.email !== "string" || !c.email.trim() || c.email.length > 320) throw Error();
    const key = (await keysFor(config.issuer)).find(k => k.kid === h.kid && k.kty === "RSA" && (!k.use || k.use === "sig") && (!k.alg || k.alg === "RS256"));
    if (!key) throw Error();
    const pub = await crypto.subtle.importKey("jwk", key, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", pub, bytes(p[2]), new TextEncoder().encode(p[0] + "." + p[1]))) throw Error();
    const email = c.email.trim().toLowerCase(), allowed = env.ALLOWED_EMAIL?.trim().toLowerCase();
    if (allowed && email !== allowed) throw Error();
    return { ok: true, email, accountKey: config.issuer + "|" + c.sub };
  } catch {
    return { ok: false, status: 403, error: "Không xác minh được phiên đăng nhập." };
  }
}

