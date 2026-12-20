// The Worker and both countdowns use the same 15-second beat. Only the
// Worker decides whether each tug arrived in the five-second opening.
export const emotes = ["🎣","🐟","💙","👏","🔥","🌊"];
export function tugWindow(end,now) {
  const remaining = end-now;
  const index = Math.ceil(remaining/15000);
  const left = remaining-(index-1)*15000;
  const active = remaining>0 && left<=5000;
  return {index,active,seconds:Math.ceil((active ? left : left-5000)/1000)};
}
