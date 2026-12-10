
const rarityOrder = {
  common: 7,
  rare: 6,
  epic: 5,
  legendary: 4,
  mythical: 3,
  secret: 2,
  cosmic: 1
};

// รวมข้อมูลปลาเป็น Map ชื่อ → rarity
const fishRarityMap = {};
for (const area in fishData) {
  fishData[area].forEach(f => {
    fishRarityMap[f.name] = f.rarity;
  });
}

const gameData = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem("gameData") || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
})();
const money = Number.isFinite(gameData.money) ? gameData.money : 0;
const museum = gameData.museum || {};
const tbody = document.querySelector("#museumTable tbody");

// แปลงข้อมูลพิพิธภัณฑ์เป็น array พร้อม rarity
const fishList = Object.entries(museum).map(([name, data]) => ({
  name,
  count: Number.isFinite(data?.count) ? data.count : 0,
  heaviest: Number.isFinite(data?.heaviest) ? data.heaviest : 0,
  lastCaught: data.lastCaught,
  rarity: fishRarityMap[name] || "common"
}));

// เรียงตามความหายาก → น้ำหนักมาก → น้อย
fishList.sort((a, b) => {
  if (rarityOrder[a.rarity] !== rarityOrder[b.rarity]) {
    return rarityOrder[a.rarity] - rarityOrder[b.rarity];
  }
  return b.heaviest - a.heaviest;
});

function renderTable(list) {
  tbody.innerHTML = "";
  list.forEach(fish => {
    const row = document.createElement("tr");
    row.className = fish.rarity;
    [fish.name, fish.count, fish.heaviest.toFixed(2)].forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    });
    row.dataset.name = fish.name;
    row.dataset.weight = fish.heaviest.toFixed(2);
    row.dataset.date = fish.lastCaught || "";
    row.addEventListener("click", () => {
      if (!row.dataset.date) return;
      const dateObj = new Date(row.dataset.date);
      const dateStr = dateObj.toLocaleDateString("th-TH", { 
        year: "numeric", month: "long", day: "numeric", 
        hour: "2-digit", minute: "2-digit" 
      });
      alert(`ปลา: ${row.dataset.name}
น้ำหนักมากสุด: ${row.dataset.weight} กก.
จับได้เมื่อ: ${dateStr}`);
    });
    tbody.appendChild(row);
  });
}

function filterFish(rarity) {
  if (rarity === "all") {
    renderTable(fishList);
  } else {
    renderTable(fishList.filter(f => f.rarity === rarity));
  }
}

// แสดงทั้งหมดครั้งแรก
renderTable(fishList);

// export ฟังก์ชัน filterFish ไปใช้กับปุ่มใน HTML
window.filterFish = filterFish;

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

function updateMoneyUI() {
  document.getElementById("moneyAmount").textContent = money.toFixed(2);
}
updateMoneyUI();