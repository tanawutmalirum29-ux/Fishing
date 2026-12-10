// === Storage helpers ===
function readStoredJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

// === Globals ===
let lastEscapedFish = null;
let currentXP = 0;
let currentLevel = 1;
let recentCatches = [];
let inventory = [];
let currentLocation = localStorage.getItem("lastLocation") || "river";
let barInterval = null;
let catchAttemptCount = 0;
let requiredHits = 1;
let currentFish = null;
let totalCasts = { value: 0 };
let totalWeight = { value: 0 };
let heaviestFish = { value: null };
let museum = {};
let money = 1500;
let playerId = null;

// === Save / Load ===
function saveGameData() {
  const data = {
    money,
    totalCasts,
    totalWeight,
    heaviestFish,
    inventory,
    recentCatches,
    currentXP,
    currentLevel,
    museum,
    playerId
  };
  localStorage.setItem("gameData", JSON.stringify(data));
  if (window.gameAuth?.syncGameState) {
    window.gameAuth.syncGameState(data);
  }
}

function loadGameData() {
  const raw = localStorage.getItem("gameData");
  if (!raw) {
    // create starter data
    playerId = "P" + Math.floor(Math.random() * 1e8).toString().padStart(8, "0");
    saveGameData();
    // UI update if possible
    const idEl = document.getElementById("playerIdDisplay");
    if (idEl) idEl.textContent = `ID: ${playerId}`;
    return;
  }

  try {
    const data = JSON.parse(raw);
    money = typeof data.money === "number" ? data.money : 0;
    const loadedCasts = data.totalCasts;
    const loadedWeight = data.totalWeight;
    totalCasts = {
      value: Number.isFinite(loadedCasts)
        ? loadedCasts
        : Number.isFinite(loadedCasts?.value)
          ? loadedCasts.value
          : 0
    };
    totalWeight = {
      value: Number.isFinite(loadedWeight)
        ? loadedWeight
        : Number.isFinite(loadedWeight?.value)
          ? loadedWeight.value
          : 0
    };
    const loadedHeaviest = data.heaviestFish;
    heaviestFish = {
      value: loadedHeaviest && Object.prototype.hasOwnProperty.call(loadedHeaviest, "value")
        ? loadedHeaviest.value
        : loadedHeaviest || null
    };
    inventory = Array.isArray(data.inventory) ? data.inventory : [];
    recentCatches = Array.isArray(data.recentCatches) ? data.recentCatches : [];
    currentXP = data.currentXP || 0;
    currentLevel = data.currentLevel || 1;
    museum = data.museum || {};
    if (data.playerId) {
      playerId = data.playerId;
    } else {
      playerId = "P" + Math.floor(Math.random() * 1e8).toString().padStart(8, "0");
      saveGameData();
    }
  } catch (e) {
    console.error("Failed to parse gameData:", e);
    // fallback: regenerate id
    playerId = "P" + Math.floor(Math.random() * 1e8).toString().padStart(8, "0");
    saveGameData();
  }

  // update id UI if present
  const idEl = document.getElementById("playerIdDisplay");
  if (idEl) idEl.textContent = `ID: ${playerId}`;
}

// === UI Updaters ===
function updateStats() {
  const castsElement = document.getElementById("totalCasts");
  if (castsElement) castsElement.textContent = `🎣จำนวนปลาที่ตกได้: ${totalCasts.value}`;

  const weightElement = document.getElementById("totalWeight");
  if (weightElement) weightElement.textContent = `🎯น้ำหนักรวม: ${totalWeight.value.toFixed(2)} กก.`;

  const heaviestElement = document.getElementById("heaviestFish");
  if (heaviestElement && heaviestFish && heaviestFish.value) {
    heaviestElement.textContent = `🏆ตัวหนักสุด: ${heaviestFish.value.name} (${heaviestFish.value.weight} กก.)`;
  }

  const xpElement = document.getElementById("xp");
  const levelElement = document.getElementById("level");
  if (xpElement && levelElement) {
    const nextXP = getXPForNextLevel(currentLevel);
    xpElement.textContent = `XP: ${currentXP} / ${nextXP}`;
    levelElement.textContent = `เลเวล: ${currentLevel}`;
  }
}

function updateInventory(list) {
  const inventoryList = document.getElementById("inventoryList");
  if (!inventoryList) return;
  inventoryList.innerHTML = "";
  list.forEach(fish => {
    const li = document.createElement("li");
    const statusText = fish.status && fish.status !== "ธรรมดา" ? ` <span class="status ${fish.status}">✦${fish.status}</span>` : "";
    li.innerHTML = `${fish.name} (${fish.weight} กก.) [${fish.rarity}]${statusText}`;
    inventoryList.appendChild(li);
  });
}

function updateHitCounter() {
  const counter = document.getElementById("hitCounter");
  if (!counter) return;
  const rarityClass = (currentFish && currentFish.rarity) || "common";
  let stars = "";
  for (let i = 0; i < requiredHits; i++) {
    const starType = i < catchAttemptCount ? "★" : "☆";
    stars += `<span class="star ${rarityClass}">${starType}</span>`;
  }
  counter.innerHTML = `ความสำเร็จ: ${stars}`;
}

function updateMoneyUI() {
  const moneyDisplay = document.getElementById("moneyAmount");
  if (moneyDisplay) moneyDisplay.textContent = `${money.toFixed(2)}`;
}

// === XP / Level ===
function getXPForNextLevel(level) {
  return Math.floor(50 * level * (level + 1));
}

function gainXP(amount) {
  currentXP += amount;
  while (currentXP >= getXPForNextLevel(currentLevel)) {
    currentXP -= getXPForNextLevel(currentLevel);
    currentLevel++;
  }
  updateStats();
}

