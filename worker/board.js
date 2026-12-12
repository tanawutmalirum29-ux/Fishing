import { replayBattle } from "../js/battle.js";
import { equipped, skinLuck, skinRod } from "../js/equipment.js";
import { potions } from "../js/items.js";
import { activeBuff, drawFish, fishingPool, locationList } from "../js/locations.js";
import { cleanPlayerName, portraits } from "../js/profiles.js";
import { creditCatch, newSeason, rankStage, seasonId } from "../js/rank-season.js";

// One SQLite-backed Durable Object serializes draws and settlements. The
// per-guest attempt is replaced only by a new cast or a verified retry.
export class FishingBoard {
  constructor(sql) {
    this.sql = sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS scores(
      guest TEXT NOT NULL, season INTEGER NOT NULL, rp INTEGER NOT NULL, reached INTEGER NOT NULL,
      name TEXT NOT NULL, avatar TEXT NOT NULL, progress TEXT NOT NULL, PRIMARY KEY(guest,season))`);
    sql.exec("CREATE INDEX IF NOT EXISTS leaders ON scores(season, rp DESC, reached, guest)");
    sql.exec(`CREATE TABLE IF NOT EXISTS attempts(
      guest TEXT PRIMARY KEY, started INTEGER NOT NULL, data TEXT NOT NULL, receipt TEXT)`);
    sql.exec("CREATE INDEX IF NOT EXISTS expiry ON attempts(started)");
  }
  rows(query,...args) { return this.sql.exec(query,...args).toArray(); }
  place(row) {
    if (!row) return 0;
    // Ties go to the earliest server timestamp, with a stable last tie-break.
    return 1 + this.rows(`SELECT COUNT(*) n FROM scores WHERE season=? AND
      (rp>? OR (rp=? AND (reached<? OR (reached=? AND guest<?))))`,
      row.season,row.rp,row.rp,row.reached,row.reached,row.guest)[0].n;
  }
  standings(guest,id,now) {
    const [mine] = this.rows("SELECT * FROM scores WHERE guest=? AND season=?",guest,id);
    const season = mine ? JSON.parse(mine.progress) : newSeason(id);
    const rows = this.rows(`SELECT guest,name,avatar,rp FROM scores WHERE season=?
      ORDER BY rp DESC,reached,guest LIMIT 101`,id);
    const cutoff = rows.filter(row => row.guest !== guest)[99]?.rp || 0;
    const place = this.place(mine);
    const board = rows.slice(0,100);
    if (place > 100) board.push(mine);
    const closed = this.rows("SELECT * FROM scores WHERE guest=? AND season<? ORDER BY season DESC",guest,id)
      .map(row => ({id:row.season,rp:row.rp,landed:JSON.parse(row.progress).landed,place:this.place(row)}));
    return {now,season,place,cutoff,closed,
      board:board.map(({guest:key,name,avatar,rp},i) =>
        ({self:key === guest,place:key === guest ? place : i+1,name,avatar,rp}))};
  }
  submit(action,guest,data,now) {
    const id = seasonId(now);
    const name = cleanPlayerName(data.name) || "นักตกปลา " + guest.slice(0,6).toUpperCase();
    const avatar = portraits.some(p => p.id === data.avatar) ? data.avatar : "angler";
    if (action === "board") {
      this.sql.exec(`UPDATE scores SET name=?,avatar=? WHERE guest=? AND season=?
        AND (name<>? OR avatar<>?)`,name,avatar,guest,id,name,avatar);
      return this.standings(guest,id,now);
    }
    const [record] = this.rows("SELECT * FROM attempts WHERE guest=?",guest);
    const prior = record && JSON.parse(record.data);
    const elapsed = record && now-record.started;
    const replay = proof => {
      if (!prior || record.receipt || elapsed > 3600000 || elapsed < 500) return null;
      return replayBattle(prior,equipped(prior.gear),proof,elapsed);
    };
    if (action === "cast") {
      if (record && elapsed < 500) return {error:"busy"};
      if (!locationList.some(w => w.id === data.water)) return {error:"water"};
      const gear = {rod:data.rod,lure:data.lure,mod:data.mod};
      let {rod,lure,mod} = equipped(gear);
      if (!rod || !lure || !mod) return {error:"gear"};
      // The inventory is still local. Accept known item IDs only, never
      // client-supplied stats, fish, weights, roll results or point totals.
      if (Object.hasOwn(skinLuck,data.skin) && skinRod[data.skin] === rod.id)
        rod = {...rod,luck:rod.luck+skinLuck[data.skin]};
      const boosts = potions.filter(p => Array.isArray(data.boosts) && data.boosts.includes(p.id)).map(p => p.id);
      let fish;
      if (data.retry) {
        const result = replay(data.retry);
        if (!result || result.outcome === "caught" || prior.fish.location !== data.water ||
            prior.fish.weight < rod.min || prior.fish.weight > rod.max) return {error:"retry"};
        fish = {...prior.fish,hp:result.hp};
      } else {
        fish = drawFish(fishingPool(data.water,rod,lure,activeBuff(now),boosts));
        if (!fish) return {error:"range"};
        fish.hp = 100;
      }
      const ticket = {id:crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],gear,fish,boosts};
      this.sql.exec("DELETE FROM attempts WHERE started < ?",now-3600000);
      this.sql.exec("INSERT OR REPLACE INTO attempts VALUES(?,?,?,NULL)",guest,now,JSON.stringify(ticket));
      return {ticket};
    }
    if (action !== "land" || !prior || data.proof?.ticket !== prior.id) return {error:"ticket"};
    if (record.receipt) return {...this.standings(guest,id,now),credit:JSON.parse(record.receipt)};
    if (replay(data.proof)?.outcome !== "caught") return {error:"battle"};
    const [mine] = this.rows("SELECT * FROM scores WHERE guest=? AND season=?",guest,id);
    const season = mine ? JSON.parse(mine.progress) : newSeason(id);
    const place = this.place(mine);
    const before = rankStage(season.rp,place);
    const credit = creditCatch(season,prior.fish,now,place);
    this.sql.exec("INSERT OR REPLACE INTO scores VALUES(?,?,?,?,?,?,?)",
      guest,id,season.rp,now,name,avatar,JSON.stringify(season));
    const result = this.standings(guest,id,now);
    const after = rankStage(season.rp,result.place);
    credit.promoted = after.name !== before.name || after.stars > before.stars
      ? after.name + " " + after.stars + " ดาวรุ้ง" : null;
    this.sql.exec("UPDATE attempts SET receipt=? WHERE guest=?",JSON.stringify(credit),guest);
    return {...result,credit};
  }
}
