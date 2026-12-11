const canvas = document.querySelector("#rod");
const ctx = canvas.getContext("2d");
let state = "ready", pull = 0;
const portrait = document.getElementById("dockRodArt");
let equippedRod;

function draw() {
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.clientHeight;
  // SPA navigation can temporarily hide the whole dock. Never reset a real
  // Retina canvas to 600x0 while its parent is detached from layout.
  if (cssWidth < 1 || cssHeight < 1) return;
  const width = 600; // Keep geometry coordinates identical at every density.
  const height = Math.round(width * cssHeight / cssWidth);
  const density = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const pixelsWide = Math.max(width, Math.min(2400, Math.round(cssWidth * density)));
  const scale = pixelsWide / width;
  const pixelsHigh = Math.max(1, Math.round(height * scale));
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0,0,width,height);
  const line = (points, color, weight) => {
    ctx.beginPath();
    ctx.moveTo(points[0][0]*width, points[0][1]*height);
    for (const [x,y] of points.slice(1)) ctx.lineTo(x*width,y*height);
    ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = "round"; ctx.stroke();
  };
  const lifting = state === "casting" || state === "caught";
  const bend = state === "reeling" ? 0.045 + pull*0.035 : 0;
  const tip = lifting ? [0.81,0.34] : [0.72,0.48+bend];
  const mid = lifting ? [0.86,0.54] : [0.82,0.59+bend*0.3];
  const grip = [0.95,0.91];
  if (["ready","waiting","reeling"].includes(state)) {
    const endY = height*.73 - 15;
    ctx.beginPath();
    ctx.moveTo(tip[0]*width, tip[1]*height);
    ctx.quadraticCurveTo(width*.63,height*(state === "reeling" ? .57 : .64),width*.53,endY);
    ctx.strokeStyle = "rgba(26,60,60,.46)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = "rgba(246,250,220,.8)"; ctx.lineWidth = .75; ctx.stroke();
  }
  if (equippedRod && portrait.complete && portrait.naturalWidth) {
    // Anchor the illustrated tip to the line. Mirror the catalogue portrait
    // to put its handle in the angler's right hand for every canvas ratio.
    const w = portrait.naturalWidth, h = portrait.naturalHeight;
    const buttX = (1.016 - tip[0]) * width, buttY = (1.07 - tip[1]) * height;
    const dx = w * 0.96, dy = h * (0.82 - equippedRod.tipY);
    const size = Math.hypot(buttX, buttY) / Math.hypot(dx, dy);
    ctx.save();
    ctx.translate(tip[0] * width, tip[1] * height);
    ctx.rotate(Math.atan2(buttY, buttX) - Math.atan2(dy, dx));
    ctx.scale(-size, size);
    ctx.filter = portrait.style.filter || "none";
    ctx.drawImage(portrait, -w * 0.99, -h * equippedRod.tipY);
    ctx.restore();
    return;
  }
  line([[1.016,1.07],grip,mid,tip],"#20352f",3.4);
  line([grip,mid,tip],equippedRod?.color || "#ccab67",1.8);
  line([[1.016,1.07],grip],"#493422",7);
  line([[1.015,1.065],grip],"#c88a51",4.6);
  line([[.991,1.012],[.979,.982]],"#6c5138",4.8);
  line([[.953,.92],[.943,.89]],"#d9be87",3.1);
  for (const t of [.30,.59,.83]) {
    const a = t < .59 ? grip : mid;
    const b = t < .59 ? mid : tip;
    const f = t < .59 ? t/.59 : (t-.59)/.41;
    const x = a[0] + (b[0]-a[0])*f, y = a[1]+(b[1]-a[1])*f;
    line([[x-.001,y+.011],[x+.004,y+.003]],"#3a4a42",1.6);
  }
  ctx.fillStyle = "#32433d"; ctx.beginPath(); ctx.ellipse(.947*width,.952*height,5,4,-.5,0,2*Math.PI); ctx.fill();
  ctx.fillStyle = "#b6b39a"; ctx.beginPath(); ctx.arc(.946*width,.947*height,2.1,0,2*Math.PI); ctx.fill();
}
portrait.addEventListener("load", draw);
new ResizeObserver(draw).observe(canvas);
window.addEventListener("resize", draw, { passive: true });
export function poseRod(next, tension = 0) {
  state = next;
  pull = tension;
  draw();
}

export function setRod(rod) {
  if (equippedRod === rod) return;
  equippedRod = rod;
  draw();
}
