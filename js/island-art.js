import { decorations } from "./island.js";
import { esc, fishArt } from "./art.js";
import { speciesByName } from "./locations.js";

// The house, pier and garden each have an independent silhouette at each
// level. The same scene is used for the owner and the friends-only snapshot.
export function islandScene({levels:{house,pier,garden},decor}) {
  const cabin = (x,y,scale,color) => `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="#6c4240" d="M-42 -5H42V5H-42Z"/>
    <path fill="#ffcf83" d="M-36 -6V-45L0 -75L36 -45V-6Z"/>
    <path fill="#de904d" d="M15 -52H36V-6H15Z"/>
    <path fill="#563c45" d="M-44 -41L0 -83L44 -41V-33L0 -64L-44 -33Z"/>
    <path fill="${color}" d="M-46 -42L0 -86L46 -42H29L0 -68L-29 -42Z"/>
    <path fill="#673c32" d="M-10 -6V-35H10V-6ZM-30 -19V-37H-17V-19ZM17 -19V-37H30V-19Z"/>
    <path fill="#fff5aa" d="M-27 -34H-20V-22H-27ZM20 -34H27V-22H20Z"/>
    <circle cy="-51" r="6" fill="#1c5a68" stroke="#fff0ae" stroke-width="3"/>
    <path fill="#fff0ae" d="M4 -20H7V-17H4Z"/>
  </g>`;
  const palm = (x,y,scale) => `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="none" stroke="#965239" stroke-width="9" d="M0 0Q-12 -38 8 -75"/>
    <path fill="#126054" d="M8 -73Q-32 -96 -50 -60L-25 -69L-29 -61L4 -70Q-24 -60 -17 -33L7 -67Q26 -41 46 -45L35 -62L43 -60Q45 -71 8 -73Z"/>
    <path fill="#4fbd64" d="M8 -72Q-4 -113 -34 -91L-11 -87L-16 -83ZM8 -72Q25 -116 58 -89L32 -88L38 -83Z"/>
    <circle cx="5" cy="-67" r="6" fill="#965239"/><circle cx="15" cy="-65" r="5" fill="#bc733d"/>
  </g>`;
  return `<svg class="island-view" viewBox="0 0 600 236" role="img" aria-label="เกาะส่วนตัว บ้านระดับ ${house+1} ท่าเรือระดับ ${pier+1} สวนระดับ ${garden+1}">
    <defs>
      <linearGradient id="lagoonSky" x2="0" y2="1"><stop stop-color="#478acd"/><stop offset="1" stop-color="#ffe2ad"/></linearGradient>
      <linearGradient id="lagoonWater" x2="0" y2="1"><stop stop-color="#55e3d7"/><stop offset="1" stop-color="#076586"/></linearGradient>
    </defs>
    <path fill="url(#lagoonSky)" d="M0 0H600V142H0Z"/>
    <circle fill="#ffeda6" cx="482" cy="68" r="33"/>
    <path fill="#fff9e7" opacity=".82" d="M0 68H119L112 61H97Q90 38 66 50Q47 19 18 54H0ZM347 45H439L427 38H409Q400 17 381 34H368ZM451 87H600V66Q580 56 568 74Q539 58 530 82H469Z"/>
    <path fill="#578b96" d="M0 98L47 115L89 97L119 115L173 107L261 128L401 117L435 101L495 123L566 93L600 106V139H0Z"/>
    <path fill="url(#lagoonWater)" d="M0 126H600V236H0Z"/>
    <g stroke="#bdffeb" stroke-linecap="round" opacity=".7" stroke-width="3" class="foam">
      <path d="M11 137H78M35 142H93M498 134H561M536 141H597M7 195H51M38 201H82M494 212H548M108 224H196M351 225H384M8 171H24M560 188H578"/>
      <path stroke-width="6" d="M450 148H505M471 155H493M453 164H516M475 172H512M481 184H492"/>
    </g>
    <ellipse fill="#89edd7" cx="288" cy="173" rx="219" ry="30"/>
    <ellipse fill="#e49a54" cx="288" cy="167" rx="203" ry="28"/>
    <ellipse fill="#ffe198" cx="288" cy="161" rx="201" ry="28"/>
    <ellipse fill="#67bb60" cx="288" cy="149" rx="167" ry="24"/>
    <ellipse fill="#aed958" cx="286" cy="146" rx="147" ry="17"/>
    <path fill="#277755" d="M125 151Q120 129 148 131Q162 111 187 133Q210 114 240 152ZM324 148Q355 103 392 133Q417 111 448 148Z"/>
    ${palm(181,149,1.05)}${palm(132,165,.64)}${palm(391,148,.79)}
    ${house === 2 ? cabin(245,149,.8,"#3265a1")+cabin(341,149,.83,"#3265a1") : ""}
    ${cabin(294,156,.85+house*.25,["#c4743e","#ec5650","#1f92ba"][house])}
    ${garden >= 2 ? `<g transform="translate(440 159)"><path fill="#ffeed6" d="M-16 0L-10 -69H10L16 0Z"/>
      <path fill="#d64340" d="M-14 -18H14L12 -35H-12ZM-11 -50H11V-66H-11ZM-16 -84L0 -98L16 -84Z"/>
      <path fill="#ffec60" stroke="#474255" stroke-width="4" d="M-10 -83H10V-68H-10Z"/></g>` : ""}
    ${garden ? [159,174,199,211,361,379,404,417].map((x,i)=>`<g transform="translate(${x} ${152+i%3*5})">
      <circle r="6" fill="${i%2 ? "#ff7882" : "#fff8cb"}"/><circle r="2.5" fill="#fcaf33"/></g>`).join("") : ""}
    <g transform="translate(295 174)">
      <path fill="#754642" d="M-23 0H23L40 ${pier ? 45 : 24}H-40Z"/>
      ${Array.from({length:pier ? 7 : 4},(_,i)=>`<rect x="-${23+i*2}" y="${i*6}" width="${46+i*4}" height="5" fill="${pier ? "#efb56a" : "#b57847"}"/>`).join("")}
      ${pier ? [-36,36].map(x=>`<path fill="#814237" d="M${x-4} 13h8v36h-8Z"/><circle cx="${x}" cy="13" r="6" fill="${pier===2?"#ffeb64":"#ffd087"}"/>`).join("") : ""}
      ${pier===2 ? '<path fill="#8b3d32" d="M48 20H115L102 34H62Z"/><path fill="#fff5cc" d="M77 18V-25L54 18ZM81 18V-16L105 18Z"/>' : ""}
    </g>
    ${decorations(decor).sort((a,b)=>a.y-b.y).map(({type,x,y}) => {
      if (type === "hut") return cabin(x,y,.5,"#008c99");
      if (type === "palm") return palm(x,y,.53);
      const item = {
        lamp:'<path stroke="#60404a" stroke-width="5" d="M0 0V-30"/><rect x="-7" y="-40" width="14" height="16" rx="5" fill="#ffed91" stroke="#b95537" stroke-width="3"/><circle cy="-32" r="19" fill="#ffdd704a"/>',
        bridge:'<path d="M-24 0Q0 -24 24 0M-24 -9Q0 -33 24 -9M-20 7V-13M20 7V-13" fill="none" stroke="#8c4535" stroke-width="5"/><path d="M-24 -2Q0 -26 24 -2" fill="none" stroke="#ffb465" stroke-width="3"/>',
        flowers:'<ellipse rx="16" ry="7" fill="#118651"/><circle cx="-9" cy="-6" r="6" fill="#ffc65b"/><circle cy="-8" r="7" fill="#ff7e91"/><circle cx="9" cy="-5" r="5" fill="#fff2b9"/>'
      };
      return `<g transform="translate(${x} ${y})">${item[type]}</g>`;
    }).join("")}</svg>`;
}

export function aquarium({tank,theme,statuses},fed = false) {
  const label = name => esc([name,statuses?.[name]].filter(Boolean).join(" · "));
  return `<div class="aquarium" data-theme="${theme}">
    ${tank.map((name,i)=>`<div class="swimmer" role="img" aria-label="${label(name)}" title="${label(name)}"
      style="--lane:${[33,7,59,13,52,30][i]}%;--start:${[36,6,65,70,14,49][i]}%;--pace:${13+2*i}s;--delay:-${[3,12,8,6,17,15][i]}s">
      ${fishArt({...speciesByName.get(name),status:statuses?.[name]},true)}</div>`).join("") || '<span class="empty-tank">ยังไม่มีปลาในตู้</span>'}
    ${[9,16,70,76,88].map((x,i)=>`<i aria-hidden="true" style="left:${x}%;animation-delay:-${i*1.4}s"></i>`).join("")}
    ${fed ? '<b class="fed" aria-hidden="true">♥</b>' : ""}
  </div>`;
}
