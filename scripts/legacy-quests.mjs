import { fishData, legacyFishCount } from "../js/fish-data.js";
// Test fixture for migration from the original 17,765 possible dock quests.

// === questData.js ===
// สร้างเควสทั้งหมดจาก "ฟังก์ชันเจน" แทนการก็อปวาง object ซ้ำ ๆ หลายพันชุด
// (ของเดิมมีไฟล์ questDataตกปลา0.js - questDataตกปลา705.js รวมกันกว่า 18,000 เควส
//  ซึ่งเป็นการ combo ของ "ปลาแต่ละชนิด" x "เป้าหมายจับกี่ตัว" x "สถานะปลา" ที่ทำตามสูตรเดิมซ้ำ ๆ
//  ไฟล์นี้เก็บแค่ "สูตร/ตารางรางวัล" แล้วเจนออกมาตอนรันแทน)

// ระดับความหายากของปลา เรียงจากธรรมดา -> หายากสุด
const RARITY_ORDER = ["common", "rare", "epic", "legendary", "mythical", "secret", "cosmic"];

// ---------------------------------------------------------------------------
// 1) เควส "จับปลาชื่อนี้ N ตัว" (type: catchFishName)
//    รางวัลขึ้นกับ (ความหายากของปลา, เป้าหมาย) เท่านั้น
//    ปลาระดับ cosmic ใช้เป้าหมาย 1-5 ตัว ส่วนระดับอื่นใช้ 5/10/20/30/50 ตัว
// ---------------------------------------------------------------------------
const FISHNAME_TARGETS = {
  common: [5, 10, 20, 30, 50],
  rare: [5, 10, 20, 30, 50],
  epic: [5, 10, 20, 30, 50],
  legendary: [5, 10, 20, 30, 50],
  mythical: [5, 10, 20, 30, 50],
  secret: [5, 10, 20, 30, 50],
  cosmic: [1, 2, 3, 4, 5],
};

// [เงินรางวัล, EXP] ต่อ (ความหายาก, เป้าหมาย)
const FISHNAME_REWARDS = {
  common: { 5: [1100, 110], 10: [2200, 240], 20: [3300, 360], 30: [4400, 500], 50: [5500, 610] },
  rare: { 5: [1500, 150], 10: [2600, 290], 20: [3700, 410], 30: [4800, 540], 50: [5900, 650] },
  epic: { 5: [2000, 200], 10: [3100, 340], 20: [4200, 460], 30: [5300, 590], 50: [6400, 700] },
  legendary: { 5: [3000, 300], 10: [4100, 440], 20: [5200, 560], 30: [6300, 690], 50: [7400, 800] },
  mythical: { 5: [8000, 800], 10: [9100, 940], 20: [10200, 1060], 30: [11300, 1190], 50: [12400, 1300] },
  secret: { 5: [18000, 1800], 10: [19100, 1940], 20: [10200, 2060], 30: [11300, 2190], 50: [12400, 2300] },
  cosmic: { 1: [50000, 5000], 2: [60000, 6000], 3: [70000, 7000], 4: [80000, 8000], 5: [90000, 9000] },
};

// ---------------------------------------------------------------------------
// 2) เควส "จับปลาชื่อนี้ที่มีสถานะนี้ N ตัว" (type: multi, เงื่อนไข fishName + status)
//    รางวัลคำนวณจาก [เงิน, EXP] พื้นฐานของ (สถานะ, เป้าหมาย) คูณด้วยตัวคูณตามความหายากของปลา
// ---------------------------------------------------------------------------
const RARITY_MULTIPLIER = {
  common: 1, rare: 1.2, epic: 1.5, legendary: 2, mythical: 2.5, secret: 3, cosmic: 4,
};

// เป้าหมาย + [เงิน, EXP] พื้นฐาน (สำหรับปลา common) ต่อสถานะ
const STATUS_QUEST_BASE = {
  "ทอง": { 10: [5000, 300], 30: [15000, 900], 50: [25000, 1500], 100: [50000, 3000], 500: [250000, 15000] },
  "มรกต": { 10: [8000, 500], 30: [24000, 1500], 50: [40000, 2500], 100: [80000, 5000], 500: [400000, 25000] },
  "เพชร": { 10: [12000, 800], 30: [36000, 2400], 50: [60000, 4000], 100: [120000, 8000], 500: [600000, 40000] },
  "คริสตัล": { 5: [9000, 600], 15: [27000, 1800], 25: [45000, 3000], 50: [90000, 6000], 250: [450000, 30000] },
  "สายรุ้ง": { 1: [3000, 180], 3: [9000, 540], 5: [15000, 900], 10: [30000, 1800], 50: [150000, 9000] },
};

// เควสประเภทนี้ใช้ปลา *ทุกชนิด* ที่มีอยู่ใน fishData ปัจจุบัน (ดึงสดจาก getAllFish())
// ---------------------------------------------------------------------------
// 3) เควส "จับปลาจำนวน N ตัว" (type: catchCount) - ไม่ผูกกับปลาชนิดใดชนิดหนึ่ง
// ---------------------------------------------------------------------------
const CATCH_COUNT_TABLE = [
  [10, 3000, 100],
  [50, 8000, 600],
  [100, 13000, 800],
  [500, 18000, 1200],
  [1000, 25000, 1800],
  [5000, 32000, 2200],
  [10000, 52000, 3200],
  [15000, 82000, 5200],
  [30000, 100000, 12000],
  [100000, 500000, 30000],
];