// === Rarity & Status ===
const rarityRates = {
  river: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  sea:   { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  lava:  { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  candyland: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  deepsea: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  ancientsea: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  bonerealm: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  skyrealm: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  toxicmarsh: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  frostlake: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  mooncrater: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  clocktower: { common: 40.9, rare: 35.19, epic: 13.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 },
  dreamgrove: { common: 40.9, rare: 35.19, epic: 15.9, legendary: 5, mythical: 2.9, secret: 0.1, cosmic: 0.01 }
};

const statusChances = [
  { name: "ธรรมดา", weightMultiplier: 5, chance: 80 },
  { name: "ทอง", weightMultiplier: 10, chance: 6 },
  { name: "มรกต", weightMultiplier: 15, chance: 5 },
  { name: "เพชร", weightMultiplier: 20, chance: 3.999 },
  { name: "คริสตัล", weightMultiplier: 25, chance: 1},
  { name: "สายรุ้ง", weightMultiplier: 50, chance: 0.001 }
];

function assignStatus() {
  const totalChance = statusChances.reduce((sum, status) => sum + status.chance, 0);
  const rand = Math.random() * totalChance;
  let acc = 0;
  for (let s of statusChances) {
    acc += s.chance;
    if (rand <= acc) return s;
  }
  return statusChances[0];
}

// === Fishing gameplay ===
function getFishByLocation(location) {
  return (typeof fishData !== "undefined" && fishData[location]) ? fishData[location] : [];
}

let isFishing = false;

let barAnimationId = null;
let lastBarPos = 0;
let targetPos = 0;
let targetWidth = 0;

// ====== improved pre-cache, startFishing and catchFish ======

let preGeneratedFishQueue = [];
let lastLocation = null;

function generatePreCachedFish(count = 20) {

  // if location changed, clear queue
  if (lastLocation !== currentLocation) {
    lastLocation = currentLocation;
    preGeneratedFishQueue = [];
  }

  const possibleFish = getFishByLocation(currentLocation);
  for (let i = 0; i < count; i++) {
    const fish = getRandomFishWeighted(possibleFish);
    if (!fish) continue;

    // clone fish so we don't mutate original fishData
    const clonedFish = { ...fish };

    const baseWeight = generateWeight(clonedFish.minWeight, clonedFish.maxWeight);
    const statusObj = assignStatus();
    const finalWeight = parseFloat((baseWeight * statusObj.weightMultiplier).toFixed(2));
    const barBaseSpeed = 200 + Math.min(clonedFish.maxWeight ? clonedFish.maxWeight * 0.5 : 0, 500);

    preGeneratedFishQueue.push({
      fish: clonedFish,
      weight: finalWeight,
      status: statusObj.name,
      barSpeed: barBaseSpeed

    });
  }
}

// create some at load
if (getFishByLocation(currentLocation).length === 0) {
  currentLocation = "river";
  localStorage.setItem("lastLocation", currentLocation);
}
generatePreCachedFish(10);

// ตัวแปรเก็บปลาที่ตกพลาดล่าสุด
let lastFailedFish = null;

function startFishing(forced = null) {
  if (isFishing) return;
  // A retry has already charged its recatch fee.
  const fishingCost = forced ? 0 : 300;
  if (!subtractMoney(fishingCost)) {
    alert("เงินไม่พอที่จะตกปลา (ต้องใช้ 300G)");
    return;
  }
  
  const btn = document.getElementById("startFishingBtn");
  if (btn) btn.style.display = "none";
  
  isFishing = true;
  document.getElementById("minigame").style.display = "block";

  let fishDataSet;

  if (forced) {
    // รองรับทั้งแบบส่งข้อมูลเต็ม และแบบส่งแค่ object ปลา
    if (forced.fish) {
      fishDataSet = forced; // เป็น object เต็มอยู่แล้ว
    } else {
      fishDataSet = {
        fish: forced,
        weight: forced._precalcWeight || forced.weight || 0,
        status: forced._precalcStatus || forced.status || '',
        barSpeed: forced.barSpeed || 1
      };
    }
  } else {
    if (preGeneratedFishQueue.length === 0) {
      generatePreCachedFish(10);
    }
    fishDataSet = preGeneratedFishQueue.shift();
    if (preGeneratedFishQueue.length < 3) {
      generatePreCachedFish(5);
    }
  }

  // ใช้ข้อมูลที่คำนวณไว้แล้ว
  currentFish = { ...fishDataSet.fish };
  currentFish._precalcWeight = fishDataSet.weight;
  currentFish._precalcStatus = fishDataSet.status;
  currentFish.barSpeed = fishDataSet.barSpeed;

  const hitsByRarity = { common: 2, rare: 3, epic: 4, legendary: 5, mythical: 6, secret: 8, cosmic: 9 };
  requiredHits = hitsByRarity[currentFish.rarity] || 1;
  catchAttemptCount = 0;
  updateHitCounter();

  // ตั้งค่า target zone และ bar animation
  const bar = document.getElementById("movingBar");
  const barContainer = document.getElementById("barContainer");
  const target = document.getElementById("targetZone");

  const maxLeftTarget = barContainer.clientWidth * 0.82;
  targetPos = Math.random() * maxLeftTarget;
  targetWidth = target.offsetWidth;
  target.style.left = `${targetPos}px`;

  lastBarPos = 0;
  bar.style.left = "0px";

  const barBaseSpeed = currentFish.barSpeed;
  let direction = 1;
  let lastTime = performance.now();

  function animateBar(timestamp) {
    if (!isFishing) return;
    const delta = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    const steps = 60;
    const stepDelta = delta / steps;

    for (let i = 0; i < steps; i++) {
      lastBarPos += direction * barBaseSpeed * stepDelta;
      const maxLeft = barContainer.clientWidth - bar.offsetWidth;
      if (lastBarPos <= 0) { lastBarPos = 0; direction = 1; }
      else if (lastBarPos >= maxLeft) { lastBarPos = maxLeft; direction = -1; }
    }

    bar.style.left = `${lastBarPos}px`;
    barAnimationId = requestAnimationFrame(animateBar);
  }

  cancelAnimationFrame(barAnimationId);
  barAnimationId = requestAnimationFrame(animateBar);
}

function failCatch() {
  // เก็บข้อมูลตัวเดิมไว้ใช้ตกซ้ำ
  lastFailedFish = {
    fish: { ...currentFish },
    name: currentFish.name || "ไม่ทราบชื่อ",
    weight: currentFish._precalcWeight,
    status: currentFish._precalcStatus,
    barSpeed: currentFish.barSpeed
  };
  isFishing = false;
  document.getElementById("minigame").style.display = "none";
}

function catchFish() {
  if (!currentFish) return;
  totalCasts.value++;
  isFishing = false;

  // ใช้ข้อมูลที่คำนวณไว้แล้วเสมอ
  const rawWeight = Number(currentFish._precalcWeight);
  const finalWeight = Number.isFinite(rawWeight) ? parseFloat(rawWeight.toFixed(2)) : 0;
  const statusName = currentFish._precalcStatus || "ธรรมดา";

  const caughtFish = {
    name: currentFish.name,
    weight: finalWeight,
    rarity: currentFish.rarity,
    status: statusName
  };
  
  // ใน catchFish() ตอนท้ายๆ
const btn = document.getElementById("startFishingBtn");
if (btn) btn.style.display = "inline-block";

  inventory.push(caughtFish);
  recentCatches.unshift(caughtFish);
  if (recentCatches.length > 3) recentCatches.pop();

  totalWeight.value += finalWeight;

  if (!heaviestFish.value || finalWeight > parseFloat(heaviestFish.value.weight)) {
    heaviestFish.value = caughtFish;
  }

  if (!museum[caughtFish.name]) {
    museum[caughtFish.name] = { count: 0, heaviest: 0, lastCaught: null };
  }
  museum[caughtFish.name].count += 1;
  if (finalWeight > museum[caughtFish.name].heaviest) {
    museum[caughtFish.name].heaviest = finalWeight;
    museum[caughtFish.name].lastCaught = new Date().toISOString();
  }

  // quests / xp
  if (typeof updateQuestProgress === "function") {
    updateQuestProgress("catchCount", 1);
    updateQuestProgress("catchRarity", caughtFish.rarity);
    updateQuestProgress("catchWeight", finalWeight);
    updateQuestProgress("catchFishName", caughtFish.name);
    updateQuestProgress("catchLocation", currentLocation);
    updateQuestProgress("catchStatus", caughtFish.status);
    updateQuestProgress("multi", {
      fishName: caughtFish.name,
      location: currentLocation,
      rarity: caughtFish.rarity,
      status: caughtFish.status,
      weight: caughtFish.weight
    });
    
// Tournament Quests
if (typeof updateTournamentProgress === "function") {
  updateTournamentProgress({
    rarity: caughtFish.rarity,
    location: currentLocation,
    status: caughtFish.status,
    weight: caughtFish.weight
  });}
  
  }

  const xpMultiplierByRarity = { common: 4, rare: 3, epic: 2, legendary: 1, mythical: 1, secret: 1, cosmic: 1 };
  const baseXP = Math.max(1, Math.floor(finalWeight * 0.5));
  const multiplier = xpMultiplierByRarity[currentFish.rarity] || 1;
  const finalXP = Math.floor(baseXP * multiplier);
  gainXP(finalXP);

  saveGameData();
  updateStats();
  updateInventory(recentCatches);
}
function tryCatchFish() {
  if (!isFishing) return;
  const padding = 10;
  const bar = document.getElementById("movingBar");
  if (!bar) return;
  const barWidth = bar.offsetWidth;
  
  if (
    lastBarPos + barWidth >= targetPos - padding &&
    lastBarPos <= targetPos + targetWidth + padding
  ) {
    catchAttemptCount++;
    updateHitCounter();
    
    const barContainer = document.getElementById("barContainer");
    const maxLeftTarget = barContainer.clientWidth * 0.82;
    targetPos = Math.random() * maxLeftTarget;
    const target = document.getElementById("targetZone");
    target.style.left = `${targetPos}px`;
    
    if (catchAttemptCount >= requiredHits) {
      cancelAnimationFrame(barAnimationId);
      document.getElementById("minigame").style.display = "none";
      catchFish();
    }
  } else {
    endFailCatch();
  }
}

function endFailCatch() {
  cancelAnimationFrame(barAnimationId);
  document.getElementById("minigame").style.display = "none";
// ใน endFailCatch() ตอนท้ายๆ
const btn = document.getElementById("startFishingBtn");
if (btn) btn.style.display = "inline-block";

  // เก็บข้อมูลปลาที่หลุดไปทั้งชุด

  lastEscapedFish = {
  fish: { ...currentFish },
  name: currentFish.name || "ไม่ทราบชื่อ",
  weight: currentFish._precalcWeight,
  status: currentFish._precalcStatus,
  barSpeed: currentFish.barSpeed
};
  isFishing = false;
  offerReCatchOption();
}

function getRandomFishWeighted(fishList, location = currentLocation) {
  if (!Array.isArray(fishList) || fishList.length === 0) return null;
  const ratesForLocation = rarityRates[location] || {};
  const weighted = [];
  for (let fish of fishList) {
    const rate = ratesForLocation[fish.rarity] || 0;
    if (rate > 0) weighted.push({ fish, weight: rate });
  }
  if (weighted.length === 0) return fishList[0];
  const total = weighted.reduce((s, e) => s + e.weight, 0);
  const r = Math.random() * total;
  let acc = 0;
  for (let entry of weighted) {
    acc += entry.weight;
    if (r <= acc) return entry.fish;
  }
  return weighted[0].fish;
}

function generateWeight(min, max) {
  let w;
  do {
    w = Math.random() * (max - min) + min;
  } while (Math.random() < Math.min(0.1, w / 9999));
  return w;
}
function changeLocation(selectOrId) {
    const val = (typeof selectOrId === "string") ? selectOrId : (selectOrId && selectOrId.value);
    if (!val) return;
    currentLocation = val;
    
    // บันทึกลง localStorage
    localStorage.setItem("lastLocation", currentLocation);

    preGeneratedFishQueue = [];
    generatePreCachedFish(20);

    const location = locationList.find(loc => loc.id === currentLocation);
    const el = document.getElementById("locationName");
    if (el) el.textContent = location ? location.name : currentLocation;
}

// === Money functions ===
function addMoney(amount) {
  money += amount;
  saveGameData();
  updateMoneyUI();
}

function subtractMoney(amount) {
  if (money >= amount) {
    money -= amount;
    updateMoneyUI();
    saveGameData();
    return true;
  }
  return false;
}

function getMoney() {
  return money;
}



// === Profile modal ===
function openProfile() {
  const elName = document.getElementById("profileName");
  if (elName) elName.textContent = window.gameAuth?.profile?.username || "Player";
  const elMoney = document.getElementById("profileMoney");
  if (elMoney) elMoney.textContent = money.toFixed(2);
  const elTotalWeight = document.getElementById("profileTotalWeight");
  if (elTotalWeight) elTotalWeight.textContent = totalWeight.value.toFixed(2);
  const elProfileId = document.getElementById("profileId");
  if (elProfileId) elProfileId.textContent = playerId || "-";
  const elBiggest = document.getElementById("profileBiggestFish");
  if (elBiggest) elBiggest.textContent = heaviestFish.value ? `${heaviestFish.value.name} (${heaviestFish.value.weight} กก.)` : "-";
  const elFishTypes = document.getElementById("profileFishTypes");
  if (elFishTypes) elFishTypes.textContent = museum ? Object.keys(museum).length : 0;
  const elXP = document.getElementById("profileXP");
  if (elXP) elXP.textContent = currentXP;
  const elMaxXP = document.getElementById("profileMaxXP");
  if (elMaxXP) elMaxXP.textContent = getXPForNextLevel(currentLevel);
  const elLevel = document.getElementById("profileLevel");
  if (elLevel) elLevel.textContent = currentLevel;
  const xpBar = document.getElementById("xpProgress");
  if (xpBar) xpBar.style.width = `${(currentXP / getXPForNextLevel(currentLevel)) * 100}%`;
  const modal = document.getElementById("profileModal");
  if (modal) modal.style.display = "block";
}

function closeProfile() {
  const modal = document.getElementById("profileModal");
  if (modal) modal.style.display = "none";
}

// === Re-catch option ===
function offerReCatchOption() {
  const reCatchCost = 1500;
  if (!lastEscapedFish) return;
  isFishing = false;
  if (money >= reCatchCost) {
    const confirmPay = confirm(`ปลา ${lastEscapedFish.name} หลุด! ต้องการจ่าย ${reCatchCost}G เพื่อตกใหม่ตัวเดิมหรือไม่?`);
    if (confirmPay) {
      subtractMoney(reCatchCost);
      retryCatchFish(lastEscapedFish);
    }
  } else {
    alert("เงินไม่พอที่จะตกใหม่");
  }
}

function retryCatchFish(fish) {
  startFishing(fish);
}

// === Quest helpers ===
// เควสทั้งหมดถูกสร้างจากฟังก์ชันเจนใน js/quest/questData.js แทนไฟล์ก็อปวางเดิม 13 ไฟล์
import { generateAllQuests } from './js/quest/questData.js';

const allQuests = generateAllQuests();

// โหลดเควสจาก localStorage ถ้าไม่มีให้สุ่ม 3 อันแรก
let quests = readStoredJson("quests", []);
if (!Array.isArray(quests)) quests = [];
quests = quests.map(q => ({
  ...q,
  progress: Number.isFinite(q?.progress) ? q.progress : 0,
  completed: Boolean(q?.completed)
}));
if (!quests || quests.length === 0) {
    quests = getRandomQuests(allQuests, 8);
    localStorage.setItem("quests", JSON.stringify(quests));
}

// ฟังก์ชันสุ่มเควส
function getRandomQuests(allQuests, count) {
    const shuffled = [...allQuests].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
}

// อัปเดตความคืบหน้า
function updateQuestProgress(type, value) {
    let quests = JSON.parse(localStorage.getItem("quests")) || [];

    quests.forEach((q, index) => {
        if (q.completed) return;

        // เงื่อนไขเควส...
        if (q.type === "catchCount" && type === "catchCount") q.progress += value;
        if (q.type === "catchRarity" && type === "catchRarity" && q.rarity === value) q.progress++;
        if (q.type === "catchWeight" && type === "catchWeight" && value >= q.minWeight) q.progress++;
        if (q.type === "catchFishName" && type === "catchFishName" && q.fishName === value) q.progress++;
        if (q.type === "catchLocation" && type === "catchLocation" && q.location === value) q.progress++;
        if (q.type === "catchStatus" && type === "catchStatus" && q.status === value) q.progress++;

        if (q.type === "multi" && type === "multi") {
            const pass = q.conditions.every(cond => {
                const fieldValue = value[cond.field];
                if (cond.op === "=") return fieldValue === cond.value;
                if (cond.op === ">=") return fieldValue >= cond.value;
                if (cond.op === "<=") return fieldValue <= cond.value;
                return false;
            });
            if (pass) {
                if (q.sumWeight) q.progress += value.weight;
                else q.progress++;
            }
        }

        // ✅ เช็คว่าผ่านเป้าหมายหรือยัง
        if (q.progress >= q.target) {
            q.completed = true;

            // ให้รางวัล
            if (q.rewardMoney) addMoney(q.rewardMoney);
            if (q.rewardXP) gainXP(q.rewardXP);

            alert(`🎉 เควสสำเร็จ! ได้รับ ${q.rewardMoney || 0}G และ ${q.rewardXP || 0} XP`);

            // สุ่มหาเควสใหม่
            const available = allQuests.filter(nq =>
                !quests.some(qq => qq.id === nq.id && !qq.completed)
            );

            if (available.length > 0) {
                const newQuest = { ...available[Math.floor(Math.random() * available.length)] };
                newQuest.progress = 0;
                newQuest.completed = false;
                quests[index] = newQuest;
            }
        }
    });

    localStorage.setItem("quests", JSON.stringify(quests));
    renderQuests();
}

function openQuest() {
  document.getElementById("questModal").style.display = "block";
  renderQuests();
}

function closeQuest() {
  document.getElementById("questModal").style.display = "none";
}

function renderQuests() {
  let quests = JSON.parse(localStorage.getItem("quests")) || [];
  
  // เอาเฉพาะเควสที่ยังไม่เสร็จ
  const activeQuests = quests.filter(q => !q.completed).slice(0, 8);

  const questList = document.getElementById("questList");
  questList.innerHTML = "";

  activeQuests.forEach(q => {
    const li = document.createElement("li");
    li.textContent = `${q.description} (${q.progress}/${q.target})  ${q.completed ? "✔ สำเร็จ" : ""}`;
    questList.appendChild(li);
  });

  // เก็บกลับ LocalStorage
  localStorage.setItem("quests", JSON.stringify(quests));
}

// ให้ปุ่มใน HTML เรียกได้
window.openQuest = openQuest;
window.closeQuest = closeQuest;
// === รีสุ่มเควสพร้อมคูลไทม์ ===
const questRerollCooldown = 5*60*1000; // 5 นาที
function rerollQuests() {
  const now = Date.now();
  const lastReroll = parseInt(localStorage.getItem("lastQuestReroll") || "0", 10);

  if (now - lastReroll < questRerollCooldown) {
    alert("ยังไม่ครบเวลาสำหรับรีสุ่มเควส");
    return;
  }

  // ✅ รีสุ่มเควสใหม่
  quests = getRandomQuests(allQuests, 8);
  localStorage.setItem("quests", JSON.stringify(quests));
  localStorage.setItem("lastQuestReroll", now.toString());

  renderQuests();
  updateRerollButton(); // รีเฟรชปุ่มกับ timer
  alert("สุ่มเควสใหม่เรียบร้อย");
}

window.rerollQuests = rerollQuests;
function updateRerollButton() {
  const now = Date.now();
  const lastReroll = parseInt(localStorage.getItem("lastQuestReroll") || "0", 10);
  const remaining = questRerollCooldown - (now - lastReroll);

  const btn = document.getElementById("rerollBtn");
  const timerEl = document.getElementById("rerollTimer");

  if (remaining > 0) {
    // ❌ ซ่อนปุ่ม
    if (btn) btn.style.display = "none";

    // ⏳ แสดงเวลาที่เหลือ
    const seconds = Math.ceil(remaining / 1000);
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (timerEl) timerEl.textContent = `⏳ รอ ${m}:${s.toString().padStart(2,"0")} นาที`;
  } else {
    // ✅ โชว์ปุ่ม
    if (btn) btn.style.display = "inline-block";
    if (timerEl) timerEl.textContent = "";
  }
}

// เรียกซ้ำทุก 1 วินาที
setInterval(updateRerollButton, 1000);
updateRerollButton();

// ===== Event buff system (keeps original behavior) =====
const originalRarityRates = JSON.parse(JSON.stringify(rarityRates));
const buffRateTypes = {
  normal: { common: 35.8, rare: 34.59, epic: 18.91, legendary: 7, mythical: 5, secret: 0.5, cosmic: 0.01 },
  special: { common: 34.9, rare: 33.19, epic: 16.9, legendary: 8, mythical: 5.9, secret: 1.9, cosmic: 0.1 },
  epicBuff: { common: 0, rare: 33, epic: 24.91, legendary: 13, mythical: 8, secret: 5, cosmic: 1.0 }
};
const buffTypeChances = [{ type: 'normal', chance: 90 }, { type: 'special', chance: 9.9 }, { type: 'epicBuff', chance: 0.1 }];

function pickBuffType() {
  const rand = Math.random() * 100;
  let acc = 0;
  for (let t of buffTypeChances) {
    acc += t.chance;
    if (rand <= acc) return t.type;
  }
  return 'normal';
}



const allLocations = Object.keys(rarityRates);

function getBuffedLocation() {
  const now = new Date();
  const minutesSinceHour = now.getMinutes() + now.getHours() * 60;
  const cycleIndex = Math.floor(minutesSinceHour / 30) % allLocations.length;
  const buffStartMinute = (Math.floor(minutesSinceHour / 30) * 30) % 60;
  const buffStartTime = new Date(now);
  buffStartTime.setMinutes(buffStartMinute, 0, 0);
  const buffEndTime = new Date(buffStartTime.getTime() + 15
   * 60000);
  if (now >= buffStartTime && now <= buffEndTime) return allLocations[cycleIndex];
  return null;
}

function isBuffActive() {
  return getBuffedLocation() !== null;
}

  // ฟังก์ชันแสดงบัพ
  function updateBuffStatus() {
    const buffedLocation = getBuffedLocation();
    const buffStatusEl = document.getElementById("buffStatus");
    const buffTimerEl = document.getElementById("buffTimer");
    if (!buffStatusEl || !buffTimerEl) return;

    if (!buffedLocation) {
      buffStatusEl.textContent = "⛔ไม่มีบัพ";
      buffTimerEl.textContent = "⌛";
      return;
    }

    buffStatusEl.textContent = `🔮ด่านที่บัพ: ${buffedLocation}`;
    const now = new Date();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();
    const cyclePosition = (minutes % 30) * 60 + seconds;
    const remainingSeconds = 15 * 60 - cyclePosition;

    if (remainingSeconds > 0) {
      const m = Math.floor(remainingSeconds / 60);
      const s = remainingSeconds % 60;
      buffTimerEl.textContent = `⏳${m}:${s.toString().padStart(2, "0")}`;
    } else {
      buffTimerEl.textContent = "-";
    }
  }

  setInterval(updateBuffStatus, 1000);
  updateBuffStatus();

let activeBuffCycle = null;
let activeBuffLocation = null;
let activeBuffType = null;

function updateEventBuff() {
  const buffLoc = getBuffedLocation();
  const now = new Date();
  const cycleKey = `${now.toDateString()}-${Math.floor(
    (now.getHours() * 60 + now.getMinutes()) / 30
  )}`;
  // reset
  for (const loc of allLocations) {
    rarityRates[loc] = { ...originalRarityRates[loc] };
  }
  if (buffLoc) {
    if (activeBuffCycle !== cycleKey || activeBuffLocation !== buffLoc) {
      activeBuffType = pickBuffType();
    }
    const chosen = activeBuffType || "normal";
    rarityRates[buffLoc] = { ...buffRateTypes[chosen] };
    if (activeBuffCycle !== cycleKey || activeBuffLocation !== buffLoc) {
      preGeneratedFishQueue = [];
      lastLocation = null;
      generatePreCachedFish(10);
    }
    activeBuffCycle = cycleKey;
    activeBuffLocation = buffLoc;
  } else {
    activeBuffCycle = null;
    activeBuffLocation = null;
    activeBuffType = null;
  }
}

updateEventBuff();
setInterval(updateEventBuff, 10000);


// สร้างปุ่ม Toggle กราฟิก
const graphicsBtn = document.createElement('div');
graphicsBtn.className = 'graphics-toggle-btn';
document.body.appendChild(graphicsBtn);

// โหลดค่ากราฟิกจาก localStorage หรือกำหนดเริ่มต้นเป็น 'high'
let graphicsMode = localStorage.getItem('graphicsMode') || 'high';
setGraphicsMode(graphicsMode);

// ฟังก์ชันเปลี่ยนโหมด
function setGraphicsMode(mode) {
    document.body.classList.remove('low-graphics', 'medium-graphics', 'high-graphics');

    if (mode === 'low') {
        document.body.classList.add('low-graphics');
        graphicsBtn.textContent = 'Graphics: ต';
    } else if (mode === 'medium') {
        document.body.classList.add('medium-graphics');
        graphicsBtn.textContent = 'Graphics: ก';
    } else {
        document.body.classList.add('high-graphics');
        graphicsBtn.textContent = 'Graphics: สู';
    }

    graphicsMode = mode;
    localStorage.setItem('graphicsMode', mode);
}

// เมื่อกดปุ่มให้เปลี่ยนโหมดวนไปเรื่อยๆ
graphicsBtn.addEventListener('click', () => {
    if (graphicsMode === 'low') {
        setGraphicsMode('medium');
    } else if (graphicsMode === 'medium') {
        setGraphicsMode('high');
    } else {
        setGraphicsMode('low');
    }
});
// === Initialization ===
const savedLocation = localStorage.getItem("lastLocation");
if (savedLocation) {
    currentLocation = savedLocation;
    const locationSelect = document.getElementById("location");
    if (locationSelect) {
        locationSelect.value = currentLocation;
    }
}
loadGameData();
updateMoneyUI();
updateStats();
updateInventory(recentCatches);

// Expose for non-module use
window.startFishing = startFishing;
window.tryCatchFish = tryCatchFish;
window.changeLocation = changeLocation;
window.openProfile = openProfile;
window.closeProfile = closeProfile;

window.getMoney = getMoney;



// Named exports (for module builds)
export {
  startFishing,
  tryCatchFish,
  changeLocation,
  openProfile,
  closeProfile,
  getBuffedLocation,
  isBuffActive,
  saveGameData,
  loadGameData
};
const rarityOrder = ["common", "rare", "epic", "legendary", "mythical", "secret", "cosmic"];
const rarityNames = {
  common: "common",
  rare: "rare",
  epic: "epic",
  legendary: "legendary",
  mythical: "mythical",
  secret: "secret",
  cosmic: "cosmic"
};

const fishInfoBtn = document.getElementById('fishInfoBtn');
if (fishInfoBtn) fishInfoBtn.addEventListener('click', () => {
  const popup = document.getElementById('fishInfoPopup');
  if (popup.style.display === 'block') {
    popup.style.display = 'none';
    return;
  }

  const fishList = getFishByLocation(currentLocation);
  const grouped = {};

  fishList.forEach(fish => {
    const r = fish.rarity || "common";
    if (!grouped[r]) grouped[r] = [];
    grouped[r].push(fish.name);
  });

  let html = `<h3>${currentLocation}</h3>`;
  rarityOrder.forEach(r => {
    if (grouped[r] && grouped[r].length) {
      html += `
  <div class="rarity-block ${r}">
    <div class="rarity-title">${rarityNames[r] || r}</div>
    <div class="rarity-list">
      ${grouped[r].map(name => `<span>${name}</span>`).join("")}
    </div>
  </div>
`;
    }
  });

  popup.innerHTML = html;
  popup.style.display = 'block';
});

// === ระบบโบนัสเวลา === //
function checkDailyBonusOnLogin() {
  const now = new Date();
  const bonusHours = [0,2,4,6,8,10,12,14,16,18,20,22];
  const bonusAmount = 500;

  // เวลาที่เปิดล่าสุด
  let lastCheck = localStorage.getItem("lastCheckTime");
  let lastDate = localStorage.getItem("lastCheckDate");

  const todayStr = now.toDateString();

  // ถ้าวันใหม่แล้ว ลบค่า lastCheck ไปเริ่มนับใหม่
  if (lastDate !== todayStr) {
    lastCheck = null;
    localStorage.setItem("lastCheckDate", todayStr);
  }

  // แปลงเวลาเป็นชั่วโมง (ถ้าเคยบันทึกไว้)
  let lastHour = lastCheck ? parseInt(lastCheck, 10) : -1;
  let missedRewards = 0;

  // ไล่ดูทุก bonusHour ที่ผ่านมา ตั้งแต่ lastHour จนถึงก่อนชั่วโมงปัจจุบัน (strictly less)
  bonusHours.forEach(h => {
    if (h > lastHour && h < now.getHours()) {
      missedRewards += bonusAmount;
    }
  });

  if (missedRewards > 0) {
    addMoney(missedRewards);
    alert(`🎁 คุณได้รับโบนัสสะสมย้อนหลัง ${missedRewards}G`);
  }

  // บันทึกชั่วโมงล่าสุดที่เข้ามา
  localStorage.setItem("lastCheckTime", now.getHours());
  localStorage.setItem("lastCheckDate", todayStr);
}

// เรียกตอนเปิดเกม (เช่นใน onload)
window.addEventListener("load", checkDailyBonusOnLogin);

// ระบบตรวจทุก 1 นาทีเพื่อรับโบนัสตรงเวลา
function checkDailyBonus() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const bonusHours = [0,2,4,6,8,10,12,14,16,18,20,22];
  const bonusAmount = 500;

  // ตรวจสอบว่าตอนนี้อยู่ในช่วงโบนัส (เช่น ชั่วโมง 10:00 - 10:59)
  if (bonusHours.includes(hours)) {
    const currentKey = `${hours} ${now.toDateString()}`;
    const lastClaimKey = localStorage.getItem("lastBonusTime");

    if (lastClaimKey !== currentKey) {
      addMoney(bonusAmount);
      alert(`🎁 ได้รับโบนัส ${bonusAmount}G ในช่วงเวลา ${hours}:00 - ${hours}:59`);
      localStorage.setItem("lastBonusTime", currentKey);
    }
  }
}

setInterval(checkDailyBonus, 60000);

// =============================
// 🎯 Tournament System
// =============================

// เควสของ Tournament
const tournamentQuests = [
  { id: 1, type: "catchRarity", rarity: "common", target: 150, rewardPoints: 90, desc: "จับปลาcommon 150 ตัว" },
  { id: 2, type: "catchRarity", rarity: "rare", target: 60, rewardPoints: 80, desc: "จับปลาrare 60 ตัว" },
  { id: 3, type: "catchLocation", location: "river", target: 100, rewardPoints: 110, desc: "จับปลาในแม่น้ำ 100 ตัว" },
  { id: 4, type: "catchStatus", status: "ทอง", target: 20,  rewardPoints: 125,  desc: "จับปลาสถานะทอง 20 ตัว"},
  { id: 5, type: "multi", conditions: [ 
    { field: "weight", op: ">=", value: 0.1 } ], 
    target: 50000, 
    sumWeight: true, 
    rewardPoints: 150, 
    desc: "จับปลาให้น้ำหนักรวม 50,000 กก."},
  { 
  id: 6,
  type: "multi",
  conditions: [
    { field: "rarity", op: "=", value: "rare" },
    { field: "status", op: "=", value: "ทอง" },
    { field: "weight", op: ">=", value: 0.1 }
  ],
  target: 1200,
  sumWeight: true,
  rewardPoints: 175,
  desc: "จับปลา rare ที่มีสถานะทองให้น้ำหนักรวม 1,200 กก."
  
},
{
  id: 7,
  type: "multiLocationRarity",
  rarity: "rare",
  targetPerLocation: 10,
  rewardPoints: 225,
  desc: "จับปลา rare ในแต่ละแมพอย่างน้อย 10 ตัว"
}
];

// ข้อมูลทัวร์นาเมนต์
let tournamentData = readStoredJson("tournamentData", {
  points: 0,
  quests: [],
  leaderboard: [],
  playerUserId: null,
  lastQuestReset: 0,
  lastTournamentReset: 0
});
tournamentData = {
  points: Number.isFinite(tournamentData?.points) ? tournamentData.points : 0,
  quests: Array.isArray(tournamentData?.quests) ? tournamentData.quests : [],
  leaderboard: Array.isArray(tournamentData?.leaderboard) ? tournamentData.leaderboard : [],
  playerUserId: typeof tournamentData?.playerUserId === "string" ? tournamentData.playerUserId : null,
  lastQuestReset: Number.isFinite(tournamentData?.lastQuestReset) ? tournamentData.lastQuestReset : 0,
  lastTournamentReset: Number.isFinite(tournamentData?.lastTournamentReset) ? tournamentData.lastTournamentReset : 0
};

// รีเควสทุก 24 ชม.
function resetTournamentQuests() {
  const now = new Date();
  const lastReset = new Date(tournamentData.lastQuestReset);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (lastReset < midnight || tournamentData.quests.length === 0) {
    // ✅ แจกแต้มตาม % ของเควสผู้เล่น (ที่ยังไม่เสร็จ)
    tournamentData.quests.forEach(q => {
      if (!q.completed && q.target > 0) {
        const percent = q.progress / q.target;
        if (percent > 0) {
          const partialPoints = Math.floor(q.rewardPoints * percent);
          if (partialPoints > 0) {
            tournamentData.points += partialPoints;
            console.log(`🏆 เควส ${q.desc} ทำได้ ${Math.floor(percent*100)}% -> ได้ ${partialPoints} คะแนน`);
          }
        }
      }
    });

    // ✅ รีเควสใหม่ของผู้เล่น
    tournamentData.quests = tournamentQuests.map(q => ({
      ...q,
      progress: 0,
      completed: false
    }));
    tournamentData.lastQuestReset = now.getTime();
    saveTournament();
  }
}
// คะแนน Tournament อยู่บนเซิร์ฟเวอร์และแชร์ให้ทุกบัญชีที่ล็อกอิน
function resetTournament() {
  return;
}


// อัปเดตความคืบหน้า Tournament Quest
function updateTournamentProgress(catchData) {
  tournamentData.quests.forEach(q => {
    if (q.completed) return;

    if (q.progress === undefined) q.progress = 0;
     
    if (q.type === "multiLocationRarity") {
      if (!q.locationProgress) q.locationProgress = {}; // เก็บ per map

      // ถ้า rarity ตรง
      if (catchData.rarity === q.rarity) {
        const loc = catchData.location;
        if (!q.locationProgress[loc]) q.locationProgress[loc] = 0;
q.locationProgress[loc] = Math.min(q.locationProgress[loc] + 1, q.targetPerLocation);

        // ✅ นับรวม progress (จำนวนแมพที่ครบเป้าแล้ว)
        let countComplete = 0;
        for (const locKey in q.locationProgress) {
          if (q.locationProgress[locKey] >= q.targetPerLocation) {
            countComplete++;
          }
        }
        q.progress = countComplete;
      }

      // ✅ ถ้าทำครบทุกแมพแล้ว
      const allLocations = Object.keys(rarityRates);
      if (q.progress >= allLocations.length) {
        q.completed = true;
        tournamentData.points += q.rewardPoints;
        alert(`🏆 คุณทำเควส "${q.desc}" สำเร็จ ได้ ${q.rewardPoints} คะแนน`);
      }
    }

    if (q.type === "catchRarity" && catchData.rarity === q.rarity) {
      q.progress++;
    }
    if (q.type === "catchLocation" && catchData.location === q.location) {
      q.progress++;
    }
    if (q.type === "catchStatus" && catchData.status === q.status) {
      q.progress++;
    }
    
    if (q.type === "multi") {
      const allConditionsMet = q.conditions.every(cond => {
        const actual = catchData[cond.field];
        if (cond.op === "=") return actual === cond.value;
        if (cond.op === ">=") return actual >= cond.value;
        if (cond.op === "<=") return actual <= cond.value;
        if (cond.op === ">") return actual > cond.value;
        if (cond.op === "<") return actual < cond.value;
        return false;
      });
      if (allConditionsMet) {
  if (q.sumWeight) {
    q.progress = parseFloat((q.progress + catchData.weight).toFixed(2)); // ✅ ปัดทศนิยม 2 ตำแหน่ง
  } else {
    q.progress++;
  }
}

    }

    if (q.progress >= q.target) {
      q.completed = true;
      tournamentData.points = (tournamentData.points || 0) + q.rewardPoints;
      alert(`🏆 คุณทำเควสทัวร์สำเร็จ! ได้ ${q.rewardPoints} คะแนน`);
    }
  });

  saveTournament();
  renderTournamentUI();
}

// บันทึกข้อมูล
function saveTournament() {
  localStorage.setItem("tournamentData", JSON.stringify(tournamentData));
  if (window.gameAuth?.syncTournament) {
    window.gameAuth.syncTournament({
      points: tournamentData.points,
      quests: tournamentData.quests
    });
  }
}

// Leaderboard รวมผู้เล่นจริงจากฐานข้อมูล
function getLeaderboard() {
  const currentUserId = tournamentData.playerUserId;
  const currentName = window.gameAuth?.profile?.username || "คุณ";
  const allPlayers = [
    { userId: currentUserId, name: currentName, points: tournamentData.points },
    ...tournamentData.leaderboard
      .filter(player => player.userId !== currentUserId)
      .map(player => ({
        userId: player.userId,
        name: player.username || player.name || "ผู้เล่น",
        points: Number.isFinite(player.points) ? player.points : 0
      }))
  ];
  return allPlayers.sort((a, b) => b.points - a.points);
}

// แสดงผล Tournament UI
function renderTournamentUI() {
  const questDiv = document.getElementById("tournamentQuests");
  if (!questDiv) return;

  questDiv.innerHTML = tournamentData.quests.map(q => {
    if (q.type === "multiLocationRarity") {
      let html = `<div>${q.desc}<br>`;
      const allLocations = Object.keys(rarityRates);
      allLocations.forEach(loc => {
        const done = q.locationProgress && q.locationProgress[loc] ? q.locationProgress[loc] : 0;
        html += `- ${loc}: ${done}/${q.targetPerLocation}<br>`;
      });
      html += `</div>`;
      return html;
    } else {
      return `
        <div>
          ${q.desc} : ${q.progress}/${q.target} 
          ${q.completed ? "✅" : ""}
        </div>
      `;
    }
  }).join("");

  const leaderboard = getLeaderboard();
  const lbDiv = document.getElementById("leaderboard");
  if (!lbDiv) return;
  const currentUserId = tournamentData.playerUserId;
  lbDiv.innerHTML = leaderboard.map(p => `
    <li class="${p.userId === currentUserId ? 'player' : ''}">
      ${p.name} - ${p.points} pts
    </li>
  `).join("");
}

// เปิด/ปิด Popup
function openTournament() {
  document.getElementById("tournamentPopup").classList.remove("hidden");
  renderTournamentUI();
  if (window.gameAuth?.apiFetch) {
    window.gameAuth.apiFetch("/api/tournament").then(data => {
      tournamentData.points = Number(data.player?.points) || 0;
      tournamentData.playerUserId = data.player?.userId || tournamentData.playerUserId;
      tournamentData.quests = Array.isArray(data.quests) ? data.quests : tournamentData.quests;
      tournamentData.leaderboard = Array.isArray(data.leaderboard) ? data.leaderboard : [];
      localStorage.setItem("tournamentData", JSON.stringify(tournamentData));
      renderTournamentUI();
    }).catch(error => console.warn("โหลด Leaderboard ไม่สำเร็จ:", error.message));
  }
}
function closeTournament() {
  document.getElementById("tournamentPopup").classList.add("hidden");
}

// รีเช็คทุกครั้งเข้าเกม
resetTournamentQuests();
resetTournament();
renderTournamentUI();

window.openTournament = openTournament;
window.closeTournament = closeTournament;
// ฟังก์ชันนับถอยหลัง
function updateTournamentTimers() {
  const now = new Date();

  // ==== Countdown รีเควส (รายวัน) ====
  const nextQuestReset = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  let diffQuest = nextQuestReset - now;

  if (diffQuest < 0) diffQuest = 0;
  const hq = Math.floor(diffQuest / 3600000);
  const mq = Math.floor((diffQuest % 3600000) / 60000);
  const sq = Math.floor((diffQuest % 60000) / 1000);
  document.getElementById("questTimer").textContent =
    `${hq.toString().padStart(2,"0")}:${mq.toString().padStart(2,"0")}:${sq.toString().padStart(2,"0")}`;

  // ==== Countdown รีซีซัน (ทุกวันจันทร์ 00:00 หลังวันอาทิตย์จบ) ====
  const day = now.getDay(); // 0=อาทิตย์, 1=จันทร์, ...6=เสาร์
  const daysUntilMonday = (8 - day) % 7;
  const nextSeasonReset = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilMonday
  );
  nextSeasonReset.setHours(0, 0, 0, 0);

  let diffSeason = nextSeasonReset - now;
  if (diffSeason < 0) diffSeason = 0;

  const ds = Math.floor(diffSeason / (1000 * 60 * 60 * 24));
  const hs = Math.floor((diffSeason % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const ms = Math.floor((diffSeason % (1000 * 60 * 60)) / (1000 * 60));
  const ss = Math.floor((diffSeason % (1000 * 60)) / 1000);

  document.getElementById("seasonTimer").textContent =
    `${ds} วัน ${hs.toString().padStart(2,"0")}:${ms.toString().padStart(2,"0")}:${ss.toString().padStart(2,"0")}`;
}

// เรียกซ้ำทุกวินาที
setInterval(updateTournamentTimers, 1000);
updateTournamentTimers();
setInterval(() => {
  resetTournament();
}, 60000); // เช็กทุก 1 นาที

// === ระบบเสกปลาเข้ากระเป๋า (ข้ามมินิเกม) ===
function spawnFishDirect(location = "default") {
  const selectedLocation = location === "default" ? currentLocation : location;
  const fish = getRandomFishWeighted(getFishByLocation(selectedLocation), selectedLocation);
  if (!fish) return null;

  const status = assignStatus();
  const baseWeight = generateWeight(fish.minWeight, fish.maxWeight);
  const weight = parseFloat((baseWeight * status.weightMultiplier).toFixed(2));
  const newFish = {
    name: fish.name,
    weight: weight,
    rarity: fish.rarity,
    status: status.name,
    location: selectedLocation,
    desc: "ได้มาจากการเสกตรงๆ (debug)"
  };

  inventory.push(newFish);
  recentCatches.unshift(newFish);
  if (recentCatches.length > 3) recentCatches.pop();
  totalCasts.value++;
  totalWeight.value += weight;
  if (!heaviestFish.value || weight > Number(heaviestFish.value.weight)) {
    heaviestFish.value = newFish;
  }
  if (!museum[newFish.name]) {
    museum[newFish.name] = { count: 0, heaviest: 0, lastCaught: null };
  }
  museum[newFish.name].count++;
  if (weight > museum[newFish.name].heaviest) {
    museum[newFish.name].heaviest = weight;
    museum[newFish.name].lastCaught = new Date().toISOString();
  }
  gainXP(Math.max(1, Math.floor(weight * 0.5)));
  saveGameData();
  updateStats();
  updateInventory(recentCatches);

  alert(`🎣 ได้ปลา ${newFish.name} (${newFish.rarity}) น้ำหนัก ${weight.toFixed(2)} kg เข้ากระเป๋าแล้ว!`);
  return newFish;
}

window.spawnFishDirect = spawnFishDirect;