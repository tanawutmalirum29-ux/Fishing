import { BOSS_MS, BOSS_HP, bossRound } from "../js/waters.js";
import { rarityKeys } from "../js/locations.js";

// Shares the rank Durable Object's transaction and the accepted cast receipt.
// Only the current raid and permanent, non-consumable unlocks are retained.
export class WorldBoss {
  constructor(sql) {
    this.sql = sql;
    sql.exec("CREATE TABLE IF NOT EXISTS raid (round INTEGER, guest TEXT, damage INTEGER, PRIMARY KEY(round,guest))");
    sql.exec("CREATE TABLE IF NOT EXISTS raid_rewards (guest TEXT PRIMARY KEY, best INTEGER)");
  }
  status(guest,now) {
    const round = bossRound(now);
    const [row] = this.sql.exec(`SELECT COALESCE(SUM(damage),0) total,COUNT(*) players,
      COALESCE(MAX(CASE WHEN guest=? THEN damage END),0) mine FROM raid WHERE round=?`,guest,round).toArray();
    const [earned] = this.sql.exec("SELECT best FROM raid_rewards WHERE guest=?",guest).toArray();
    return {round,end:(round+1)*BOSS_MS,hp:BOSS_HP-row.total,players:row.players,mine:row.mine,best:earned?.best || 0};
  }
  strike(guest,now,ticket) {
    if (ticket.round !== bossRound(now)) return 0;
    const {hp,round} = this.status(guest,now);
    if (!hp) return 0;
    const damage = Math.min(hp,10 + 5*rarityKeys.indexOf(ticket.fish.rarity));
    this.sql.exec("DELETE FROM raid WHERE round < ?",round);
    this.sql.exec(`INSERT INTO raid VALUES(?,?,?)
      ON CONFLICT(round,guest) DO UPDATE SET damage=damage+excluded.damage`,round,guest,damage);
    if (damage === hp) {
      // Even absent contributors get their highest winning contribution
      // when they next open the board, including after an hourly rollover.
      this.sql.exec(`INSERT INTO raid_rewards SELECT guest,damage FROM raid WHERE round=?
        ON CONFLICT(guest) DO UPDATE SET best=MAX(best,excluded.best)`,round);
    }
    return damage;
  }
}
