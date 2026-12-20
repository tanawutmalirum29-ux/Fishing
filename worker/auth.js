// Google authorization code flow. Only the Worker ever sees the client secret,
// PKCE verifier, authorization code or provider access token.
const encoder = new TextEncoder();
const base64url = bytes => btoa(String.fromCharCode(...bytes))
  .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const random = length => crypto.getRandomValues(new Uint8Array(length));
const hash = async text => new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
const flowTTL = 600;
const sessionTTL = 30 * 86400;
const privateHeaders = {
  "Cache-Control":"private, no-store", "Referrer-Policy":"no-referrer", "X-Content-Type-Options":"nosniff"
};
function json(value, status = 200) {
  return Response.json(value, { status, headers:privateHeaders });
}
function redirect(location) {
  return new Response(null, { status:303, headers:{ ...privateHeaders, Location:location } });
}
function cookies(request, env, origin) {
  const secure = origin.startsWith("https:");
  const prefix = (secure ? "__Host-" : "") + "cast-";
  const options = "; Path=/; HttpOnly; SameSite=Lax" + (secure ? "; Secure" : "");
  function set(response, name, value, age) {
    response.headers.append("Set-Cookie", prefix + name + "=" + value + options + "; Max-Age=" + age);
    return response;
  }
  async function key(name) {
    const bytes = await hash(JSON.stringify(["cast-session-v1",origin,name,env.CLIENT_ID,env.CLIENT_SECRET]));
    return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"]);
  }
  return {
    clear: (response,name) => set(response,name,"",0),
    async write(response, name, data, age) {
      const iv = random(12);
      const payload = encoder.encode(JSON.stringify({ ...data, expires:Date.now() + age * 1000 }));
      const cipher = await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(name),payload);
      return set(response,name,base64url([...iv,...new Uint8Array(cipher)]),age);
    },
    async read(name) {
      const start = prefix + name + "=";
      const token = request.headers.get("Cookie")?.split(/;\s*/).find(item => item.startsWith(start))?.slice(start.length);
      if (!token || token.length > 4096) return null;
      try {
        const bytes = Uint8Array.from(atob(token.replaceAll("-","+").replaceAll("_","/")), v => v.charCodeAt(0));
        const plain = await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12)},await key(name),bytes.slice(12));
        const data = JSON.parse(new TextDecoder().decode(plain));
        return data.expires > Date.now() ? data : null;
      } catch { return null; }
    }
  };
}

