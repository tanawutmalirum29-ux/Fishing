const canvas = document.querySelector("#rod");
const ctx = canvas.getContext("2d");
let state = "ready", pull = 0, fish = null;
const portrait = document.getElementById("dockRodArt");
let equippedRod, skin, lastFilter;

// Tint once per equipped skin. Filtering every slice of a bent rod would
// allocate a separate intermediate surface for each slice on every frame.
function rodImage() {
  const filter = portrait.style.filter;
  if (!filter || filter === "hue-rotate(0deg)") return portrait;
  if (skin?.src !== portrait.currentSrc || skin.filter !== filter) {
    const image = document.createElement("canvas");
    image.width = portrait.naturalWidth;
    image.height = portrait.naturalHeight;
    const paint = image.getContext("2d");
    paint.filter = filter;
    paint.drawImage(portrait, 0, 0);
    skin = {src:portrait.currentSrc, filter, image};
  }
  return skin.image;
}

// Bend the illustrated shaft itself. Adjacent strips follow tangents to
// a common arc, with zero displacement at the guides on either end.
function bendPortrait(image, w, h) {
  const tip = .99*w, span = .96*w;
  const bow = x => {
    const t = Math.min(1, Math.max(0, (tip-x)/span));
    return -w*(.23+.19*pull)*pull*t*(1-t);
  };
  const step = Math.ceil(w/18);
  for (let x = 0; x < w; x += step) {
    const end = Math.min(w, x + step);
    const slope = (bow(end) - bow(x))/(end - x);
    ctx.save();
    ctx.transform(1, slope, 0, 1, 0, bow(x));
    ctx.drawImage(image, x, 0, end-x, h, 0, 0, end-x+.7, h);
    ctx.restore();
    ctx.translate(end-x, 0);
  }
}

function shadow(x, y) {
  const size = .8 + fish.tier*.09;
  ctx.save();
  ctx.translate(x, y + 5);
  ctx.scale(size * fish.direction, size);
  ctx.fillStyle = "rgba(3,27,40,.52)";
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(18, -11, -1, -7);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-9, -5);
  ctx.lineTo(-23, -2);
  ctx.lineTo(-37, -9);
  ctx.lineTo(-34, 0);
  ctx.lineTo(-37, 8);
  ctx.lineTo(-23, 2);
  ctx.quadraticCurveTo(15, 15, 32, 0);
  ctx.fill();
  ctx.restore();
}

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
  const shake = fish?.shake || 0;
  const bend = pull*.14 + shake;
  const tip = lifting ? [0.81,0.34] : [.72 - .28*bend, .48+bend];
  const mid = lifting ? [0.86,0.54] : [.82 + .16*bend, .59-bend*.18];
  const grip = [0.95,0.91];
  if (["ready","waiting","reeling"].includes(state)) {
    const endX = width*(fish?.x ?? .53), waterY = height*(fish?.y ?? .73);
    const endY = waterY - Math.min(18, 12*width/cssWidth);
    if (fish) shadow(endX, waterY);
    ctx.beginPath();
    ctx.moveTo(tip[0]*width, tip[1]*height);
    ctx.quadraticCurveTo((width*tip[0]+endX)/2, (height*tip[1]+endY)/2 + height*.115*(1-pull), endX,endY);
    ctx.strokeStyle = "rgba(9,34,44,.6)"; ctx.lineWidth = 1.9; ctx.stroke();
    ctx.strokeStyle = pull >= .9 ? "#ff826b" : "#faffed"; ctx.lineWidth = .9; ctx.stroke();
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
    const image = rodImage();
    ctx.translate(-w*.99, -h*equippedRod.tipY);
    if (fish && pull > .02) bendPortrait(image,w,h);
    else ctx.drawImage(image, 0, 0);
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
// The scene determines the canvas size. Resizing the backing store during
// observer delivery can cause a second layout in the same frame on WebKit.
let redrawPending = false;
function queueRedraw() {
  if (redrawPending) return;
  redrawPending = true;
  requestAnimationFrame(() => {
    redrawPending = false;
    draw();
  });
}
new ResizeObserver(queueRedraw).observe(canvas.parentElement);
window.addEventListener("resize", queueRedraw, { passive: true });
export function poseRod(next, tension = 0, motion = null) {
  fish = motion;
  state = next;
  pull = tension;
  draw();
}

export function setRod(rod) {
  if (equippedRod === rod && lastFilter === portrait.style.filter) return;
  lastFilter = portrait.style.filter;
  equippedRod = rod;
  draw();
}
