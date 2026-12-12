// Base quotas are supplemented by one expedition species in each featured water.
// questIndex preserves the original 873-species quest IDs; new species append indices.
export const catalogLimits = Object.freeze({"common":10,"rare":10,"epic":10,"legendary":6,"mythical":4,"secret":3,"cosmic":2});
export const legacyFishCount = 873;
// Original species counts preserve aggregate rarity odds after the catalog trim.
export const legacyRarityCounts = {
  "river": {
    "common": 18,
    "rare": 14,
    "epic": 13,
    "legendary": 10,
    "mythical": 10,
    "secret": 10,
    "cosmic": 2
  },
  "sea": {
    "common": 17,
    "rare": 14,
    "epic": 14,
    "legendary": 9,
    "mythical": 9,
    "secret": 10,
    "cosmic": 2
  },
  "lava": {
    "common": 17,
    "rare": 14,
    "epic": 12,
    "legendary": 11,
    "mythical": 9,
    "secret": 10,
    "cosmic": 2
  },
  "candyland": {
    "common": 17,
    "rare": 13,
    "epic": 13,
    "legendary": 9,
    "mythical": 9,
    "secret": 10,
    "cosmic": 2
  },
  "deepsea": {
    "common": 12,
    "rare": 9,
    "epic": 6,
    "legendary": 4,
    "mythical": 4,
    "secret": 5,
    "cosmic": 2
  },
  "ancientsea": {
    "common": 13,
    "rare": 10,
    "epic": 10,
    "legendary": 9,
    "mythical": 9,
    "secret": 5,
    "cosmic": 2
  },
  "bonerealm": {
    "common": 13,
    "rare": 10,
    "epic": 10,
    "legendary": 9,
    "mythical": 9,
    "secret": 5,
    "cosmic": 2
  },
  "skyrealm": {
    "common": 15,
    "rare": 10,
    "epic": 10,
    "legendary": 8,
    "mythical": 8,
    "secret": 9,
    "cosmic": 2
  },
  "toxicmarsh": {
    "common": 13,
    "rare": 10,
    "epic": 10,
    "legendary": 8,
    "mythical": 8,
    "secret": 8,
    "cosmic": 2
  },
  "frostlake": {
    "common": 13,
    "rare": 10,
    "epic": 10,
    "legendary": 8,
    "mythical": 8,
    "secret": 8,
    "cosmic": 2
  },
  "mooncrater": {
    "common": 19,
    "rare": 17,
    "epic": 12,
    "legendary": 11,
    "mythical": 10,
    "secret": 9,
    "cosmic": 2
  },
  "clocktower": {
    "common": 20,
    "rare": 18,
    "epic": 12,
    "legendary": 10,
    "mythical": 12,
    "secret": 9,
    "cosmic": 2
  },
  "dreamgrove": {
    "common": 18,
    "rare": 12,
    "epic": 9,
    "legendary": 8,
    "mythical": 8,
    "secret": 15,
    "cosmic": 2
  }
};