// ---------------------------------------------------------------------------
// 4) เควส "จับปลาสถานะนี้ N ตัว" (type: catchStatus) - ไม่สนชื่อปลา สนแค่สถานะ
// ---------------------------------------------------------------------------
const CATCH_STATUS_TABLE = {
  "ทอง": { 10: [5000, 300], 30: [8000, 500], 50: [12000, 800], 100: [18000, 1200], 500: [30000, 2000] },
  "มรกต": { 10: [8000, 500], 30: [12000, 800], 50: [18000, 1200], 100: [30000, 2000], 500: [50000, 3500] },
  "เพชร": { 10: [12000, 800], 30: [18000, 1200], 50: [30000, 2000], 100: [50000, 3500], 500: [80000, 5000] },
  "คริสตัล": { 5: [15000, 1000], 15: [20000, 1500], 25: [35000, 2500], 50: [60000, 4200], 250: [100000, 6300] },
  "สายรุ้ง": { 1: [20000, 1300], 3: [28000, 2300], 5: [40000, 3000], 10: [70000, 4000], 50: [150000, 8000] },
};

// ---------------------------------------------------------------------------
// helper: ดึงปลาทั้งหมด (ไม่ซ้ำ) พร้อมความหายาก จาก fishData ที่โหลดไว้เป็น global แล้ว
// ---------------------------------------------------------------------------
function getAllFish() {
  const map = new Map();
  if (typeof fishData !== "undefined") {
    for (const loc in fishData) {
      for (const f of fishData[loc]) {
        if (!map.has(f.name)) map.set(f.name, f);
      }
    }
  }
  return map; // Map<fishName, species>
}

let __nextId = 1;
function nextId() { return __nextId++; }
// Preserve original quest IDs; newly added species get blocks after all V1 IDs.
function speciesQuestId(index, offset) {
  if (index >= legacyFishCount) return legacyFishCount * 30 + 36 + (index - legacyFishCount) * 30 + offset;
  return offset < 5 ? index * 5 + offset + 1
    : legacyFishCount * 5 + index * 25 + (offset - 5) + 1;
}

function generateCatchFishNameQuests(fishMap) {
  const quests = [];
  for (const [name, { rarity, questIndex }] of fishMap) {
    const targets = FISHNAME_TARGETS[rarity];
    const rewards = FISHNAME_REWARDS[rarity];
    if (!targets || !rewards) continue;
    for (const target of targets) {
      const [rewardMoney, rewardXP] = rewards[target];
      quests.push({
        id: speciesQuestId(questIndex, targets.indexOf(target)),
        description: `จับ${name} ${target} ตัว`,
        type: "catchFishName",
        fishName: name,
        target, rewardMoney, rewardXP,
        progress: 0, completed: false,
      });
    }
  }
  return quests;
}

function generateStatusMultiQuests(fishMap) {
  const quests = [];
  for (const [name, { rarity, questIndex }] of fishMap) {
    const multiplier = RARITY_MULTIPLIER[rarity];
    if (multiplier === undefined) continue; // เผื่อกรณี rarity ไม่ตรงกับตารางที่รู้จัก
    let offset = 5;
    for (const status in STATUS_QUEST_BASE) {
      const table = STATUS_QUEST_BASE[status];
      for (const target in table) {
        const [baseMoney, baseXP] = table[target];
        quests.push({
          id: speciesQuestId(questIndex, offset++),
          description: `จับ${name}ที่มีสถานะ${status} ${target} ตัว`,
          type: "multi",
          conditions: [
            { field: "fishName", op: "=", value: name },
            { field: "status", op: "=", value: status },
          ],
          target: Number(target),
          progress: 0,
          rewardMoney: Math.round(baseMoney * multiplier),
          rewardXP: Math.round(baseXP * multiplier),
          completed: false,
        });
      }
    }
  }
  return quests;
}

function generateCatchCountQuests() {
  return CATCH_COUNT_TABLE.map(([target, rewardMoney, rewardXP]) => ({
    id: nextId(),
    description: `จับปลาจำนวน ${target} ตัว`,
    type: "catchCount",
    target, rewardMoney, rewardXP,
    progress: 0, completed: false,
  }));
}

function generateCatchStatusQuests() {
  const quests = [];
  for (const status in CATCH_STATUS_TABLE) {
    const table = CATCH_STATUS_TABLE[status];
    for (const target in table) {
      const [rewardMoney, rewardXP] = table[target];
      quests.push({
        id: nextId(),
        description: `จับปลาสถานะ${status} ${target} ตัว`,
        type: "catchStatus",
        status,
        target: Number(target),
        rewardMoney, rewardXP,
        progress: 0, completed: false,
      });
    }
  }
  return quests;
}

// รวมเควสทั้งหมด - ใช้แทน allQuests เดิมที่มาจากไฟล์ questDataตกปลา0-705.js
export function generateAllQuests() {
  __nextId = legacyFishCount * 30 + 1;
  const fishMap = getAllFish();
  return [
    ...generateCatchFishNameQuests(fishMap),
    ...generateStatusMultiQuests(fishMap),
    ...generateCatchCountQuests(),
    ...generateCatchStatusQuests(),
  ];
}
