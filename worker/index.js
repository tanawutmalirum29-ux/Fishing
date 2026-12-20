import { Live } from "./live.js";
import { DurableObject } from "cloudflare:workers";
import { seasonId } from "../js/rank-season.js";
import { FishingBoard } from "./board.js";
import { authRoute, friendAccount } from "./auth.js";

// Each Google subject has its own SQLite-backed object, independent of ranked play.
export class FishingSaves extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS saves (id INTEGER PRIMARY KEY, revision INTEGER, data TEXT)");
  }
  readSave() {
    return this.sql.exec("SELECT revision, data FROM saves WHERE id=1").toArray()[0] || null;
  }
  writeSave(expected,data) {
    // Synchronous Durable Object methods run without interleaved requests.
    const save = this.readSave();
    if (save?.data === data) return { revision:save.revision };
    if ((save?.revision || 0) !== expected) return { conflict:true, save };
    this.sql.exec("INSERT OR REPLACE INTO saves (id, revision, data) VALUES (1,?,?)",expected+1,data);
    return { revision:expected+1 };
  }
}

const json = (data,status=200) => Response.json(data,{
  status, headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}
});
export class FishingRanks extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.board = new FishingBoard(ctx.storage.sql);
    this.live = new Live(ctx,this.board.rooms);
  }
  fetch(request) { return this.live.upgrade(request); }
  webSocketMessage(ws,message) { this.live.message(ws,message); }
  webSocketClose(ws) {
    const peer = ws.deserializeAttachment();
    if (peer?.id) this.live.broadcast(peer.code);
  }
  webSocketError(ws) {
    ws.close(1011,"connection");
    this.webSocketClose(ws);
  }
  submit(action,guest,body) {
    const result = this.ctx.storage.transactionSync(() => this.board.submit(action,guest,body,Date.now()));
    if (result.credit?.room) this.live.broadcast(result.credit.room);
    return result;
  }
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/auth/")) return authRoute(request,env);
    if (url.pathname === "/api/gift") {
      if (request.method !== "GET") return json({error:"method"},405);
      // A dashboard switch controls availability. Never expose Worker bindings.
      const enabled = env.THE_ADMIN === true || env.THE_ADMIN === "true";
      return json(enabled ? {available:true,season:seasonId(Date.now())} : {available:false});
    }
    if (!url.pathname.startsWith("/api/rank/")) return env.ASSETS.fetch(request);
    const action = url.pathname.slice("/api/rank/".length);
    if (action === "live") {
      if (request.method !== "GET" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
        return json({error:"upgrade"},426);
      if (request.headers.get("Origin") !== url.origin) return json({error:"origin"},403);
      return env.RANKS.get(env.RANKS.idFromName("cast-club")).fetch(request);
    }
    if (!["board","cast","land","friends","room"].includes(action)) return json({error:"route"},404);
    if (request.method !== "POST") return json({error:"method"},405);
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return json({error:"origin"},403);
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
      return json({error:"type"},415);
    const length = Number(request.headers.get("Content-Length"));
    if (!length || length > 49152) return json({error:"size"},413);
    const body = await request.json().catch(() => null);
    if (typeof body?.key !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.key))
      return json({error:"guest"},400);
    // The guest secret stays on the device. Store only its hash, and
    // project public player fields explicitly when returning the board.
    const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body.key));
    const guest = Array.from(new Uint8Array(hash),b => b.toString(16).padStart(2,"0")).join("");
    delete body.key;
    // Only the Worker may supply a verified device/account association.
    delete body.scoreOwner;
    let owner = guest;
    if (action === "friends" && request.headers.has("X-Cast-Account")) {
      owner = await friendAccount(request,env);
      if (!owner) return json({error:"session"},401);
      body.scoreOwner = guest;
    }
    const ranks = env.RANKS.get(env.RANKS.idFromName("cast-club"));
    const result = await ranks.submit(action,owner,body);
    return json(result,result.error ? (result.error === "busy" ? 429 : 409) : 200);
  }
};
