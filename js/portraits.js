import { fishData } from "./fish-data.js";

// Each entry pairs one catalog species with its own commissioned or matching portrait.
// A missing entry is intentional. It must never resolve to another species' artwork.
const portraits = new Map([
  ["ปลากระดี่", "gourami"],
  ["ปลาดุก", "catfish"],
  ["ปลาเทวดาแม่น้ำ", "angel"],
  ["ปลากระเบน", "ray"],
  ["ปลาสิงโตทะเล", "lionfish"],
  ["ปลาปักเป้าเล็ก", "puffer"],
  ["ปลาไหลทะเล", "eel"],
  ["ปลานิล", "tilapia"],
  ["ปลาก้างพระร่วง", "glass-catfish"],
  ["ปลากราย", "featherback"],
  ["ปลาการ์ตูน", "clownfish"],
  ["ปลากะรัง", "grouper"],
  ["ปลานกแก้วทะเล", "parrotfish"],
  ["ปลาหินลาวา", "magma"],
  ["ปลาลูกอมหมุน", "candy-koi"],
  ["ปลาน้ำแข็งใส", "icefish"],
  ["ปลาหางจันทร์", "moonfish"],
  ["ปลารูปแบบเกียร์", "clockwork"],
  ["ปลาช่อน", "striped-snakehead"],
  ["ปลากระแห", "tinfoil-barb"],
  ["ปลาหมอไทย", "climbing-perch"],
  ["ปลาหางนกยูงแม่น้ำ", "river-guppy"],
  ["ปลาทู", "short-mackerel"],
  ["ปลาหมึกกล้วย", "spear-squid"],
  ["ปลากะตัก", "anchovy"],
  ["ปลาเสือตอ", "tiger-datnoid"],
  ["ปลาดาวไฟ", "fire-star"],
  ["ปลาลาวาหางเข็ม", "lava-needletail"],
  ["ปลาเยลลี่", "jelly-fish"],
  ["ปลาชิ้นเค้ก", "cake-slice"],
  ["ปลาตาเรืองแสง", "luminous-eye"],
  ["ปลาหัวใส", "barreleye"],
  ["ปลาฟอสซิลหางพัด", "fan-tail-fossil"],
  ["ปลากระดูกแร่", "mineral-bone"],
  ["ปลากระโหลก", "skull-fish"],
  ["ปลาผีจิ๋ว", "tiny-ghost"],
  ["ปลาปีกลม", "wind-wing"],
  ["ปลาขนนก", "feather-fish"],
  ["ปลาตาเดียวติดพิษ", "toxic-cyclops"],
  ["ปลาหางพิษ", "venom-tail"],
  ["ปลาน้ำแข็ง", "block-ice"],
  ["ปลาหิมะ", "snow-fish"],
  ["ปลาหยดแสงจันทร์", "moonlight-drop"],
  ["ปลาวงโคจรเล็ก", "little-orbit"],
  ["ปลานาฬิกาทราย", "hourglass"],
  ["ปลากระดิ่งนาฬิกา", "alarm-bell"],
  ["ปลาฝันใส", "clear-dream"],
  ["ปลาสะท้อนใจ", "mirror-heart"],
  ["ปลาปักเป้าธารา", "stream-puffer"],
  ["ปลาเทพธิดา", "goddess-fish"],
  ["ปลาตะเพียน", "river-barb"],
  ["ปลาหางไหม้", "ember-tail"],
  ["ปลาคริสตัลวารี", "water-crystal"],
  ["ปลาฉลามน้ำจืด", "freshwater-shark"],
  ["ปลาสายรุ้งอมตะ", "immortal-rainbow"],
  ["ปลาแห่งสัจธรรม", "truth-fish"],
  ["จิตวิญญาณแห่งสายน้ำนิรันดร์", "eternal-river-spirit"],
  ["จิตวิญญาณเทพเจ้าสายน้ำนิรันดร์", "cosmic-river-deity"],
  ["เทพเจ้าแห่งคลื่นทะเล", "cosmic-sea-wave-deity"],
  ["ราชันย์เพลิงนิรันดร์", "cosmic-eternal-fire-king"],
  ["อสูรผู้ยิ่งใหญ่แห่งหลุมดำใต้สมุทร", "cosmic-abyssal-black-hole-beast"],
  ["อาร์คโบราณแห่งก้นสมุทร", "cosmic-ancient-seabed-ark"],
  ["มหาเทพจักรวาลฟ้าสวรรค์", "cosmic-celestial-sky-deity"],
  ["วิญญาณพิษจักรวาล", "cosmic-venom-spirit"],
  ["มหานทีน้ำแข็งนิรันดร์", "cosmic-eternal-ice-river"],
  ["จักรกลผู้ควบคุมกาลนิรันดร์", "cosmic-eternal-time-engine"],
  ["จิตสำนึกแห่งจักรวาลฝัน", "cosmic-dream-consciousness"],
  ["เพลิงจักรวาลอมตะ", "cosmic-immortal-flame"],
  ["ลูกกวาดอันเป็นนิรันดร์", "cosmic-eternal-candy"],
  ["จิตหวานอันเป็นนิรันดร์", "cosmic-eternal-sweet-spirit"],
  ["อสูรหลับแห่งหลุมดำใต้สมุทร", "cosmic-dormant-abyss-beast"],
  ["อาร์คแห่งก้นสมุทร", "cosmic-seabed-ark"],
  ["ราชันย์แห่งความตายชั่วนิรันดร์", "cosmic-eternal-death-king"],
  ["เทพราชันย์แห่งความตาย", "cosmic-death-deity"],
  ["อสูรสารพิษนิรันดร์", "cosmic-eternal-toxin-beast"],
  ["แก่นจักรวาลจันทรา", "cosmic-lunar-core"],
  ["จิตจักรวาลแห่งดวงจันทร์", "cosmic-lunar-spirit"],
  ["เทพเจ้าแห่งคลื่นมหาสมุทร", "cosmic-ocean-wave-deity"],
  ["มหานกจักรวาลฟ้าสวรรค์", "cosmic-celestial-sky-bird"],
  ["มหามังกรน้ำแข็งแห่งกาลนิรันดร์", "cosmic-eternal-ice-dragon"],
  ["จักรกลผู้ข้ามกาล", "cosmic-time-traveler-engine"],
  ["ปลานักทอฝันแห่งจักวาล", "cosmic-dream-weaver"]
]);

// Older saves can lack a location. Only an unambiguous catalog name is safe to resolve.
const origins = new Map();
for (const [location, list] of Object.entries(fishData)) {
  for (const fish of list) {
    if (!portraits.has(fish.name)) continue;
    const home = origins.get(fish.name);
    origins.set(fish.name, home === undefined || home === location ? location : null);
  }
}
export function fishPortrait(fish) {
  const home = origins.get(fish.name);
  if (!home || (fish.location && fish.location !== home)) return null;
  return portraits.get(fish.name);
}