export async function authRoute(request, env, google = fetch) {
  const { origin, pathname, searchParams } = new URL(request.url);
  const enabled = Boolean(env.CLIENT_ID && env.CLIENT_SECRET && env.SAVES);
  const jar = cookies(request,env,origin);
  const callback = origin + "/api/auth/callback";
  const method = request.method;
  if (method !== "GET" && request.headers.get("Origin") !== origin) return json({error:"origin"},403);
  if (pathname === "/api/auth/google" && method === "GET") {
    if (!enabled) return redirect("/?login=unavailable");
    const state = base64url(random(24)), verifier = base64url(random(32));
    const screen = searchParams.get("screen") || "";
    const back = /^(game|shop(\/(rod|lure|mod|bait|boost))?|bag|museum|storage|tournament)$/.test(screen) ? "#" + screen : "";
    const params = new URLSearchParams({
      client_id:env.CLIENT_ID, redirect_uri:callback, response_type:"code", scope:"openid email profile",
      prompt:"select_account", state, code_challenge_method:"S256", code_challenge:base64url(await hash(verifier))
    });
    return jar.write(redirect("https://accounts.google.com/o/oauth2/v2/auth?" + params),
      "flow",{state,verifier,back},flowTTL);
  }
  if (pathname === "/api/auth/callback" && method === "GET") {
    const flow = enabled && await jar.read("flow");
    const finish = (result, reason) => jar.clear(redirect("/?login=" + result +
      (reason ? "&reason=" + reason : "") + (flow?.back || "")), "flow");
    // Emit only fixed diagnostic categories, never Google response bodies,
    // authorization codes, tokens, account information, cookies or secrets.
    const fail = reason => {
      console.warn("Google OAuth failed:", reason);
      return finish("failed", reason);
    };
    if (!enabled) return fail("config");
    if (!flow) return fail("flow");
    if (flow.state !== searchParams.get("state")) return fail("state");
    if (searchParams.get("error") === "access_denied") return finish("cancelled");
    if (searchParams.has("error")) return fail("provider");
    const code = searchParams.get("code");
    if (!code) return fail("grant");
    let stage = "token";
    try {
      const token = await google("https://oauth2.googleapis.com/token",{
        method:"POST", redirect:"error", signal:AbortSignal.timeout(10000),
        headers:{ "Content-Type":"application/x-www-form-urlencoded", Accept:"application/json" },
        body:new URLSearchParams({ code, code_verifier:flow.verifier, client_id:env.CLIENT_ID,
          client_secret:env.CLIENT_SECRET, redirect_uri:callback, grant_type:"authorization_code" })
      });
      if (!token.ok) {
        const error = (await token.json().catch(() => null))?.error;
        return fail(error === "invalid_client" || error === "unauthorized_client" ? "client"
          : error === "invalid_grant" ? "grant"
          : error === "redirect_uri_mismatch" ? "redirect" : "token");
      }
      const { access_token } = await token.json();
      if (!access_token) return fail("token");
      stage = "profile";
      const info = await google("https://openidconnect.googleapis.com/v1/userinfo",{
        redirect:"error", signal:AbortSignal.timeout(10000), headers:{ Authorization:"Bearer " + access_token }
      });
      if (!info.ok) return fail("profile");
      const { sub, name, email, email_verified } = await info.json();
      if (!sub || typeof email !== "string" || email_verified !== true) return fail("identity");
      stage = "session";
      const uid = base64url(await hash("google/" + sub));
      const user = { uid, email:email.slice(0,254), username:String(name || email.split("@")[0]).slice(0,80) };
      return await jar.write(finish("ok"),"session",{user},sessionTTL);
    } catch { return fail(stage); }
  }
  if (pathname === "/api/auth/logout" && method === "POST") {
    return jar.clear(jar.clear(json({ok:true}),"session"),"flow");
  }
  const user = enabled ? (await jar.read("session"))?.user || null : null;
  if (pathname === "/api/auth/session" && method === "GET") return json({enabled,user});
  if (pathname !== "/api/auth/save" || !["GET","PUT"].includes(method)) return json({error:"route"},404);
  // An account switch in another tab invalidates even an already queued write.
  if (!user || request.headers.get("X-Cast-Account") !== user.uid) return json({error:"session"},401);
  const saves = env.SAVES.get(env.SAVES.idFromName(user.uid));
  if (method === "GET") return json(await saves.readSave());
  const length = Number(request.headers.get("Content-Length"));
  if (!length || length > 2000000 || request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
    return json({error:"body"},400);
  const {expected,data} = await request.json().catch(() => null) || {};
  if (!Number.isSafeInteger(expected) || expected < 0 || typeof data !== "string" ||
      !data.length || encoder.encode(data).length > 900000) return json({error:"save"},400);
  const result = await saves.writeSave(expected,data);
  return json(result,result.conflict ? 409 : 200);
}

// Match the browser's active identity and the signed Worker session before
// accessing a private friend list. The public invite code is never a login.
export async function friendAccount(request,env) {
  if (!env.CLIENT_ID || !env.CLIENT_SECRET || !env.SAVES) return null;
  const session = await cookies(request,env,new URL(request.url).origin).read("session");
  const uid = session?.user?.uid;
  return uid && request.headers.get("X-Cast-Account") === uid ? "account/"+uid : null;
}