export const fishData = {
  river: [
    // common
    { name: "ปลากระดี่", minWeight: 0.1, maxWeight: 1, rarity: "common", questIndex: 0 },
    { name: "ปลานิล", minWeight: 0.6, maxWeight: 1.8, rarity: "common", questIndex: 1 },
    { name: "ปลาช่อน", minWeight: 0.8, maxWeight: 2, rarity: "common", questIndex: 2 },
    { name: "ปลากระแห", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 3 },
    { name: "ปลาหมอไทย", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 4 },
    { name: "ปลาสลาด", minWeight: 0.7, maxWeight: 1.6, rarity: "common", questIndex: 5 },
    { name: "ปลาตะเพียน", minWeight: 0.2, maxWeight: 1, rarity: "common", questIndex: 6 },
    { name: "ปลาก้างพระร่วง", minWeight: 0.3, maxWeight: 0.9, rarity: "common", questIndex: 8 },
    { name: "ปลาหางนกยูงแม่น้ำ", minWeight: 0.1, maxWeight: 0.25, rarity: "common", questIndex: 9 },
    { name: "ปลาดุก", minWeight: 0.8, maxWeight: 2, rarity: "common", questIndex: 15 },

    // rare
    { name: "ปลากราย", minWeight: 2, maxWeight: 12, rarity: "rare", questIndex: 18 },
    { name: "ปลาเทวดาแม่น้ำ", minWeight: 3, maxWeight: 10, rarity: "rare", questIndex: 19 },
    { name: "ปลาเสือตอ", minWeight: 4, maxWeight: 14, rarity: "rare", questIndex: 20 },
    { name: "ปลาหางไหม้", minWeight: 6, maxWeight: 16, rarity: "rare", questIndex: 21 },
    { name: "ปลาดาบเงิน", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 22 },
    { name: "ปลาสิงโตน้ำจืด", minWeight: 5, maxWeight: 15, rarity: "rare", questIndex: 24 },
    { name: "ปลาบึกแม่น้ำ", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 26 },
    { name: "ปลาสะแงะ", minWeight: 3, maxWeight: 9, rarity: "rare", questIndex: 27 },
    { name: "ปลากระเบนลายเสือ", minWeight: 6, maxWeight: 15, rarity: "rare", questIndex: 29 },
    { name: "ปลามังกรดำ", minWeight: 5, maxWeight: 20, rarity: "rare", questIndex: 31 },

    // epic
    { name: "ปลาปักเป้าธารา", minWeight: 15, maxWeight: 40, rarity: "epic", questIndex: 32 },
    { name: "ปลาคริสตัลวารี", minWeight: 20, maxWeight: 55, rarity: "epic", questIndex: 33 },
    { name: "ปลามังกรน้ำจืด", minWeight: 25, maxWeight: 70, rarity: "epic", questIndex: 34 },
    { name: "ปลาปิรันย่าเรืองแสง", minWeight: 30, maxWeight: 85, rarity: "epic", questIndex: 35 },
    { name: "ปลาฟ้าอมร", minWeight: 30, maxWeight: 80, rarity: "epic", questIndex: 37 },
    { name: "ปลาวายุเทพ", minWeight: 32, maxWeight: 85, rarity: "epic", questIndex: 38 },
    { name: "ปลาไอศวรรย์", minWeight: 38, maxWeight: 88, rarity: "epic", questIndex: 40 },
    { name: "ปลาคำรณสายฟ้า", minWeight: 42, maxWeight: 95, rarity: "epic", questIndex: 41 },
    { name: "ปลาพยัคฆ์น้ำเงิน", minWeight: 28, maxWeight: 75, rarity: "epic", questIndex: 43 },
    { name: "ปลาไททันน้ำจืด", minWeight: 45, maxWeight: 100, rarity: "epic", questIndex: 44 },

    // legendary
    { name: "ปลาเทพธิดา", minWeight: 80, maxWeight: 180, rarity: "legendary", questIndex: 45 },
    { name: "ปลาฉลามน้ำจืด", minWeight: 120, maxWeight: 260, rarity: "legendary", questIndex: 46 },
    { name: "ปลาดาวดำ", minWeight: 160, maxWeight: 340, rarity: "legendary", questIndex: 47 },
    { name: "ปลามรกตแห่งแม่น้ำ", minWeight: 100, maxWeight: 500, rarity: "legendary", questIndex: 49 },
    { name: "ปลาเทพมรกต", minWeight: 190, maxWeight: 330, rarity: "legendary", questIndex: 52 },
    { name: "ปลานิลสวรรค์", minWeight: 160, maxWeight: 500, rarity: "legendary", questIndex: 54 },

    // mythical
    { name: "ปลาสายรุ้งอมตะ", minWeight: 400, maxWeight: 650, rarity: "mythical", questIndex: 55 },
    { name: "ปลาวิญญาณฟ้า", minWeight: 500, maxWeight: 850, rarity: "mythical", questIndex: 56 },
    { name: "ปลาครุฑารัตนะ", minWeight: 700, maxWeight: 1100, rarity: "mythical", questIndex: 60 },
    { name: "ปลาบรรพกาล", minWeight: 850, maxWeight: 1300, rarity: "mythical", questIndex: 64 },

    // secret
    { name: "ปลาแห่งต้นน้ำศักดิ์สิทธิ์", minWeight: 1200, maxWeight: 1700, rarity: "secret", questIndex: 65 },
    { name: "ปลาแห่งสัจธรรม", minWeight: 1400, maxWeight: 2000, rarity: "secret", questIndex: 66 },
    { name: "ปลาจักรพรรดิวารี", minWeight: 2700, maxWeight: 3000, rarity: "secret", questIndex: 74 },

    // cosmic
    { name: "จิตวิญญาณเทพเจ้าสายน้ำนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 75 },
    { name: "จิตวิญญาณแห่งสายน้ำนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 76 },
  ],
  sea: [
    // common
    { name: "ปลาทู", minWeight: 0.2, maxWeight: 0.8, rarity: "common", questIndex: 77 },
    { name: "ปลากะพง", minWeight: 0.8, maxWeight: 2, rarity: "common", questIndex: 78 },
    { name: "ปลาหมึกกล้วย", minWeight: 0.8, maxWeight: 1.6, rarity: "common", questIndex: 79 },
    { name: "ปลากะตัก", minWeight: 0.1, maxWeight: 0.3, rarity: "common", questIndex: 82 },
    { name: "ปลาหัวอ่อน", minWeight: 0.6, maxWeight: 1.4, rarity: "common", questIndex: 83 },
    { name: "ปลากะรัง", minWeight: 0.7, maxWeight: 1.5, rarity: "common", questIndex: 85 },
    { name: "ปลาปักเป้าเล็ก", minWeight: 0.3, maxWeight: 0.7, rarity: "common", questIndex: 87 },
    { name: "ปลาหมึกสายเล็ก", minWeight: 0.4, maxWeight: 1, rarity: "common", questIndex: 88 },
    { name: "ปลานกขุนทองทะเล", minWeight: 0.5, maxWeight: 1.3, rarity: "common", questIndex: 90 },
    { name: "ปลาขี้ตังเบ็ด", minWeight: 0.3, maxWeight: 0.9, rarity: "common", questIndex: 93 },

    // rare
    { name: "ปลาการ์ตูน", minWeight: 2, maxWeight: 6, rarity: "rare", questIndex: 94 },
    { name: "ปลากระเบนฟ้า", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 95 },
    { name: "ปลาสิงโตทะเล", minWeight: 4, maxWeight: 12, rarity: "rare", questIndex: 96 },
    { name: "ปลาไหลทะเล", minWeight: 8, maxWeight: 18, rarity: "rare", questIndex: 98 },
    { name: "ปลาปักเป้าสีสวย", minWeight: 5, maxWeight: 14, rarity: "rare", questIndex: 99 },
    { name: "ปลากระเบน", minWeight: 9, maxWeight: 20, rarity: "rare", questIndex: 101 },
    { name: "ปลาทรายทอง", minWeight: 6, maxWeight: 16, rarity: "rare", questIndex: 102 },
    { name: "ปลานกแก้วทะเล", minWeight: 3, maxWeight: 9, rarity: "rare", questIndex: 103 },
    { name: "ปลาดาวพิษ", minWeight: 6, maxWeight: 14, rarity: "rare", questIndex: 105 },
    { name: "หมึกพญานาค", minWeight: 10, maxWeight: 18, rarity: "rare", questIndex: 107 },

    // epic
    { name: "ปลาน้ำวนสีเงิน", minWeight: 25, maxWeight: 60, rarity: "epic", questIndex: 108 },
    { name: "ปลาหมึกกลืนแสง", minWeight: 35, maxWeight: 80, rarity: "epic", questIndex: 109 },
    { name: "ปลาหัวกะโหลก", minWeight: 40, maxWeight: 90, rarity: "epic", questIndex: 111 },
    { name: "ปลามังกรคลื่นเหล็ก", minWeight: 45, maxWeight: 100, rarity: "epic", questIndex: 112 },
    { name: "ปลาหมึกอำพัน", minWeight: 30, maxWeight: 70, rarity: "epic", questIndex: 114 },
    { name: "ปลาน้ำวน", minWeight: 20, maxWeight: 50, rarity: "epic", questIndex: 115 },
    { name: "ปลาคริสตัลน้ำลึก", minWeight: 35, maxWeight: 80, rarity: "epic", questIndex: 117 },
    { name: "ปลาฉลามขาวเล็ก", minWeight: 28, maxWeight: 65, rarity: "epic", questIndex: 118 },
    { name: "ปลาปีศาจ", minWeight: 40, maxWeight: 90, rarity: "epic", questIndex: 120 },
    { name: "ปลามังกรทะเล", minWeight: 45, maxWeight: 100, rarity: "epic", questIndex: 121 },

    // legendary
    { name: "ฉลามดำ", minWeight: 80, maxWeight: 200, rarity: "legendary", questIndex: 122 },
    { name: "ปลาวาฬจิ๋ว", minWeight: 180, maxWeight: 350, rarity: "legendary", questIndex: 124 },
    { name: "ปลากระเบนไฟฟ้า", minWeight: 250, maxWeight: 500, rarity: "legendary", questIndex: 125 },
    { name: "ปลาน้ำวนมรณะ", minWeight: 200, maxWeight: 350, rarity: "legendary", questIndex: 127 },
    { name: "ปลาปีศาจดำ", minWeight: 250, maxWeight: 420, rarity: "legendary", questIndex: 128 },
    { name: "ปลาราชันย์โลกันตร์", minWeight: 350, maxWeight: 500, rarity: "legendary", questIndex: 130 },

    // mythical
    { name: "ปลาน้ำเงินเรืองแสง", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 131 },
    { name: "ปลาเหมันต์", minWeight: 700, maxWeight: 1300, rarity: "mythical", questIndex: 134 },
    { name: "ปลามหาสมุทรครวญ", minWeight: 700, maxWeight: 1200, rarity: "mythical", questIndex: 136 },
    { name: "ปลาหมึกคำราม", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 139 },

    // secret
    { name: "คราเคนแห่งท้องทะเล", minWeight: 1200, maxWeight: 1700, rarity: "secret", questIndex: 140 },
    { name: "ราชาปลามหานที", minWeight: 2400, maxWeight: 2800, rarity: "secret", questIndex: 145 },
    { name: "ปลานาคาทะเลศักดิ์สิทธิ์", minWeight: 2800, maxWeight: 3000, rarity: "secret", questIndex: 149 },

    // cosmic
    { name: "เทพเจ้าแห่งคลื่นทะเล", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 150 },
    { name: "เทพเจ้าแห่งคลื่นมหาสมุทร", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 151 },
  ],
  lava: [
    // common
    { name: "ปลาหินลาวา", minWeight: 2, maxWeight: 2, rarity: "common", questIndex: 152 },
    { name: "ปลายักษ์แดง", minWeight: 1, maxWeight: 1.8, rarity: "common", questIndex: 153 },
    { name: "ปลาดาวไฟ", minWeight: 0.4, maxWeight: 1.2, rarity: "common", questIndex: 154 },
    { name: "ปลาลาวาหางเข็ม", minWeight: 0.3, maxWeight: 1, rarity: "common", questIndex: 155 },
    { name: "ปลาตะขาบเพลิง", minWeight: 0.8, maxWeight: 1.8, rarity: "common", questIndex: 157 },
    { name: "ปลาก้อนหินลุก", minWeight: 0.6, maxWeight: 1.5, rarity: "common", questIndex: 159 },
    { name: "ปลาหางเพลิงเล็ก", minWeight: 0.3, maxWeight: 0.9, rarity: "common", questIndex: 162 },
    { name: "ปลาหินภูเขาไฟ", minWeight: 2, maxWeight: 2, rarity: "common", questIndex: 164 },
    { name: "ปลากระเบนลาวา", minWeight: 0.8, maxWeight: 1.6, rarity: "common", questIndex: 166 },
    { name: "ปลาดาวร้อน", minWeight: 0.3, maxWeight: 0.9, rarity: "common", questIndex: 168 },

    // rare
    { name: "ปลาควันไฟ", minWeight: 2, maxWeight: 8, rarity: "rare", questIndex: 169 },
    { name: "ปลากลืนเปลว", minWeight: 4, maxWeight: 12, rarity: "rare", questIndex: 170 },
    { name: "ปลาหนามเพลิง", minWeight: 3, maxWeight: 10, rarity: "rare", questIndex: 172 },
    { name: "ปลาผีไฟใต้ธาร", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 173 },
    { name: "ปลาปิศาจเพลิง", minWeight: 7, maxWeight: 18, rarity: "rare", questIndex: 175 },
    { name: "ปลาหางเพลิงยักษ์", minWeight: 5, maxWeight: 14, rarity: "rare", questIndex: 176 },
    { name: "ปลาควันเดือด", minWeight: 4, maxWeight: 10, rarity: "rare", questIndex: 178 },
    { name: "ปลาหัวถ่าน", minWeight: 5, maxWeight: 12, rarity: "rare", questIndex: 179 },
    { name: "ปลามัจจุราชเพลิง", minWeight: 7, maxWeight: 18, rarity: "rare", questIndex: 181 },
    { name: "ปลาหมึกแมกม่า", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 182 },

    // epic
    { name: "ปลายักษ์ลาวา", minWeight: 35, maxWeight: 80, rarity: "epic", questIndex: 183 },
    { name: "ปลาวังวนไฟ", minWeight: 40, maxWeight: 85, rarity: "epic", questIndex: 184 },
    { name: "ปลาควันเพลิง", minWeight: 50, maxWeight: 95, rarity: "epic", questIndex: 185 },
    { name: "ปลาลาวาทมิฬ", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 187 },
    { name: "ปลาวาฬเพลิง", minWeight: 20, maxWeight: 50, rarity: "epic", questIndex: 188 },
    { name: "ปลามังกรลาวาเพลิง", minWeight: 30, maxWeight: 70, rarity: "epic", questIndex: 189 },
    { name: "ปลายักษ์แดงเพลิง", minWeight: 40, maxWeight: 80, rarity: "epic", questIndex: 190 },
    { name: "ปลาวายุเพลิง", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 192 },
    { name: "ปลาปีศาจไฟ", minWeight: 45, maxWeight: 85, rarity: "epic", questIndex: 193 },
    { name: "ปลาสายฟ้าร้อน", minWeight: 55, maxWeight: 95, rarity: "epic", questIndex: 194 },

    // legendary
    { name: "มังกรไฟ", minWeight: 80, maxWeight: 200, rarity: "legendary", questIndex: 195 },
    { name: "ปลายมทูตเพลิง", minWeight: 250, maxWeight: 400, rarity: "legendary", questIndex: 197 },
    { name: "ปลามังกรเพลิงยักษ์", minWeight: 180, maxWeight: 420, rarity: "legendary", questIndex: 199 },
    { name: "ปลาภูติไฟมรณะ", minWeight: 200, maxWeight: 400, rarity: "legendary", questIndex: 201 },
    { name: "ปลาสลาตันเพลิง", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 203 },
    { name: "ปลานกเพลิงบรรพกาล", minWeight: 400, maxWeight: 500, rarity: "legendary", questIndex: 205 },

    // mythical
    { name: "ปลานรกอมตะ", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 206 },
    { name: "ปลาจุติเพลิง", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 209 },
    { name: "ปลานิลเพลิงนิรันดร์", minWeight: 800, maxWeight: 1000, rarity: "mythical", questIndex: 211 },
    { name: "ปลาวิญญาณแมกม่า", minWeight: 1100, maxWeight: 1300, rarity: "mythical", questIndex: 214 },

    // secret
    { name: "ปลาภูตเพลิงนิรันดร์", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 215 },
    { name: "ปลากริชเพลิง", minWeight: 2800, maxWeight: 3000, rarity: "secret", questIndex: 220 },
    { name: "เทพเพลิงอมตะ", minWeight: 3000, maxWeight: 3000, rarity: "secret", questIndex: 224 },

    // cosmic
    { name: "ราชันย์เพลิงนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 225 },
    { name: "เพลิงจักรวาลอมตะ", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 226 },
  ],
  candyland: [
    // common
    { name: "ปลาเยลลี่", minWeight: 0.5, maxWeight: 1.5, rarity: "common", questIndex: 227 },
    { name: "ปลาทอฟฟี่", minWeight: 1.2, maxWeight: 2, rarity: "common", questIndex: 228 },
    { name: "ปลาบัตเตอร์ครีม", minWeight: 0.8, maxWeight: 1.8, rarity: "common", questIndex: 230 },
    { name: "ปลาลูกอมหมุน", minWeight: 0.4, maxWeight: 1.3, rarity: "common", questIndex: 231 },
    { name: "ปลาชิ้นเค้ก", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 232 },
    { name: "ปลาสตรอเบอร์รี่นม", minWeight: 0.5, maxWeight: 2, rarity: "common", questIndex: 234 },
    { name: "ปลาช็อกชิพ", minWeight: 0.6, maxWeight: 1.5, rarity: "common", questIndex: 237 },
    { name: "ปลาสปริงเคิล", minWeight: 0.2, maxWeight: 1, rarity: "common", questIndex: 239 },
    { name: "ปลาบราวนี่", minWeight: 0.7, maxWeight: 1.6, rarity: "common", questIndex: 241 },
    { name: "ปลาคัพเค้ก", minWeight: 1.8, maxWeight: 2, rarity: "common", questIndex: 243 },

    // rare
    { name: "ปลาสายไหม", minWeight: 2, maxWeight: 10, rarity: "rare", questIndex: 244 },
    { name: "ปลาเคลือบน้ำตาล", minWeight: 5, maxWeight: 15, rarity: "rare", questIndex: 245 },
    { name: "ปลาน้ำเชื่อมสายรุ้ง", minWeight: 8, maxWeight: 18, rarity: "rare", questIndex: 247 },
    { name: "ปลาลูกกวาดเปรี้ยว", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 248 },
    { name: "ปลาบราวนี่ช็อกโก", minWeight: 6, maxWeight: 16, rarity: "rare", questIndex: 249 },
    { name: "ปลามาการอง", minWeight: 5, maxWeight: 14, rarity: "rare", questIndex: 251 },
    { name: "ปลาสตรอเบอร์รี่ทาร์ต", minWeight: 5, maxWeight: 14, rarity: "rare", questIndex: 252 },
    { name: "ปลาฟองนมน้ำตาล", minWeight: 6, maxWeight: 15, rarity: "rare", questIndex: 253 },
    { name: "ปลาขนมปังไส้ครีม", minWeight: 8, maxWeight: 17, rarity: "rare", questIndex: 255 },
    { name: "ปลาซอฟต์เซอร์วิส", minWeight: 9, maxWeight: 18, rarity: "rare", questIndex: 256 },

    // epic
    { name: "ปลาน้ำผึ้งทอง", minWeight: 15, maxWeight: 35, rarity: "epic", questIndex: 257 },
    { name: "ปลาฟรุ๊ตเค้ก", minWeight: 25, maxWeight: 55, rarity: "epic", questIndex: 258 },
    { name: "ปลากัมมี่แบร์", minWeight: 40, maxWeight: 80, rarity: "epic", questIndex: 260 },
    { name: "ปลาดาร์กช็อกโก้", minWeight: 50, maxWeight: 100, rarity: "epic", questIndex: 261 },
    { name: "ปลาช็อกโก้คริสตัล", minWeight: 35, maxWeight: 75, rarity: "epic", questIndex: 262 },
    { name: "ปลาครีมสดเรืองแสง", minWeight: 45, maxWeight: 90, rarity: "epic", questIndex: 264 },
    { name: "ปลาฟองน้ำช็อกโก", minWeight: 50, maxWeight: 95, rarity: "epic", questIndex: 265 },
    { name: "ปลาคัพเค้กยักษ์", minWeight: 30, maxWeight: 65, rarity: "epic", questIndex: 266 },
    { name: "ปลาช็อกโกแลตไฟ", minWeight: 45, maxWeight: 85, rarity: "epic", questIndex: 268 },
    { name: "ปลาลูกกวาดสายรุ้ง", minWeight: 55, maxWeight: 100, rarity: "epic", questIndex: 269 },

    // legendary
    { name: "ปลาช็อกโกแลตเพลิง", minWeight: 80, maxWeight: 150, rarity: "legendary", questIndex: 270 },
    { name: "ปลาน้ำแข็งไอศกรีม", minWeight: 180, maxWeight: 350, rarity: "legendary", questIndex: 272 },
    { name: "ปลาซอสช็อกพ่นไฟ", minWeight: 250, maxWeight: 500, rarity: "legendary", questIndex: 273 },
    { name: "ปลาน้ำแข็งวานิลลา", minWeight: 150, maxWeight: 280, rarity: "legendary", questIndex: 275 },
    { name: "ปลาช็อกโกมาร", minWeight: 200, maxWeight: 350, rarity: "legendary", questIndex: 276 },
    { name: "ปลาราชาคัพเค้ก", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 278 },

    // mythical
    { name: "มังกรลูกกวาด", minWeight: 400, maxWeight: 600, rarity: "mythical", questIndex: 279 },
    { name: "ปลาวิญญาณน้ำผึ้ง", minWeight: 900, maxWeight: 1300, rarity: "mythical", questIndex: 282 },
    { name: "ปลาวิญญาณน้ำเชื่อม", minWeight: 700, maxWeight: 1050, rarity: "mythical", questIndex: 284 },
    { name: "ปลายูนิไอศครีม", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 287 },

    // secret
    { name: "ปลาช็อกโกแลตจักรวาล", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 288 },
    { name: "ปลาจักรวาลวานิลลา", minWeight: 1500, maxWeight: 2000, rarity: "secret", questIndex: 293 },
    { name: "ปลาน้ำหวานศักดิ์สิทธิ์", minWeight: 2400, maxWeight: 3000, rarity: "secret", questIndex: 297 },

    // cosmic
    { name: "ลูกกวาดอันเป็นนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 298 },
    { name: "จิตหวานอันเป็นนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 299 },
  ],
  deepsea: [
    // common
    { name: "ปลาตาเรืองแสง", minWeight: 2, maxWeight: 2, rarity: "common", questIndex: 300 },
    { name: "ปลาหมึกจิ๋วลึก", minWeight: 1, maxWeight: 1.8, rarity: "common", questIndex: 301 },
    { name: "ปลาหางพัดดำ", minWeight: 0.8, maxWeight: 1.5, rarity: "common", questIndex: 302 },
    { name: "ปลาตัวตะกั่ว", minWeight: 1, maxWeight: 1.8, rarity: "common", questIndex: 304 },
    { name: "ปลาหัวใส", minWeight: 0.9, maxWeight: 1.5, rarity: "common", questIndex: 305 },
    { name: "ปลาท่อมืด", minWeight: 0.4, maxWeight: 1.2, rarity: "common", questIndex: 306 },
    { name: "ปลาฟองดำ", minWeight: 0.6, maxWeight: 1.3, rarity: "common", questIndex: 307 },
    { name: "ปลาหมึกน้ำลึก", minWeight: 0.7, maxWeight: 1.4, rarity: "common", questIndex: 308 },
    { name: "ปลาปีกดำ", minWeight: 0.8, maxWeight: 1.6, rarity: "common", questIndex: 310 },
    { name: "ปลาฟองน้ำลึก", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 311 },

    // rare
    { name: "ปลากระเบนดำ", minWeight: 10, maxWeight: 18, rarity: "rare", questIndex: 312 },
    { name: "ปลาหินทะเลลึก", minWeight: 8, maxWeight: 16, rarity: "rare", questIndex: 313 },
    { name: "ปลาหางกิ่งกรด", minWeight: 6, maxWeight: 14, rarity: "rare", questIndex: 314 },
    { name: "ปลาหมวกเหล็ก", minWeight: 12, maxWeight: 20, rarity: "rare", questIndex: 315 },
    { name: "ปลาตาเดียว", minWeight: 2, maxWeight: 10, rarity: "rare", questIndex: 316 },
    { name: "ปลาปีศาจแห่งน้ำลึก", minWeight: 15, maxWeight: 20, rarity: "rare", questIndex: 317 },
    { name: "ปลาหมึกยักษ์ลึก", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 318 },
    { name: "ปลากระเบนไฟน้ำลึก", minWeight: 12, maxWeight: 20, rarity: "rare", questIndex: 319 },
    { name: "ปลามังกรน้ำลึก", minWeight: 18, maxWeight: 20, rarity: "rare", questIndex: 320 },
    { name: "ปลากระเบนเงาทะเลลึก", minWeight: 10, maxWeight: 18, rarity: "rare", questIndex: 873 },

    // epic
    { name: "ปลากระโหลกน้ำ", minWeight: 15, maxWeight: 40, rarity: "epic", questIndex: 321 },
    { name: "ฉลามนรกใต้สมุทร", minWeight: 30, maxWeight: 60, rarity: "epic", questIndex: 322 },
    { name: "ปลาตะขอเพลิง", minWeight: 45, maxWeight: 75, rarity: "epic", questIndex: 323 },
    { name: "ปลาไฟพลาสมา", minWeight: 60, maxWeight: 90, rarity: "epic", questIndex: 324 },
    { name: "ปลากระจกมืด", minWeight: 70, maxWeight: 100, rarity: "epic", questIndex: 325 },
    { name: "ปลามาการองสายฟ้า", minWeight: 30, maxWeight: 65, rarity: "epic", questIndex: 326 },
    { name: "ปลาฉลามรัตติกาลใต้สมุทร", minWeight: 30, maxWeight: 60, rarity: "epic", questIndex: 874 },
    { name: "ปลาตะขออัสนีใต้สมุทร", minWeight: 45, maxWeight: 75, rarity: "epic", questIndex: 875 },
    { name: "ปลาพลาสมาเงามืด", minWeight: 60, maxWeight: 90, rarity: "epic", questIndex: 876 },
    { name: "ปลากระจกอเวจี", minWeight: 70, maxWeight: 100, rarity: "epic", questIndex: 877 },

    // legendary
    { name: "ปลาหมึกยักษ์ทะเลลึก", minWeight: 80, maxWeight: 200, rarity: "legendary", questIndex: 327 },
    { name: "ปลาหัวใจมืด", minWeight: 150, maxWeight: 300, rarity: "legendary", questIndex: 328 },
    { name: "ฉลามดำสลาย", minWeight: 250, maxWeight: 400, rarity: "legendary", questIndex: 329 },
    { name: "ปลามิติทะเล", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 330 },
    { name: "ปลาหมึกยักษ์รัตติกาล", minWeight: 80, maxWeight: 200, rarity: "legendary", questIndex: 878 },
    { name: "ปลาแก่นมิติอเวจี", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 879 },

    // mythical
    { name: "ปลาวิญญาณใต้ทะเล", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 331 },
    { name: "ปลากระจกนิรันดร์", minWeight: 550, maxWeight: 850, rarity: "mythical", questIndex: 332 },
    { name: "ปลาน้ำวนดำ", minWeight: 700, maxWeight: 1100, rarity: "mythical", questIndex: 333 },
    { name: "ปลาคำสาปท้องลึก", minWeight: 900, maxWeight: 1300, rarity: "mythical", questIndex: 334 },

    // secret
    { name: "เทพเจ้าทะเลลึก", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 335 },
    { name: "ปลาหลุมดำ", minWeight: 1800, maxWeight: 2300, rarity: "secret", questIndex: 337 },
    { name: "ปลาทะเลแห่งจุดจบ", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 339 },

    // cosmic
    { name: "อสูรผู้ยิ่งใหญ่แห่งหลุมดำใต้สมุทร", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 340 },
    { name: "อสูรหลับแห่งหลุมดำใต้สมุทร", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 341 },
  ],
  ancientsea: [
    // common
    { name: "ปลาฟอสซิลหางพัด", minWeight: 0.1, maxWeight: 0.5, rarity: "common", questIndex: 342 },
    { name: "ปลากระดูกแร่", minWeight: 0.3, maxWeight: 0.8, rarity: "common", questIndex: 343 },
    { name: "ปลาปีกหิน", minWeight: 0.5, maxWeight: 1, rarity: "common", questIndex: 344 },
    { name: "ปลาก้างหินยุคต้น", minWeight: 0.7, maxWeight: 1.2, rarity: "common", questIndex: 345 },
    { name: "ปลาหินชีวภาพ", minWeight: 1, maxWeight: 1.6, rarity: "common", questIndex: 347 },
    { name: "ปลาวงศ์โบราณ", minWeight: 1.2, maxWeight: 1.9, rarity: "common", questIndex: 348 },
    { name: "ปลาก้างยุคหิน", minWeight: 0.4, maxWeight: 1, rarity: "common", questIndex: 350 },
    { name: "ปลาหินซากดึก", minWeight: 0.6, maxWeight: 1.3, rarity: "common", questIndex: 351 },
    { name: "ปลาหางหินดึก", minWeight: 0.8, maxWeight: 1.6, rarity: "common", questIndex: 353 },
    { name: "ปลากะโหลกโบราณ", minWeight: 0.9, maxWeight: 1.7, rarity: "common", questIndex: 354 },

    // rare
    { name: "ปลากระดูกโบราณ", minWeight: 10, maxWeight: 18, rarity: "rare", questIndex: 355 },
    { name: "ปลาหัวเหล็ก", minWeight: 8, maxWeight: 16, rarity: "rare", questIndex: 356 },
    { name: "ปลาหินผิวน้ำ", minWeight: 5, maxWeight: 12, rarity: "rare", questIndex: 357 },
    { name: "ปลาฟอสซิลยังมีชีวิต", minWeight: 12, maxWeight: 20, rarity: "rare", questIndex: 358 },
    { name: "ปลาครีบโบราณ", minWeight: 6, maxWeight: 14, rarity: "rare", questIndex: 359 },
    { name: "ปลาซากยักษ์", minWeight: 6, maxWeight: 14, rarity: "rare", questIndex: 360 },
    { name: "ปลาหนามแกรนิต", minWeight: 7, maxWeight: 16, rarity: "rare", questIndex: 361 },
    { name: "ปลาครีบแร่", minWeight: 9, maxWeight: 18, rarity: "rare", questIndex: 362 },
    { name: "ปลากระดูกวิญญาณ", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 363 },
    { name: "ปลาหัวหินเรืองแสง", minWeight: 11, maxWeight: 20, rarity: "rare", questIndex: 364 },

    // epic
    { name: "ปลาผีดึกดำบรรพ์", minWeight: 15, maxWeight: 40, rarity: "epic", questIndex: 365 },
    { name: "งูทะเลโบราณ", minWeight: 30, maxWeight: 60, rarity: "epic", questIndex: 366 },
    { name: "ปลาหุ้มเกราะหิน", minWeight: 40, maxWeight: 70, rarity: "epic", questIndex: 367 },
    { name: "ปลาวาฬยุคแรก", minWeight: 50, maxWeight: 85, rarity: "epic", questIndex: 368 },
    { name: "ปลาหนามกลายพันธุ์", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 369 },
    { name: "ปลากระเบนหินยุคโบราณ", minWeight: 35, maxWeight: 65, rarity: "epic", questIndex: 370 },
    { name: "ปลาผีแร่โบราณ", minWeight: 45, maxWeight: 80, rarity: "epic", questIndex: 371 },
    { name: "ปลามังกรหิน", minWeight: 55, maxWeight: 90, rarity: "epic", questIndex: 372 },
    { name: "ปลาเกราะดำยุคแรก", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 373 },
    { name: "ปลากะโหลกเรืองแสง", minWeight: 50, maxWeight: 95, rarity: "epic", questIndex: 374 },

    // legendary
    { name: "ฉลามหินอายุพันปี", minWeight: 80, maxWeight: 200, rarity: "legendary", questIndex: 375 },
    { name: "ปลามหายุคแรก", minWeight: 200, maxWeight: 400, rarity: "legendary", questIndex: 377 },
    { name: "สัตว์ทะเลยุคกำเนิด", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 378 },
    { name: "ปลาหัวภูผา", minWeight: 250, maxWeight: 450, rarity: "legendary", questIndex: 380 },
    { name: "อสูรทะเลฟอสซิล", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 381 },
    { name: "ปลาสูงสุดยุคอาร์คี", minWeight: 400, maxWeight: 500, rarity: "legendary", questIndex: 383 },

    // mythical
    { name: "อสูรโบราณใต้สมุทร", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 384 },
    { name: "เทพปลาฟอสซิล", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 387 },
    { name: "ปลาวิญญาณยุคแรก", minWeight: 800, maxWeight: 1100, rarity: "mythical", questIndex: 389 },
    { name: "จักรพรรดิเกล็ดแร่", minWeight: 1200, maxWeight: 1300, rarity: "mythical", questIndex: 392 },

    // secret
    { name: "ราชันย์แห่งคลื่นนิรันดร์", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 393 },
    { name: "ผู้เฝ้าประตูฟอสซิล", minWeight: 1800, maxWeight: 2300, rarity: "secret", questIndex: 395 },
    { name: "มารทะเลดึกดำบรรพ์", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 397 },

    // cosmic
    { name: "อาร์คแห่งก้นสมุทร", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 398 },
    { name: "อาร์คโบราณแห่งก้นสมุทร", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 399 },
  ],
  bonerealm: [
    // common
    { name: "ปลากระโหลก", minWeight: 0.5, maxWeight: 1.5, rarity: "common", questIndex: 400 },
    { name: "ปลาหนังกระดูก", minWeight: 0.4, maxWeight: 1.2, rarity: "common", questIndex: 401 },
    { name: "ปลาก้างสลาย", minWeight: 0.3, maxWeight: 1, rarity: "common", questIndex: 402 },
    { name: "ปลาซากเน่า", minWeight: 0.7, maxWeight: 1.9, rarity: "common", questIndex: 404 },
    { name: "ปลาผีจิ๋ว", minWeight: 0.1, maxWeight: 0.5, rarity: "common", questIndex: 405 },
    { name: "ปลาหัวกลวง", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 406 },
    { name: "ปลากระดูกฝุ่น", minWeight: 0.2, maxWeight: 0.8, rarity: "common", questIndex: 408 },
    { name: "ปลาวิญญาณเร่ร่อน", minWeight: 0.6, maxWeight: 1.4, rarity: "common", questIndex: 409 },
    { name: "ปลาดวงตาว่างเปล่า", minWeight: 0.9, maxWeight: 1.6, rarity: "common", questIndex: 411 },
    { name: "ปลาซากวิญญาณ", minWeight: 1, maxWeight: 1.8, rarity: "common", questIndex: 412 },

    // rare
    { name: "ปลากะโหลกเขี้ยว", minWeight: 5, maxWeight: 13, rarity: "rare", questIndex: 413 },
    { name: "ปลาน้ำตาวิญญาณ", minWeight: 7, maxWeight: 15, rarity: "rare", questIndex: 414 },
    { name: "ปลาผู้รับสังเวย", minWeight: 9, maxWeight: 17, rarity: "rare", questIndex: 415 },
    { name: "ปลาวงแหวนยมโลก", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 416 },
    { name: "ปลากระโหลกทมิฬ", minWeight: 8, maxWeight: 18, rarity: "rare", questIndex: 417 },
    { name: "ปลาวิญญาณ", minWeight: 2, maxWeight: 8, rarity: "rare", questIndex: 418 },
    { name: "ปลาสังเวยเงา", minWeight: 4, maxWeight: 12, rarity: "rare", questIndex: 419 },
    { name: "ปลาผูกคำสาป", minWeight: 6, maxWeight: 14, rarity: "rare", questIndex: 420 },
    { name: "ปลากะโหลกวิญญาณ", minWeight: 10, maxWeight: 18, rarity: "rare", questIndex: 421 },
    { name: "ปลาน้ำตาคนตาย", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 422 },

    // epic
    { name: "ปลานรกแตก", minWeight: 35, maxWeight: 65, rarity: "epic", questIndex: 423 },
    { name: "ปลาหลุมศพดำ", minWeight: 45, maxWeight: 80, rarity: "epic", questIndex: 424 },
    { name: "ปลาคำสาปพันปี", minWeight: 50, maxWeight: 90, rarity: "epic", questIndex: 425 },
    { name: "ปลาผีคลั่ง", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 426 },
    { name: "ปลาผู้ร้องไห้ในความมืด", minWeight: 55, maxWeight: 95, rarity: "epic", questIndex: 427 },
    { name: "ปลาผีเงา", minWeight: 15, maxWeight: 40, rarity: "epic", questIndex: 428 },
    { name: "ปลาหมอกคำสาป", minWeight: 30, maxWeight: 60, rarity: "epic", questIndex: 429 },
    { name: "ปลาชำระบาป", minWeight: 40, maxWeight: 70, rarity: "epic", questIndex: 430 },
    { name: "ปลาผู้หลงนรก", minWeight: 55, maxWeight: 85, rarity: "epic", questIndex: 431 },
    { name: "ปลากะโหลกสลัก", minWeight: 70, maxWeight: 100, rarity: "epic", questIndex: 432 },

    // legendary
    { name: "ปลามัจจุราช", minWeight: 80, maxWeight: 200, rarity: "legendary", questIndex: 433 },
    { name: "ปลานรกเร้นลับ", minWeight: 250, maxWeight: 400, rarity: "legendary", questIndex: 435 },
    { name: "ปลาผีเฝ้าสุสาน", minWeight: 350, maxWeight: 500, rarity: "legendary", questIndex: 436 },
    { name: "ปลาจิตไร้กาย", minWeight: 250, maxWeight: 450, rarity: "legendary", questIndex: 438 },
    { name: "ปลาดวงวิญญาณพันปี", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 439 },
    { name: "ปลานรกกลางคืน", minWeight: 400, maxWeight: 500, rarity: "legendary", questIndex: 441 },

    // mythical
    { name: "อสูรแห่งขอบยมโลก", minWeight: 700, maxWeight: 1000, rarity: "mythical", questIndex: 442 },
    { name: "ปลาผู้ปลุกคำสาป", minWeight: 1100, maxWeight: 1300, rarity: "mythical", questIndex: 445 },
    { name: "มังกรโครงกระดูก", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 447 },
    { name: "ปลานิรนามแห่งหลุมศพ", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 450 },

    // secret
    { name: "ปลาคำสาปนิรันดร์", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 451 },
    { name: "ปลาผู้ดูดกลืนวิญญาณ", minWeight: 1800, maxWeight: 2300, rarity: "secret", questIndex: 453 },
    { name: "ปลาวันสิ้นวิญญาณ", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 455 },

    // cosmic
    { name: "ราชันย์แห่งความตายชั่วนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 456 },
    { name: "เทพราชันย์แห่งความตาย", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 457 },
  ],
  skyrealm: [
    // common
    { name: "ปลาปีกลม", minWeight: 0.5, maxWeight: 1.5, rarity: "common", questIndex: 458 },
    { name: "ปลาขนนก", minWeight: 0.3, maxWeight: 1.2, rarity: "common", questIndex: 459 },
    { name: "ปลาลอยฟ้า", minWeight: 0.8, maxWeight: 1.8, rarity: "common", questIndex: 460 },
    { name: "ปลาฟองอากาศ", minWeight: 0.4, maxWeight: 1.3, rarity: "common", questIndex: 462 },
    { name: "ปลาวิ่งลม", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 463 },
    { name: "ปลาครามขนนุ่ม", minWeight: 0.9, maxWeight: 1.8, rarity: "common", questIndex: 465 },
    { name: "ปลาเงาฟ้า", minWeight: 0.4, maxWeight: 1, rarity: "common", questIndex: 467 },
    { name: "ปลาหยดเมฆ", minWeight: 0.3, maxWeight: 1.1, rarity: "common", questIndex: 469 },
    { name: "ปลาวิ้งค์อรุณ", minWeight: 0.6, maxWeight: 1.5, rarity: "common", questIndex: 470 },
    { name: "ปลาผีเสื้อเมฆา", minWeight: 0.8, maxWeight: 1.8, rarity: "common", questIndex: 472 },

    // rare
    { name: "ปลาคลื่นลม", minWeight: 2, maxWeight: 12, rarity: "rare", questIndex: 473 },
    { name: "ปลาสายหมอก", minWeight: 3, maxWeight: 15, rarity: "rare", questIndex: 474 },
    { name: "ปลานกฟ้า", minWeight: 5, maxWeight: 18, rarity: "rare", questIndex: 475 },
    { name: "ปลาปีกโปร่ง", minWeight: 6, maxWeight: 20, rarity: "rare", questIndex: 476 },
    { name: "ปลารุ้งท้องฟ้า", minWeight: 7, maxWeight: 20, rarity: "rare", questIndex: 477 },
    { name: "ปลารุ้งประกายฟ้า", minWeight: 4, maxWeight: 14, rarity: "rare", questIndex: 478 },
    { name: "ปลานภากระจ่าง", minWeight: 5, maxWeight: 16, rarity: "rare", questIndex: 479 },
    { name: "ปลาปีกแก้ว", minWeight: 6, maxWeight: 18, rarity: "rare", questIndex: 480 },
    { name: "ปลานกเงาน้ำเงิน", minWeight: 7, maxWeight: 19, rarity: "rare", questIndex: 481 },
    { name: "ปลาดาวตก", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 482 },

    // epic
    { name: "ปลาวายุสายรุ้ง", minWeight: 30, maxWeight: 65, rarity: "epic", questIndex: 483 },
    { name: "ปลานิมิตเงาเมฆ", minWeight: 35, maxWeight: 70, rarity: "epic", questIndex: 484 },
    { name: "ปลาบินทะลุเมฆา", minWeight: 45, maxWeight: 85, rarity: "epic", questIndex: 485 },
    { name: "ปลาฝนตกย้อนเวลา", minWeight: 50, maxWeight: 90, rarity: "epic", questIndex: 486 },
    { name: "ปลาสะพานรุ้ง", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 487 },
    { name: "ปลาสายฟ้า", minWeight: 15, maxWeight: 35, rarity: "epic", questIndex: 488 },
    { name: "ปลาพายุหมุน", minWeight: 25, maxWeight: 55, rarity: "epic", questIndex: 489 },
    { name: "ปลาระฆังเมฆา", minWeight: 30, maxWeight: 70, rarity: "epic", questIndex: 490 },
    { name: "ปลาฝนค้าง", minWeight: 35, maxWeight: 80, rarity: "epic", questIndex: 491 },
    { name: "ปลาสะท้อนฟ้า", minWeight: 40, maxWeight: 100, rarity: "epic", questIndex: 492 },

    // legendary
    { name: "ปลามายาอากาศ", minWeight: 80, maxWeight: 150, rarity: "legendary", questIndex: 493 },
    { name: "ปลาปีกเทพ", minWeight: 100, maxWeight: 200, rarity: "legendary", questIndex: 494 },
    { name: "ปลามณีเมฆ", minWeight: 200, maxWeight: 500, rarity: "legendary", questIndex: 496 },
    { name: "ปลานภาวิวัลย์", minWeight: 120, maxWeight: 250, rarity: "legendary", questIndex: 497 },
    { name: "ปลาพญาเมฆา", minWeight: 200, maxWeight: 450, rarity: "legendary", questIndex: 499 },
    { name: "ปลาคำสั่งแห่งสายลม", minWeight: 250, maxWeight: 500, rarity: "legendary", questIndex: 500 },

    // mythical
    { name: "พญานกฟ้า", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 501 },
    { name: "ปลาพายุทอง", minWeight: 600, maxWeight: 1100, rarity: "mythical", questIndex: 503 },
    { name: "ปลาราชันย์เมฆาขาว", minWeight: 600, maxWeight: 1000, rarity: "mythical", questIndex: 506 },
    { name: "ปลาสะท้อนแดนสวรรค์", minWeight: 900, maxWeight: 1300, rarity: "mythical", questIndex: 508 },

    // secret
    { name: "ผู้เฝ้าชั้นฟ้า", minWeight: 1300, maxWeight: 1700, rarity: "secret", questIndex: 509 },
    { name: "เทพเจ้าแห่งพายุ", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 513 },
    { name: "พระมหาปลาฟ้าอมตะ", minWeight: 2400, maxWeight: 3000, rarity: "secret", questIndex: 517 },

    // cosmic
    { name: "มหาเทพจักรวาลฟ้าสวรรค์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 518 },
    { name: "มหานกจักรวาลฟ้าสวรรค์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 519 },
  ],
  toxicmarsh: [
    // common
    { name: "ปลาตาเดียวติดพิษ", minWeight: 0.1, maxWeight: 1.5, rarity: "common", questIndex: 520 },
    { name: "ปลาหางพิษ", minWeight: 0.5, maxWeight: 2, rarity: "common", questIndex: 521 },
    { name: "ปลาตะกั่ว", minWeight: 0.2, maxWeight: 1.8, rarity: "common", questIndex: 522 },
    { name: "ปลาหนามพิษ", minWeight: 0.3, maxWeight: 1.5, rarity: "common", questIndex: 523 },
    { name: "ปลาหมอกพิษ", minWeight: 0.4, maxWeight: 2, rarity: "common", questIndex: 525 },
    { name: "ปลาช้ำพิษ", minWeight: 0.5, maxWeight: 2, rarity: "common", questIndex: 526 },
    { name: "ปลาหางน้ำหนืด", minWeight: 0.4, maxWeight: 1.6, rarity: "common", questIndex: 528 },
    { name: "ปลาตุ่มหนอง", minWeight: 0.3, maxWeight: 1.5, rarity: "common", questIndex: 529 },
    { name: "ปลาควันพิษ", minWeight: 0.5, maxWeight: 1.8, rarity: "common", questIndex: 531 },
    { name: "ปลาฟองเน่า", minWeight: 0.3, maxWeight: 1.4, rarity: "common", questIndex: 532 },

    // rare
    { name: "ปลาหางมากพิษ", minWeight: 2, maxWeight: 15, rarity: "rare", questIndex: 533 },
    { name: "ปลากระตุ้นพิษ", minWeight: 5, maxWeight: 18, rarity: "rare", questIndex: 534 },
    { name: "ปลาสูงพิษ", minWeight: 6, maxWeight: 20, rarity: "rare", questIndex: 535 },
    { name: "ปลาพิษลมหายใจ", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 536 },
    { name: "ปลาหมาป่าเสียชีวิต", minWeight: 12, maxWeight: 20, rarity: "rare", questIndex: 537 },
    { name: "ปลาหนามมรณะ", minWeight: 3, maxWeight: 15, rarity: "rare", questIndex: 538 },
    { name: "ปลาพิษเขียวเรืองแสง", minWeight: 5, maxWeight: 17, rarity: "rare", questIndex: 539 },
    { name: "ปลาควันพิษเข้มข้น", minWeight: 6, maxWeight: 19, rarity: "rare", questIndex: 540 },
    { name: "ปลาต้นกำเนิดสารพิษ", minWeight: 7, maxWeight: 20, rarity: "rare", questIndex: 541 },
    { name: "ปลาหนองร้าย", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 542 },

    // epic
    { name: "ปลากลไกพิษ", minWeight: 35, maxWeight: 70, rarity: "epic", questIndex: 543 },
    { name: "ปลาหมุนพิษ", minWeight: 40, maxWeight: 80, rarity: "epic", questIndex: 544 },
    { name: "ปลาละลายพิษ", minWeight: 50, maxWeight: 90, rarity: "epic", questIndex: 545 },
    { name: "ปลาพิษป่ารกร้าง", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 546 },
    { name: "ปลาสะสมพิษ", minWeight: 65, maxWeight: 100, rarity: "epic", questIndex: 547 },
    { name: "ปลาเรืองแสง", minWeight: 20, maxWeight: 50, rarity: "epic", questIndex: 548 },
    { name: "ปลาพิษสายฟ้า", minWeight: 30, maxWeight: 100, rarity: "epic", questIndex: 549 },
    { name: "ปลามีพลังพิษ", minWeight: 50, maxWeight: 100, rarity: "epic", questIndex: 550 },
    { name: "ปลาโลหะพิษ", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 551 },
    { name: "ปลาสารพิษ", minWeight: 70, maxWeight: 100, rarity: "epic", questIndex: 552 },

    // legendary
    { name: "งูน้ำมีพิษ", minWeight: 80, maxWeight: 120, rarity: "legendary", questIndex: 553 },
    { name: "ปลาผีพิษ", minWeight: 80, maxWeight: 250, rarity: "legendary", questIndex: 554 },
    { name: "ปลาผสมพิษ", minWeight: 120, maxWeight: 350, rarity: "legendary", questIndex: 556 },
    { name: "ปลาเงามรณะ", minWeight: 100, maxWeight: 250, rarity: "legendary", questIndex: 557 },
    { name: "ปลาวิญญาณสารพิษ", minWeight: 200, maxWeight: 350, rarity: "legendary", questIndex: 559 },
    { name: "ปลาพิษย่อยสลาย", minWeight: 250, maxWeight: 400, rarity: "legendary", questIndex: 560 },

    // mythical
    { name: "อสูรโคลนพิษ", minWeight: 400, maxWeight: 500, rarity: "mythical", questIndex: 561 },
    { name: "ปลาบางพิษลึก", minWeight: 400, maxWeight: 800, rarity: "mythical", questIndex: 563 },
    { name: "จ้าวพิษหมอกดำ", minWeight: 700, maxWeight: 1000, rarity: "mythical", questIndex: 566 },
    { name: "ปลาวิญญาณพิษลึก", minWeight: 900, maxWeight: 1300, rarity: "mythical", questIndex: 568 },

    // secret
    { name: "เจ้าแห่งพิษนิรันดร์", minWeight: 1200, maxWeight: 1300, rarity: "secret", questIndex: 569 },
    { name: "ผู้ปล่อยพิษแห่งบึง", minWeight: 1400, maxWeight: 1800, rarity: "secret", questIndex: 573 },
    { name: "บรรพชนสารพิษ", minWeight: 2300, maxWeight: 2800, rarity: "secret", questIndex: 576 },

    // cosmic
    { name: "วิญญาณพิษจักรวาล", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 577 },
    { name: "อสูรสารพิษนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 578 },
  ],
  frostlake: [
    // common
    { name: "ปลาน้ำแข็ง", minWeight: 0.1, maxWeight: 1, rarity: "common", questIndex: 579 },
    { name: "ปลาหิมะ", minWeight: 0.2, maxWeight: 1.5, rarity: "common", questIndex: 580 },
    { name: "ปลาผิวแข็ง", minWeight: 0.3, maxWeight: 1.8, rarity: "common", questIndex: 581 },
    { name: "ปลาน้ำแข็งจิ๋ว", minWeight: 0.2, maxWeight: 0.8, rarity: "common", questIndex: 583 },
    { name: "ปลาหิมะประกาย", minWeight: 0.4, maxWeight: 1.2, rarity: "common", questIndex: 584 },
    { name: "ปลาฝนหิมะ", minWeight: 0.3, maxWeight: 1, rarity: "common", questIndex: 586 },
    { name: "ปลาคลื่นน้ำแข็ง", minWeight: 0.4, maxWeight: 1.6, rarity: "common", questIndex: 587 },
    { name: "ปลาน้ำแข็งใส", minWeight: 0.2, maxWeight: 1.3, rarity: "common", questIndex: 589 },
    { name: "ปลาน้ำเย็นเฉียบ", minWeight: 0.5, maxWeight: 1.9, rarity: "common", questIndex: 590 },
    { name: "ปลาน้ำแข็งสีคราม", minWeight: 0.3, maxWeight: 1.6, rarity: "common", questIndex: 591 },

    // rare
    { name: "ปลาคริสตัล", minWeight: 2, maxWeight: 10, rarity: "rare", questIndex: 592 },
    { name: "ปลาหิมะพายุ", minWeight: 5, maxWeight: 15, rarity: "rare", questIndex: 593 },
    { name: "ปลาน้ำแข็งขั้วโลกใต้", minWeight: 6, maxWeight: 18, rarity: "rare", questIndex: 594 },
    { name: "ปลาหิมะสายฟ้า", minWeight: 8, maxWeight: 20, rarity: "rare", questIndex: 595 },
    { name: "ปลาทะเลน้ำแข็ง", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 596 },
    { name: "ปลาน้ำแข็งจันทรา", minWeight: 6, maxWeight: 18, rarity: "rare", questIndex: 597 },
    { name: "ปลาผงหิมะเก่า", minWeight: 5, maxWeight: 17, rarity: "rare", questIndex: 598 },
    { name: "ปลาน้ำแข็งส่องแสง", minWeight: 7, maxWeight: 20, rarity: "rare", questIndex: 599 },
    { name: "ปลาน้ำแข็งเหนือแสง", minWeight: 9, maxWeight: 20, rarity: "rare", questIndex: 600 },
    { name: "ปลาหิมะโปร่งแสง", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 601 },

    // epic
    { name: "ปลาหิมะพายุน้ำแข็ง", minWeight: 15, maxWeight: 30, rarity: "epic", questIndex: 602 },
    { name: "ปลาวายุหนาว", minWeight: 25, maxWeight: 60, rarity: "epic", questIndex: 603 },
    { name: "ปลาพายุหิมะ", minWeight: 30, maxWeight: 60, rarity: "epic", questIndex: 604 },
    { name: "ปลาหิมะนิล", minWeight: 40, maxWeight: 80, rarity: "epic", questIndex: 605 },
    { name: "ปลาภูเขาน้ำแข็ง", minWeight: 50, maxWeight: 90, rarity: "epic", questIndex: 606 },
    { name: "ปลาพายุเงาน้ำแข็ง", minWeight: 35, maxWeight: 75, rarity: "epic", questIndex: 607 },
    { name: "ปลาหิมะอัสนี", minWeight: 40, maxWeight: 85, rarity: "epic", questIndex: 608 },
    { name: "ปลาวายุคราม", minWeight: 45, maxWeight: 90, rarity: "epic", questIndex: 609 },
    { name: "ปลาภูติหิมะ", minWeight: 55, maxWeight: 100, rarity: "epic", questIndex: 610 },
    { name: "ปลาน้ำแข็งดำ", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 611 },

    // legendary
    { name: "ปลามรสุมหิมะ", minWeight: 100, maxWeight: 220, rarity: "legendary", questIndex: 612 },
    { name: "ปลาน้ำแข็งสลายกาล", minWeight: 130, maxWeight: 280, rarity: "legendary", questIndex: 613 },
    { name: "ปลาภูตหิมะลับแล", minWeight: 200, maxWeight: 400, rarity: "legendary", questIndex: 615 },
    { name: "ปลาวายุหนาวเหน็บ", minWeight: 80, maxWeight: 150, rarity: "legendary", questIndex: 616 },
    { name: "ปลาน้ำแข็งยักษ์", minWeight: 150, maxWeight: 300, rarity: "legendary", questIndex: 618 },
    { name: "ปลาหมอกหิมะ", minWeight: 200, maxWeight: 400, rarity: "legendary", questIndex: 619 },

    // mythical
    { name: "มังกรน้ำแข็ง", minWeight: 400, maxWeight: 600, rarity: "mythical", questIndex: 620 },
    { name: "ปลาหิมะแห่งภูเขา", minWeight: 800, maxWeight: 1000, rarity: "mythical", questIndex: 622 },
    { name: "ปลาหิมะเรืองเวทย์", minWeight: 700, maxWeight: 1000, rarity: "mythical", questIndex: 625 },
    { name: "ปลาพายุน้ำแข็งอมตะ", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 627 },

    // secret
    { name: "เจ้าน้ำแข็งแห่งเงานิ่ง", minWeight: 1600, maxWeight: 2100, rarity: "secret", questIndex: 628 },
    { name: "ราชันย์แห่งน้ำแข็ง", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 632 },
    { name: "มังกรน้ำแข็งอมตะ", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 635 },

    // cosmic
    { name: "มหานทีน้ำแข็งนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 636 },
    { name: "มหามังกรน้ำแข็งแห่งกาลนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 637 },
  ],
  mooncrater: [
    // common
    { name: "ปลาหางจันทร์", minWeight: 0.9, maxWeight: 1.6, rarity: "common", questIndex: 638 },
    { name: "ปลาจิ๋วดวงจันทร์", minWeight: 0.1, maxWeight: 0.3, rarity: "common", questIndex: 639 },
    { name: "ปลาจันทราน้อย", minWeight: 0.7, maxWeight: 1.2, rarity: "common", questIndex: 642 },
    { name: "ปลาคลื่นดวงจันทร์", minWeight: 1.2, maxWeight: 1.7, rarity: "common", questIndex: 644 },
    { name: "ปลาดาวจาง", minWeight: 0.2, maxWeight: 0.6, rarity: "common", questIndex: 647 },
    { name: "ปลาคราบดวงจันทร์", minWeight: 0.5, maxWeight: 1, rarity: "common", questIndex: 649 },
    { name: "ปลาวงโคจรเล็ก", minWeight: 0.6, maxWeight: 1.3, rarity: "common", questIndex: 650 },
    { name: "ปลาหยดแสงจันทร์", minWeight: 0.7, maxWeight: 1.4, rarity: "common", questIndex: 651 },
    { name: "ปลาดาวโคจร", minWeight: 1.2, maxWeight: 1.9, rarity: "common", questIndex: 654 },
    { name: "ปลาจักรวาลขนาดเล็ก", minWeight: 1.1, maxWeight: 2, rarity: "common", questIndex: 656 },

    // rare
    { name: "ปลาระยิบดารา", minWeight: 2, maxWeight: 6, rarity: "rare", questIndex: 657 },
    { name: "ปลาหลุมอุกกาบาต", minWeight: 5, maxWeight: 10, rarity: "rare", questIndex: 659 },
    { name: "ปลาจันทราเรืองรอง", minWeight: 7, maxWeight: 15, rarity: "rare", questIndex: 661 },
    { name: "ปลาคลื่นแม่เหล็ก", minWeight: 9, maxWeight: 16, rarity: "rare", questIndex: 662 },
    { name: "ปลาร่องรอยดารา", minWeight: 12, maxWeight: 19, rarity: "rare", questIndex: 664 },
    { name: "ปลาจักรวาลหมุนวน", minWeight: 15, maxWeight: 20, rarity: "rare", questIndex: 666 },
    { name: "ปลาดาวเล็ก", minWeight: 5, maxWeight: 8, rarity: "rare", questIndex: 668 },
    { name: "ปลาจักรวาลเล็ก", minWeight: 8, maxWeight: 12, rarity: "rare", questIndex: 669 },
    { name: "ปลากระแสพลาสม่า", minWeight: 15, maxWeight: 18, rarity: "rare", questIndex: 671 },
    { name: "ปลาดาวหาง", minWeight: 19, maxWeight: 20, rarity: "rare", questIndex: 673 },

    // epic
    { name: "ปลาดาวห่วงจักรวาล", minWeight: 20, maxWeight: 50, rarity: "epic", questIndex: 674 },
    { name: "ปลาพลาสม่าดวงจันทร์", minWeight: 25, maxWeight: 60, rarity: "epic", questIndex: 675 },
    { name: "ปลากระจายแสง", minWeight: 30, maxWeight: 70, rarity: "epic", questIndex: 676 },
    { name: "ปลาสะท้อนแสงจันทร์", minWeight: 40, maxWeight: 90, rarity: "epic", questIndex: 678 },
    { name: "ปลาดาวเรืองพลัง", minWeight: 45, maxWeight: 95, rarity: "epic", questIndex: 679 },
    { name: "ปลาจันทราไฟฟ้า", minWeight: 50, maxWeight: 100, rarity: "epic", questIndex: 680 },
    { name: "ปลาวงแหวน", minWeight: 15, maxWeight: 40, rarity: "epic", questIndex: 681 },
    { name: "ปลาหมื่นดาว", minWeight: 55, maxWeight: 75, rarity: "epic", questIndex: 683 },
    { name: "ปลาดาวมฤตยู", minWeight: 70, maxWeight: 90, rarity: "epic", questIndex: 684 },
    { name: "ปลาผสมพลาสม่า", minWeight: 85, maxWeight: 100, rarity: "epic", questIndex: 685 },

    // legendary
    { name: "ปลาดาวนิรันดร์", minWeight: 100, maxWeight: 200, rarity: "legendary", questIndex: 686 },
    { name: "ปลานักบุกเบิกดวงจันทร์", minWeight: 180, maxWeight: 300, rarity: "legendary", questIndex: 688 },
    { name: "ปลาราชันย์จักรวาล", minWeight: 250, maxWeight: 400, rarity: "legendary", questIndex: 690 },
    { name: "ปลาปริศนาพลาสม่า", minWeight: 350, maxWeight: 500, rarity: "legendary", questIndex: 692 },
    { name: "อสูรแห่งดวงจันทร์", minWeight: 180, maxWeight: 350, rarity: "legendary", questIndex: 694 },
    { name: "ปลาพลาสม่าพลังจักรวาล", minWeight: 400, maxWeight: 500, rarity: "legendary", questIndex: 696 },

    // mythical
    { name: "อสูรแห่งอวกาศ", minWeight: 400, maxWeight: 700, rarity: "mythical", questIndex: 697 },
    { name: "ปลาจักรวาลอสูร", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 700 },
    { name: "ปลามหาวงแหวน", minWeight: 600, maxWeight: 900, rarity: "mythical", questIndex: 703 },
    { name: "ปลาสถิตอวกาศ", minWeight: 1000, maxWeight: 1300, rarity: "mythical", questIndex: 706 },

    // secret
    { name: "ผู้พิทักษ์ดวงจันทร์", minWeight: 1200, maxWeight: 1800, rarity: "secret", questIndex: 707 },
    { name: "อสูรจักรวาลนิรันดร์", minWeight: 1400, maxWeight: 1800, rarity: "secret", questIndex: 711 },
    { name: "จิตดวงจันทร์มืด", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 715 },

    // cosmic
    { name: "แก่นจักรวาลจันทรา", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 716 },
    { name: "จิตจักรวาลแห่งดวงจันทร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 717 },
  ],
  clocktower: [
    // common
    { name: "ปลากลไก", minWeight: 0.1, maxWeight: 0.3, rarity: "common", questIndex: 718 },
    { name: "ปลานาฬิกาทราย", minWeight: 0.2, maxWeight: 0.5, rarity: "common", questIndex: 719 },
    { name: "ปลารูปแบบเกียร์", minWeight: 0.3, maxWeight: 0.7, rarity: "common", questIndex: 720 },
    { name: "ปลานาฬิกาผลาญเวลา", minWeight: 1, maxWeight: 2, rarity: "common", questIndex: 723 },
    { name: "ปลาตัวจับเวลา", minWeight: 0.6, maxWeight: 1.2, rarity: "common", questIndex: 725 },
    { name: "ปลาฟันเฟืองสนิม", minWeight: 0.2, maxWeight: 0.6, rarity: "common", questIndex: 728 },
    { name: "ปลากระดิ่งนาฬิกา", minWeight: 0.4, maxWeight: 0.9, rarity: "common", questIndex: 730 },
    { name: "ปลาสะสมเวลา", minWeight: 0.6, maxWeight: 1.3, rarity: "common", questIndex: 732 },
    { name: "ปลาหมุนเกียร์เล็ก", minWeight: 0.9, maxWeight: 1.6, rarity: "common", questIndex: 734 },
    { name: "ปลานาทีสุดท้าย", minWeight: 1.1, maxWeight: 2, rarity: "common", questIndex: 737 },

    // rare
    { name: "ปลาฟันเฟืองเรืองแสง", minWeight: 3, maxWeight: 6, rarity: "rare", questIndex: 738 },
    { name: "ปลานาฬิกาเร่งรีบ", minWeight: 6, maxWeight: 12, rarity: "rare", questIndex: 740 },
    { name: "ปลาตัวจับเวลาเร่ง", minWeight: 8, maxWeight: 16, rarity: "rare", questIndex: 742 },
    { name: "ปลาน็อตหมุนไว", minWeight: 9, maxWeight: 15, rarity: "rare", questIndex: 744 },
    { name: "ปลาหมุนจักรเวลา", minWeight: 12, maxWeight: 20, rarity: "rare", questIndex: 746 },
    { name: "ปลาเกียร์ทอง", minWeight: 2, maxWeight: 5, rarity: "rare", questIndex: 747 },
    { name: "ปลากลไกลอย", minWeight: 6, maxWeight: 12, rarity: "rare", questIndex: 749 },
    { name: "ปลาวินาทีเดิน", minWeight: 10, maxWeight: 20, rarity: "rare", questIndex: 751 },
    { name: "ปลากลไกแห่งชั่วโมง", minWeight: 7, maxWeight: 15, rarity: "rare", questIndex: 753 },
    { name: "ปลาตัวจับเวลาโบราณ", minWeight: 8, maxWeight: 18, rarity: "rare", questIndex: 755 },

    // epic
    { name: "ปลากระแสเวลา", minWeight: 18, maxWeight: 45, rarity: "epic", questIndex: 756 },
    { name: "ปลานาฬิกาผันผวน", minWeight: 30, maxWeight: 55, rarity: "epic", questIndex: 757 },
    { name: "ปลาลูปเวลา", minWeight: 35, maxWeight: 60, rarity: "epic", questIndex: 758 },
    { name: "ปลากลไกซ้อนซ่อน", minWeight: 50, maxWeight: 80, rarity: "epic", questIndex: 760 },
    { name: "ปลาหลอกเวลา", minWeight: 65, maxWeight: 90, rarity: "epic", questIndex: 761 },
    { name: "ปลากลไกเร่งกาล", minWeight: 70, maxWeight: 100, rarity: "epic", questIndex: 762 },
    { name: "ปลาเวลา", minWeight: 15, maxWeight: 35, rarity: "epic", questIndex: 763 },
    { name: "ปลาหมายเวลา", minWeight: 45, maxWeight: 65, rarity: "epic", questIndex: 765 },
    { name: "ปลากลไกย้อนกาล", minWeight: 60, maxWeight: 80, rarity: "epic", questIndex: 766 },
    { name: "ปลาหมุนเวลา", minWeight: 75, maxWeight: 100, rarity: "epic", questIndex: 767 },

    // legendary
    { name: "ปลาวงล้อกาลนิรันดร์", minWeight: 100, maxWeight: 200, rarity: "legendary", questIndex: 768 },
    { name: "ปลาวงจรเวลา", minWeight: 180, maxWeight: 300, rarity: "legendary", questIndex: 770 },
    { name: "ปลาสะสมวินาที", minWeight: 270, maxWeight: 400, rarity: "legendary", questIndex: 772 },
    { name: "ปลาควบคุมมิติ", minWeight: 300, maxWeight: 500, rarity: "legendary", questIndex: 773 },
    { name: "ปลาหมุนฟองเวลา", minWeight: 140, maxWeight: 250, rarity: "legendary", questIndex: 775 },
    { name: "ปลาทรงกลไกเวลา", minWeight: 320, maxWeight: 500, rarity: "legendary", questIndex: 777 },

    // mythical
    { name: "ผู้พิทักษ์เวลา", minWeight: 400, maxWeight: 600, rarity: "mythical", questIndex: 778 },
    { name: "ปลากลไกพันปี", minWeight: 600, maxWeight: 800, rarity: "mythical", questIndex: 782 },
    { name: "ปลาหัวใจแห่งกลไก", minWeight: 750, maxWeight: 1000, rarity: "mythical", questIndex: 785 },
    { name: "ปลาวิญญาณกลไก", minWeight: 950, maxWeight: 1300, rarity: "mythical", questIndex: 789 },

    // secret
    { name: "มหาปลากลไกนิรันดร์", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 790 },
    { name: "ปลาจักรนิรันดร", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 794 },
    { name: "ท่านผู้พิทักษ์แห่งเวลา", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 798 },

    // cosmic
    { name: "จักรกลผู้ข้ามกาล", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 799 },
    { name: "จักรกลผู้ควบคุมกาลนิรันดร์", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 800 },
  ],
  dreamgrove: [
    // common
    { name: "ปลาฝันใส", minWeight: 0.1, maxWeight: 0.5, rarity: "common", questIndex: 801 },
    { name: "ปลาสะท้อนใจ", minWeight: 0.5, maxWeight: 1, rarity: "common", questIndex: 802 },
    { name: "ปลาความคิด", minWeight: 1, maxWeight: 1.5, rarity: "common", questIndex: 803 },
    { name: "ปลาหยดหมอก", minWeight: 0.2, maxWeight: 0.8, rarity: "common", questIndex: 805 },
    { name: "ปลาสะกดจิต", minWeight: 0.5, maxWeight: 1.5, rarity: "common", questIndex: 807 },
    { name: "ปลาหมอกจาง", minWeight: 0.4, maxWeight: 1, rarity: "common", questIndex: 809 },
    { name: "ปลากระจ่างฝัน", minWeight: 0.7, maxWeight: 1.5, rarity: "common", questIndex: 812 },
    { name: "ปลาล่องเมฆฝัน", minWeight: 0.2, maxWeight: 0.9, rarity: "common", questIndex: 814 },
    { name: "ปลากระแสจิตจาง", minWeight: 0.5, maxWeight: 1.2, rarity: "common", questIndex: 816 },
    { name: "ปลาลมพรางใจ", minWeight: 0.6, maxWeight: 1.1, rarity: "common", questIndex: 818 },

    // rare
    { name: "ปลาหลับสนิท", minWeight: 6, maxWeight: 14, rarity: "rare", questIndex: 819 },
    { name: "ปลาหวาดฝัน", minWeight: 7, maxWeight: 15, rarity: "rare", questIndex: 820 },
    { name: "ปลาดาวระยิบฝัน", minWeight: 5, maxWeight: 13, rarity: "rare", questIndex: 821 },
    { name: "ปลาดาวหลับใหล", minWeight: 2, maxWeight: 6, rarity: "rare", questIndex: 823 },
    { name: "ปลาห้วงฝัน", minWeight: 4, maxWeight: 10, rarity: "rare", questIndex: 824 },
    { name: "ปลาดอกไม้ราตรี", minWeight: 6, maxWeight: 12, rarity: "rare", questIndex: 825 },
    { name: "ปลาฝันสะท้อน", minWeight: 8, maxWeight: 16, rarity: "rare", questIndex: 826 },
    { name: "ปลานาคราชฝัน", minWeight: 12, maxWeight: 20, rarity: "rare", questIndex: 828 },
    { name: "ปลาหางดาวส่องฝัน", minWeight: 8, maxWeight: 18, rarity: "rare", questIndex: 829 },
    { name: "ปลาพรายกระซิบ", minWeight: 5, maxWeight: 15, rarity: "rare", questIndex: 830 },

    // epic
    { name: "ปลาฝันสะท้อนลึก", minWeight: 45, maxWeight: 75, rarity: "epic", questIndex: 831 },
    { name: "ปลาพลิ้วฝันหมุน", minWeight: 60, maxWeight: 90, rarity: "epic", questIndex: 832 },
    { name: "ปลาทะเลจิต", minWeight: 55, maxWeight: 85, rarity: "epic", questIndex: 833 },
    { name: "ปลามายาหลอน", minWeight: 15, maxWeight: 40, rarity: "epic", questIndex: 834 },
    { name: "ปลากระซิบฝัน", minWeight: 30, maxWeight: 55, rarity: "epic", questIndex: 835 },
    { name: "ปลาคลื่นสมอง", minWeight: 40, maxWeight: 65, rarity: "epic", questIndex: 836 },
    { name: "ปลาม่านจิต", minWeight: 50, maxWeight: 80, rarity: "epic", questIndex: 837 },
    { name: "ปลาลอยในจินตนาการ", minWeight: 60, maxWeight: 100, rarity: "epic", questIndex: 838 },
    { name: "ปลาผีเสื้อกลางคืน", minWeight: 50, maxWeight: 80, rarity: "epic", questIndex: 839 },
    { name: "ปลาผีเสื้อฝันจันทรา", minWeight: 50, maxWeight: 80, rarity: "epic", questIndex: 880 },

    // legendary
    { name: "ปลาจิตบรรพกาล", minWeight: 320, maxWeight: 450, rarity: "legendary", questIndex: 840 },
    { name: "ปลาคลื่นจินตภาพ", minWeight: 350, maxWeight: 500, rarity: "legendary", questIndex: 841 },
    { name: "ปลาฝันนิรันดร์", minWeight: 80, maxWeight: 150, rarity: "legendary", questIndex: 843 },
    { name: "จิตเงาแห่งป่าฝัน", minWeight: 140, maxWeight: 220, rarity: "legendary", questIndex: 844 },
    { name: "ปลาวังวนฝัน", minWeight: 280, maxWeight: 400, rarity: "legendary", questIndex: 846 },
    { name: "ปลาฝันสุดขอบฟ้า", minWeight: 380, maxWeight: 500, rarity: "legendary", questIndex: 847 },

    // mythical
    { name: "มังกรหลับลึก", minWeight: 800, maxWeight: 1100, rarity: "mythical", questIndex: 848 },
    { name: "ผู้แฝงในฝันซ้อน", minWeight: 1150, maxWeight: 1300, rarity: "mythical", questIndex: 850 },
    { name: "ผู้เฝ้าความฝัน", minWeight: 700, maxWeight: 950, rarity: "mythical", questIndex: 853 },
    { name: "จิตสำนึกฝันนิรันดร์", minWeight: 1100, maxWeight: 1300, rarity: "mythical", questIndex: 855 },

    // secret
    { name: "เงาลับแห่งป่า", minWeight: 1200, maxWeight: 1600, rarity: "secret", questIndex: 856 },
    { name: "ปลาทะเลสำนึกลึก", minWeight: 1800, maxWeight: 2300, rarity: "secret", questIndex: 863 },
    { name: "ปลาสร้างฝัน", minWeight: 2500, maxWeight: 3000, rarity: "secret", questIndex: 870 },

    // cosmic
    { name: "ปลานักทอฝันแห่งจักวาล", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 871 },
    { name: "จิตสำนึกแห่งจักรวาลฝัน", minWeight: 4444, maxWeight: 6666, rarity: "cosmic", questIndex: 872 },
  ],
};

// Permanent six-water collection. Keep the old order and quest IDs intact.
export const expeditionFish = [
  { location:"river", name:"ปลาคาร์ปปีกหยก", minWeight:4, maxWeight:18, rarity:"rare", questIndex:881 },
  { location:"sea", name:"ปลาสิงโตปะการังชมพู", minWeight:3, maxWeight:16, rarity:"rare", questIndex:882 },
  { location:"lava", name:"ฉลามรอยแยกลาวา", minWeight:95, maxWeight:420, rarity:"legendary", questIndex:883 },
  { location:"deepsea", name:"ปลาโคมกลุ่มดาว", minWeight:25, maxWeight:90, rarity:"epic", questIndex:884 },
  { location:"frostlake", name:"สเตอร์เจียนธารน้ำแข็ง", minWeight:85, maxWeight:350, rarity:"legendary", questIndex:885 },
  { location:"dreamgrove", name:"ปลากัดกล้วยไม้ฝัน", minWeight:16, maxWeight:58, rarity:"epic", questIndex:886 }
];
for (const fish of expeditionFish) fishData[fish.location].push(fish);
