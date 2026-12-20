// All users, provider responses and credentials are synthetic. Never call Google in CI.
import assert from "node:assert/strict";
import { authRoute, friendAccount } from "../worker/auth.js";

const origin = "https://cast.example";
const records = new Map();
const env = {
  CLIENT_ID:"test-client", CLIENT_SECRET:"test-server-secret",
  SAVES:{
    idFromName: key => key,
    get: key => ({
      readSave: () => records.get(key) || null,
      writeSave(expected,data) {
        const save = records.get(key) || null;
        if ((save?.revision || 0) !== expected) return {conflict:true,save};
        records.set(key,{revision:expected+1,data});
        return {revision:expected+1};
      }
    })
  }
};
const request = (path, options = {}, provider) =>
  authRoute(new Request(origin + "/api/auth/" + path,options),env,provider);
const session = cookie => request("session",{headers:{cookie}}).then(r=>r.json());
const cookieOf = (response,name) => response.headers.getSetCookie()
  .find(c=>c.startsWith("__Host-cast-" + name + "="))?.split(";")[0];

const start = await request("google?screen=shop%2Flure");
assert.equal(start.status,303);
const cookie = cookieOf(start,"flow");
assert.ok(cookie);
const destination = new URL(start.headers.get("location"));
assert.equal(destination.origin,"https://accounts.google.com");
assert.ok(!destination.href.includes(env.CLIENT_SECRET));
const params = destination.searchParams;
assert.equal(params.get("client_id"),env.CLIENT_ID);
assert.equal(params.get("redirect_uri"),origin + "/api/auth/callback");
assert.equal(params.get("code_challenge_method"),"S256");
const state = params.get("state");
assert.ok(state.length >= 32);
const badState = await request("callback?code=test&state=wrong",{headers:{cookie}});
assert.equal(badState.headers.get("location"),"/?login=failed&reason=state#shop/lure");
assert.equal(cookieOf(badState,"session"),undefined);
const missingFlow = await request("callback?code=test&state=" + state);
assert.equal(missingFlow.headers.get("location"),"/?login=failed&reason=flow");
assert.equal(cookieOf(missingFlow,"session"),undefined);

const rejectCallback = async (provider, reason) => {
  const response = await request("callback?state=" + state + "&code=test",{headers:{cookie}},provider);
  assert.equal(response.headers.get("location"),"/?login=failed&reason=" + reason + "#shop/lure");
  assert.equal(cookieOf(response,"session"),undefined);
  assert.equal(response.headers.get("Cache-Control"),"private, no-store");
};
for (const [error,reason] of [["invalid_client","client"],["invalid_grant","grant"],
  ["redirect_uri_mismatch","redirect"],["unexpected","token"]]) {
  await rejectCallback(async () => Response.json({error,error_description:"private provider detail"},{status:400}),reason);
}
await rejectCallback(async () => { throw new Error("private network detail"); },"token");
await rejectCallback(async url => url.includes("/token")
  ? Response.json({access_token:"local-test-token"})
  : new Response(null,{status:503}),"profile");
const cancelled = await request("callback?state=" + state + "&error=access_denied",{headers:{cookie}});
assert.equal(cancelled.headers.get("location"),"/?login=cancelled#shop/lure");

async function fakeLogin(sub, verified = true) {
  const callback = await request("callback?state=" + state + "&code=demo-code",{headers:{cookie}},async (url, options) => {
    if (url === "https://oauth2.googleapis.com/token") {
      assert.equal(options.headers["Content-Type"], "application/x-www-form-urlencoded");
      assert.equal(options.body.get("client_secret"), env.CLIENT_SECRET);
      assert.equal(options.body.get("redirect_uri"),params.get("redirect_uri"));
      assert.equal(options.body.get("code"),"demo-code");
      const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(options.body.get("code_verifier")));
      assert.equal(Buffer.from(hash).toString("base64url"),params.get("code_challenge"));
      return Response.json({access_token:"local-test-token"});
    }
    assert.equal(url,"https://openidconnect.googleapis.com/v1/userinfo");
    assert.equal(options.headers.Authorization,"Bearer local-test-token");
    return Response.json({sub,name:"ชาวเล",email:"player@example.test",email_verified:verified});
  });
  if (!verified) {
    assert.equal(callback.headers.get("location"),"/?login=failed&reason=identity#shop/lure");
    return assert.equal(cookieOf(callback,"session"),undefined);
  }
  assert.equal(callback.headers.get("location"),"/?login=ok#shop/lure");
  const header = callback.headers.getSetCookie().find(c => c.startsWith("__Host-cast-session="));
  for (const flag of ["HttpOnly","Secure","SameSite=Lax","Path=/"]) assert.ok(header.includes(flag));
  for (const hidden of [env.CLIENT_SECRET,"local-test-token","player@example.test"]) assert.ok(!header.includes(hidden));
  const id = cookieOf(callback,"session");
  const result = await session(id);
  assert.equal(result.user.username,"ชาวเล");
  assert.ok(!JSON.stringify(result).includes(env.CLIENT_SECRET));
  return {cookie:id, "X-Cast-Account":result.user.uid};
}

await fakeLogin("bad", false);
const alice = await fakeLogin("first"), bob = await fakeLogin("second");
assert.equal((await session(alice.cookie + "X")).user,null);
assert.notEqual(alice["X-Cast-Account"],bob["X-Cast-Account"]);
const read = headers => request("save",{headers});
const write = (headers,expected,site=origin) => {
  const body = JSON.stringify({expected,data:JSON.stringify({progress:{money:100}})});
  return request("save",{method:"PUT",headers:{...headers,Origin:site,
    "Content-Type":"application/json","Content-Length":String(Buffer.byteLength(body))},body});
};
assert.equal((await read({})).status,401);
assert.equal((await write(alice,0,"https://other.example")).status,403);
assert.equal((await write(alice,0)).status,200);
assert.equal((await write(alice,0)).status,409);
assert.equal((await (await read(alice)).json()).revision,1);
assert.equal(await (await read(bob)).json(),null);
assert.equal((await write({...alice,cookie:bob.cookie},1)).status,401);
const logout = await request("logout",{method:"POST",headers:{...alice,Origin:origin}});
assert.equal(cookieOf(logout,"session"),"__Host-cast-session=");
console.log("PASS Google redirect, PKCE, cancellation, verified identity, session and cloud ownership");
const account = headers=>friendAccount(new Request(origin+"/api/rank/friends",{headers}),env);
assert.equal(await account(alice),"account/"+alice["X-Cast-Account"]);
assert.equal(await account({...alice,cookie:bob.cookie}),null);
assert.equal(await account({cookie:alice.cookie}),null);
console.log("PASS friend identity requires the matching Worker session and selected account");
