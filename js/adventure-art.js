// Small, self-contained SVG drawings also used at multiplayer buoy scale.
const coats = ["#167d80","#db5651","#55409e","#efac26"];
const cuts = [
  "M13 31Q8 6 32 6Q55 6 51 32L43 20L37 24L34 18L16 30Z",
  "M10 43Q3 6 32 5Q60 5 55 44L46 40L44 23L33 14Q29 26 17 26L18 42Z",
  "M12 30Q3 23 10 15Q7 6 20 7Q23 -2 34 4Q48 0 49 10Q64 12 52 33L46 26L38 21L31 23L27 19L17 26Z"
];
export function character({hair,outfit}) {
  return `<svg class="crew-face" role="img" aria-label="นักตกปลา" viewBox="0 0 64 68">
    <path d="M8 67Q8 43 32 43T56 67" fill="${coats[outfit] || coats[0]}" stroke="#163550" stroke-width="3"/>
    <path d="M18 51L32 63L46 51M32 63V68" fill="none" stroke="#fff6d6" stroke-width="4"/>
    <circle cx="32" cy="30" r="19" fill="#ffc591" stroke="#503e47" stroke-width="2"/>
    <path fill="#49303a" d="${cuts[hair] || cuts[0]}"/>
    <path d="M24 30v3m16-3v3M29 40q3 3 6 0" fill="none" stroke="#40263a" stroke-width="3" stroke-linecap="round"/>
    <path d="M17 36h5m20 0h5" stroke="#eb8165" stroke-width="3"/>
  </svg>`;
}
export function voyageFish(target) {
  if (target.water === "อ่าวปะการัง") return `<svg class="voyage-fish" role="img" aria-label="${target.fish}" viewBox="0 0 155 88">
    <g stroke="#153951" stroke-width="3" stroke-linejoin="round">
      <path d="M80 25Q72 1 98 9L93 19L112 13L104 30L118 37L95 45Z" fill="#ffcc6d"/>
      <path d="M30 29L50 20Q56 1 80 12Q98 18 92 38Q86 52 97 64Q106 73 111 65Q106 60 101 62Q103 48 118 57Q132 70 114 81Q87 92 68 63Q56 46 71 30L55 31L33 40Z" fill="#ff825c"/>
      <path d="M85 39Q111 31 102 49Q94 55 85 50Z" fill="#ffe5ad"/>
      <circle cx="64" cy="20" r="7" fill="white"/><circle cx="62" cy="20" r="2"/>
    </g><path d="M72 39H65M74 49H64M77 58L69 61M85 67L78 71" stroke="#ffeab5" stroke-width="5"/>
    </svg>`;
  const ray = target.water === "ทะเลหมอก";
  const whale = target.water === "ร่องลึกดารา";
  const detail = {
    "สงกรานต์":'<path d="M37 55Q51 93 85 76L95 55Z" fill="#ccf5ff" stroke="#408cb6" stroke-width="3"/><path d="M53 70H82" stroke="#5ebddd" stroke-width="4"/><path d="M102 32Q85 33 102 8Q118 33 102 32Z" fill="#c3f5ff"/>',
    "ฮาโลวีน":'<path d="M57 21L61 10L75 5L68 21" fill="#53984b"/><path d="M45 25Q26 53 45 67M69 21Q88 47 70 69" fill="none" stroke="#ca5a2d" stroke-width="4"/><path d="M37 46L52 55L60 49L70 55L84 42L74 61H50Z" fill="#3c2044"/>',
    "คริสต์มาส":'<path d="M21 28Q32 -15 86 12L61 14L69 29Z" fill="#ce272e" stroke="#7e2530" stroke-width="2"/><path d="M21 29Q44 20 68 28" stroke="#fff" stroke-width="9" stroke-linecap="round"/><circle cx="85" cy="12" r="7" fill="white"/>'
  }[target.name];
  const tail = ray ? "M88 45Q185 72 149 24Q173 62 91 41Z" : "M92 46Q119 17 144 18L134 41L145 67Q114 64 92 46";
  const body = ray ? "M13 45Q29 18 98 2L89 31Q106 44 89 55L98 86Q32 69 13 45Z"
    : whale ? "M11 26Q29 -1 72 20Q100 42 132 31Q114 74 49 74Q0 72 11 26Z"
    : "M10 41Q32 11 60 21L88 8L84 25Q108 34 114 45Q87 82 42 68Q14 58 10 41Z";
  return `<svg class="voyage-fish" role="img" aria-label="${target.fish}" viewBox="0 0 155 88">
    <g fill="${target.color}" stroke="#143757" stroke-width="3" stroke-linejoin="round">
      <path d="${tail}"/><path d="${body}"/>
      <path fill="#fff2bd" d="M44 54Q70 48 81 66Q58 74 44 54Z"/>
      <circle cx="33" cy="38" r="8" fill="white"/><circle cx="31" cy="38" r="3" fill="#172d48"/>
    </g>
    <path d="M50 27l4 8 8 3-8 3-4 8-4-8-8-3 8-3ZM75 26l3 6 7 3-7 3-3 6-3-6-7-3 7-3Z" fill="#fff9c6"/>
    ${detail || ""}
    <path d="M14 48q8 5 14 1" stroke="#12324e" stroke-linecap="round" stroke-width="3" fill="none"/>
  </svg>`;
}
export function boatArt(level) {
  return `<svg viewBox="0 0 150 90" class="voyage-fish" aria-hidden="true">
    <path d="M5 56H144L122 78H32Z" fill="#da773e" stroke="#51354a" stroke-width="4"/>
    <path d="M22 64H133M55 70H95" stroke="#ffde86" stroke-width="4"/>
    ${level < 2 ? '<path d="M40 43L88 77l14 4" stroke="#fff0ab" stroke-width="7"/>' :
      '<path d="M75 56V5" stroke="#193756" stroke-width="5"/><path d="M69 6V52H22ZM82 13V52H125Z" fill="#fff8d5"/>'}
    ${level >= 3 ? '<path d="M16 14H61V51H16ZM85 8H131V51H85Z" fill="#d64949"/><path d="M16 26H61M16 38H61M85 21H131M85 35H131" stroke="#ffce77" stroke-width="3"/>' : ""}
    <path d="M9 84H50M68 84H133" stroke="#aafff9" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
}
