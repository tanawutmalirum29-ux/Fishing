// Bangkok time, independent of the timezone of the browser or Worker.
// Four half-hour slots cover all ordinary weather, with moonlit nights.
export const WEATHER_MS = 30 * 60000;
export const skies = {
  clear:{label:"ฟ้าใส"},
  rain:{label:"ฝนตก",fish:"ปลาหยดฝน"},
  mist:{label:"หมอก",fish:"ปลาปีกหมอก"},
  storm:{label:"พายุ",fish:"ปลาครีบสายฟ้า"},
  moon:{label:"จันทร์เต็มดวง",fish:"ปลาโคมจันทร์"}
};
export const companionIds = Object.keys(skies).filter(key => skies[key].fish);
export const companionChance = 1/8;
export function weatherAt(now) {
  const slot = Math.floor(now / WEATHER_MS);
  const local = new Date(now + 7 * 3600000);
  const hour = local.getUTCHours();
  const night = hour < 6 || hour >= 18;
  const cycle = night ? ["moon","mist","rain","storm"] : ["clear","rain","mist","storm"];
  const id = cycle[(slot % 4 + 4) % 4];
  return {id,night,end:(slot+1)*WEATHER_MS,...skies[id]};
}
export function companionRoll(now, random = Math.random) {
  const sky = weatherAt(now);
  return sky.fish && random() < companionChance ? sky.id : null;
}

export const BOSS_MS = 3600000;
export const BOSS_HP = 600;
export const bossAwards = [
  {key:"boss",goal:1,name:"ฉายาเจ้าแห่งคลื่น"},
  {key:"aura",goal:50,name:"กรอบกระแสน้ำวน"},
  {key:"tint",goal:120,name:"สกินเบ็ดเพลิงสมุทร"}
];
export const bossRound = now => Math.floor(now / BOSS_MS);
