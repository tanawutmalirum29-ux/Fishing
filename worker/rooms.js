import { tugWindow } from "../js/crew.js";
import { rarityKeys } from "../js/locations.js";
import { cleanPlayerName } from "../js/profiles.js";

const duration = 300000;
const lifetime = 3600000;
const maxPlayers = 8;
const points = [10,15,20,25,30,35,40];
const validCode = code => typeof code === "string" && /^[A-F0-9]{8}$/.test(code);
const option = (v,max) => Number.isInteger(v) && v>=0 && v<=max ? v : 0;

// One small record per private round. A roster is frozen at kickoff so a
// disconnect or a late join cannot change HP, standings or reward rules.
export class Rooms {
  constructor(sql) {
    this.sql = sql;
    sql.exec("CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, expires INTEGER, data TEXT)");
    sql.exec("CREATE INDEX IF NOT EXISTS room_expiry ON rooms(expires)");
  }
  read(code,now) {
    if (!validCode(code)) return null;
    const row = this.sql.exec("SELECT data FROM rooms WHERE code=? AND expires>?",code,now).toArray()[0];
    return row ? JSON.parse(row.data) : null;
  }
  save(room) {
    this.sql.exec("INSERT OR REPLACE INTO rooms VALUES(?,?,?)",room.code,room.expires,JSON.stringify(room));
  }
  join(guest,data,now) {
    let room;
    if (data.op === "create") {
      this.sql.exec("DELETE FROM rooms WHERE expires<=?",now);
      const code = crypto.randomUUID().slice(0,8).toUpperCase();
      if (this.read(code,now)) return {error:"busy"};
      room = {code,created:now,expires:now+lifetime,end:0,hp:0,max:0,members:[]};
    } else if (data.op === "join") room = this.read(data.code,now);
    if (!room) return {error:"missing"};
    let player = room.members.find(p=>p.guest===guest);
    if (!player) {
      if (room.end) return {error:"started"};
      if (room.members.length>=maxPlayers) return {error:"full"};
      player = {guest,id:crypto.randomUUID(),score:0,caught:0};
      room.members.push(player);
    }
    player.name = cleanPlayerName(data.name) || "นักตกปลา "+(room.members.indexOf(player)+1);
    player.hair = option(data.hair,2);
    player.outfit = option(data.outfit,3);
    // A one-use, short-lived credential in the opening frame. No guest
    // secret or private session identifier appears in the WebSocket URL.
    player.token = crypto.randomUUID();
    player.until = now+30000;
    this.save(room);
    return {code:room.code,token:player.token};
  }
  connect(code,token,now) {
    const room = this.read(code,now);
    const player = room?.members.find(p=>typeof token==="string" && p.token===token && now<p.until);
    if (!player) return null;
    delete player.token;
    delete player.until;
    this.save(room);
    return {code,id:player.id};
  }
  action(room,id,op,online,now) {
    const i = room.members.findIndex(p=>p.id===id);
    if (i<0 || room.end) return false;
    if (op==="leave") room.members.splice(i,1);
    else if (op==="start" && (i===0 || !online.has(room.members[0].id))) {
      const active = room.members.filter(p=>online.has(p.id));
      if (active.length<2) return false;
      room.members = active;
      room.hp = room.max = active.length * 120;
      room.end = now+duration;
      room.expires = room.end+lifetime;
    } else return false;
    this.save(room);
    return true;
  }
  tug(room,id,now) {
    const beat = tugWindow(room.end,now);
    if (!room.hp || !beat.active || !room.members.some(p=>p.id===id)) return false;
    if (room.tugs?.index !== beat.index) room.tugs = {index:beat.index,players:[]};
    if (room.tugs.players.includes(id)) return false;
    room.tugs.players.push(id);
    // Reward synchrony only. Team pulls never add individual points.
    if (room.tugs.players.length>=2) {
      room.hp=Math.max(0,room.hp-(room.tugs.players.length===2 ? 20 : 10));
    }
    this.save(room);
    return true;
  }
  // Bind only fresh, in-round draws. A retry retains the original room.
  atCast(guest,code,now) {
    const room = this.read(code,now);
    if (room?.end>now && room.members.some(p=>p.guest===guest)) return room.code;
  }
  // Called only once inside the verified land transaction. Replayed receipts
  // return through the board's existing idempotence path before reaching here.
  land(guest,ticket,now) {
    const room = this.read(ticket.room,now);
    if (!room || now>=room.end) return;
    const member = room.members.find(p=>p.guest===guest);
    if (!member) return;
    const tier = rarityKeys.indexOf(ticket.fish.rarity);
    member.score += points[tier];
    member.caught++;
    room.hp = Math.max(0,room.hp-points[tier]);
    room.latest = {id:member.id,sequence:ticket.id,fish:ticket.fish.name,tier};
    this.save(room);
    return room.code;
  }
  view(room,now) {
    // Stable ties share a place and the same prize.
    return {code:room.code,now,end:room.end,hp:room.hp,max:room.max,latest:room.latest,
      host:room.members[0]?.id,tugs:room.tugs,
      players:room.members.map(({id,name,hair,outfit,caught,score})=>({
        id,name,hair,outfit,caught,score,place:1+room.members.filter(p=>p.score>score).length
      }))};
  }
  reward(guest,code,now) {
    const room = this.read(code,now);
    const player = room?.members.find(p=>p.guest===guest);
    if (!room?.end || now<room.end || !player?.caught) return {error:"ineligible"};
    const winner = !room.members.some(p=>p.score>player.score);
    return {round:room.code+"/"+room.created,expires:room.expires,now,
      chests:1+Number(winner)+Number(!room.hp),gold:player.score*5};
  }
}
