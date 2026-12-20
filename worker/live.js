// Hibernatable WebSockets. Only the round code is a tag, only display
// state is broadcast. Scores are exclusively updated via FishingBoard.
import { emotes } from "../js/crew.js";
const phases = ["ready","casting","waiting","reeling","caught","escaped"];
function send(ws,data) {
  try { ws.send(JSON.stringify(data)); } catch { /* already offline */ }
}
export class Live {
  constructor(ctx,rooms) {
    this.ctx=ctx;
    this.rooms=rooms;
  }
  upgrade(request) {
    const code = new URL(request.url).searchParams.get("code");
    if (!this.rooms.read(code,Date.now())) return new Response("Missing room",{status:404});
    if (this.ctx.getWebSockets(code).length >= 16) return new Response("Busy",{status:429});
    const [client,server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server,[code]);
    server.serializeAttachment({code,since:Date.now()});
    return new Response(null,{status:101,webSocket:client});
  }
  peers(code) {
    return this.ctx.getWebSockets(code).filter(ws=>ws.readyState===1)
      .map(ws=>[ws,ws.deserializeAttachment()]).filter(([,a])=>a?.id);
  }
  broadcast(code,emoji) {
    const now=Date.now();
    const room=this.rooms.read(code,now);
    const peers=this.peers(code);
    if (!room) {
      for (const [ws] of peers) ws.close(4001,"expired");
      return;
    }
    const view=this.rooms.view(room,now);
    for (const p of view.players) {
      const peer=peers.find(([,a])=>a.id===p.id);
      p.phase=peer ? peer[1].phase : "offline";
    }
    for (const [ws,a] of peers) send(ws,{...view,self:a.id,emoji});
  }
  message(ws,message) {
    const a=ws.deserializeAttachment();
    const now=Date.now();
    if (typeof message!=="string" || message.length>300) return ws.close(1008,"invalid");
    let data;
    try { data=JSON.parse(message); } catch { return ws.close(1008,"invalid"); }
    if (!a.id) {
      const auth=now-a.since<=30000 && this.rooms.connect(a.code,data?.token,now);
      if (!auth) return ws.close(4001,"invalid");
      for (const [other,prior] of this.peers(a.code)) {
        if (prior.id===auth.id) other.close(4002,"reconnected");
      }
      ws.serializeAttachment({...auth,phase:"ready"});
      return this.broadcast(a.code);
    }
    const room=this.rooms.read(a.code,now);
    if (!room || !room.members.some(p=>p.id===a.id)) return ws.close(4001,"expired");
    const op=data?.op;
    let emoji;
    if (op==="phase" && phases.includes(data.phase)) {
      if (now-a.lastPhase<90 || a.phase===data.phase) return;
      a.phase=data.phase;
      a.lastPhase=now;
    } else if (op==="emoji" && emotes.includes(data.emoji)) {
      if (now-a.lastEmoji<1200) return;
      a.lastEmoji=now;
      emoji={id:a.id,value:data.emoji};
    } else if (op==="tug") {
      if (!this.rooms.tug(room,a.id,now)) return;
    } else if (op==="start" || op==="leave") {
      const online=new Set(this.peers(a.code).map(([,peer])=>peer.id));
      if (!this.rooms.action(room,a.id,op,online,now) && op==="start") return send(ws,{error:"start"});
      if (op==="leave") ws.close(1000,"left");
    } else if (op==="sync" && !(now-a.lastSync<1000)) a.lastSync=now;
    else return;
    ws.serializeAttachment(a);
    this.broadcast(a.code,emoji);
  }
}
