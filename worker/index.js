import { DurableObject } from "cloudflare:workers";
import { seasonId } from "../js/rank-season.js";
import { FishingBoard } from "./board.js";

const json = (data,status=200) => Response.json(data,{
  status, headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}
});
export class FishingRanks extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.board = new FishingBoard(ctx.storage.sql);
  }
  submit(action,guest,body) {
    return this.ctx.storage.transactionSync(() => this.board.submit(action,guest,body,Date.now()));
  }
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/gift") {
      if (request.method !== "GET") return json({error:"method"},405);
      // A dashboard switch controls availability. Never expose Worker bindings.
      const enabled = env.THE_ADMIN === true || env.THE_ADMIN === "true";
      return json(enabled ? {available:true,season:seasonId(Date.now())} : {available:false});
    }
    if (!url.pathname.startsWith("/api/rank/")) return env.ASSETS.fetch(request);
    const action = url.pathname.slice("/api/rank/".length);
    if (!["board","cast","land"].includes(action)) return json({error:"route"},404);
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
    const ranks = env.RANKS.get(env.RANKS.idFromName("cast-club"));
    const result = await ranks.submit(action,guest,body);
    return json(result,result.error ? (result.error === "busy" ? 429 : 409) : 200);
  }
};
