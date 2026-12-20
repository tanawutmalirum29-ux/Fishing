import { publicSeasonStats } from "../js/rank-season.js";
import { islandView } from "../js/island.js";
import { cleanPlayerName, portraits } from "../js/profiles.js";

// Codes are public invitations, never rank capabilities. Both ends of an
// accepted connection can revoke it. All calls use the same DO transaction
// as the board, so simultaneous invites and accepts see a single ordering.
export class Friends {
  constructor(sql) {
    this.sql = sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS islands(
      guest TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      avatar TEXT NOT NULL, view TEXT NOT NULL)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS friendships(
      sender TEXT NOT NULL, recipient TEXT NOT NULL, accepted INTEGER NOT NULL,
      PRIMARY KEY(sender,recipient))`);
    sql.exec("CREATE TABLE IF NOT EXISTS friend_scores (account TEXT PRIMARY KEY, device TEXT NOT NULL)");
    sql.exec("CREATE INDEX IF NOT EXISTS inbox ON friendships(recipient)");
  }
  rows(query,...params) { return this.sql.exec(query,...params).toArray(); }
  membership(code) {
    return this.rows("SELECT sender,recipient,accepted FROM friendships WHERE sender=? OR recipient=?",code,code);
  }
  submit(guest,data,season) {
    const {op,target} = data;
    let code = this.rows("SELECT code FROM islands WHERE guest=?",guest)[0]?.code;
    if (op === "migrate" && data.scoreOwner && !code) {
      code = this.rows("SELECT code FROM islands WHERE guest=?",data.scoreOwner)[0]?.code;
      if (!code) return {error:"invalid"};
      this.sql.exec("UPDATE islands SET guest=? WHERE guest=?",guest,data.scoreOwner);
    } else if (op === "publish") {
      code ||= crypto.randomUUID().slice(0,13).replace("-","").toUpperCase();
      const name = cleanPlayerName(data.name) || "นักตกปลา " + code.slice(-4);
      const avatar = portraits.find(p => p.id === data.avatar)?.id || "angler";
      this.sql.exec(`INSERT INTO islands VALUES(?,?,?,?,?) ON CONFLICT(guest)
        DO UPDATE SET name=excluded.name, avatar=excluded.avatar, view=excluded.view`,
        guest,code,name,avatar,JSON.stringify(islandView(data.view)));
    } else if (op === "disable" && code) {
      this.sql.exec("DELETE FROM friendships WHERE sender=? OR recipient=?",code,code);
      this.sql.exec("DELETE FROM islands WHERE guest=?",guest);
      this.sql.exec("DELETE FROM friend_scores WHERE account=?",guest);
      return {code:null};
    } else if (op !== "list") {
      if (!code || typeof target !== "string" || !/^[0-9A-F]{12}$/.test(target) || target === code)
        return {error:"invalid"};
      const links = this.membership(code);
      const link = links.find(row => row.sender === target || row.recipient === target);
      if (op === "invite") {
        if (link) return {error:"linked"};
        if (!this.rows("SELECT 1 FROM islands WHERE code=?",target).length) return {error:"invalid"};
        const other = this.membership(target);
        if (links.filter(r => r.accepted || r.sender === code).length >= 20 ||
            other.filter(r => r.accepted || r.recipient === target).length >= 20) return {error:"full"};
        this.sql.exec("INSERT INTO friendships VALUES(?,?,0)",code,target);
      } else if (op === "accept" && link?.sender === target && !link.accepted) {
        if ([links,this.membership(target)].some(rows => rows.filter(r => r.accepted).length >= 20))
          return {error:"full"};
        this.sql.exec("UPDATE friendships SET accepted=1 WHERE sender=? AND recipient=?",target,code);
      } else if (op === "remove" && link) {
        this.sql.exec("DELETE FROM friendships WHERE sender=? AND recipient=?",link.sender,link.recipient);
      } else return {error:"invalid"};
    }
    if (!code) return data.scoreOwner
      ? {code:null,migratable:!!this.rows("SELECT code FROM islands WHERE guest=?",data.scoreOwner).length}
      : {code:null};
    if (data.scoreOwner && (op === "publish" || op === "migrate"))
      this.sql.exec("INSERT OR REPLACE INTO friend_scores VALUES(?,?)",guest,data.scoreOwner);
    const pending = [], players = [];
    // Only accepted friends see the shared aquarium. Use the current season's
    // verified catches, never a client's claimed RP, totals or local save.
    const rows = this.rows(`WITH peers(code,sender,accepted) AS (
        SELECT ?,NULL,1
        UNION ALL SELECT recipient,sender,accepted FROM friendships WHERE sender=?
        UNION ALL SELECT sender,sender,accepted FROM friendships WHERE recipient=?
      ) SELECT i.code,i.name,i.avatar,i.view,s.rp,s.progress,f.sender,f.accepted
      FROM peers f JOIN islands i ON i.code=f.code
      LEFT JOIN friend_scores a ON a.account=i.guest
      LEFT JOIN scores s ON s.guest=COALESCE(a.device,i.guest) AND s.season=?
      ORDER BY COALESCE(s.rp,0) DESC,s.reached,i.code`,code,code,code,season);
    for (const row of rows) {
      const person = {code:row.code,name:row.name,avatar:row.avatar};
      if (row.code === code || row.accepted) {
        const score = row.progress && JSON.parse(row.progress);
        players.push({...person,view:JSON.parse(row.view),rp:row.rp || 0,landed:score?.landed || 0,
          missions:score ? publicSeasonStats(score).completed : 0});
      } else pending.push({...person,incoming:row.sender !== code});
    }
    return {code,season,players,pending};
  }
}
