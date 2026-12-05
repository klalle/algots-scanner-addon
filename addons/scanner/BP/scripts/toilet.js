import { world, system } from "@minecraft/server";
import { STEP, add, posKey, say } from "./util.js";

// Toalett (algot:toilet) + avloppsrör (algot:sewer_pipe). Högerklick på toaletten spolar ner spelaren:
// hen åker genom rören (till röret längst bort från toaletten) och kommer ut där.

const TOILET = "algot:toilet";
const PIPE = "algot:sewer_pipe";
const MAX_PIPES = 300;
const STEP_TICKS = 3; // hur länge man är i varje rörbit
const NEIGHBOURS = [STEP.Down, STEP.North, STEP.South, STEP.East, STEP.West, STEP.Up];

const travelling = new Set();

// Bredden-först genom rören. Ger vägen från toaletten till röret längst bort.
function findRoute(toilet) {
  const dim = toilet.dimension;
  const seen = new Set([posKey(dim.id, toilet.location)]);
  const queue = [{ loc: toilet.location, path: [] }];
  let best = [];
  for (let i = 0; i < queue.length && queue.length <= MAX_PIPES; i++) {
    const { loc, path } = queue[i];
    for (const s of NEIGHBOURS) {
      const next = add(loc, s);
      const key = posKey(dim.id, next);
      if (seen.has(key)) continue;
      seen.add(key);
      if (dim.getBlock(next)?.typeId !== PIPE) continue;
      const p = [...path, next];
      queue.push({ loc: next, path: p });
      if (p.length > best.length) best = p;
    }
  }
  return best;
}

function isFree(dim, l) {
  const a = dim.getBlock(l);
  const b = dim.getBlock(add(l, STEP.Up));
  return !!a && !!b && (a.isAir || a.isLiquid) && (b.isAir || b.isLiquid);
}

// Var man kommer ut: bredvid sista röret, annars rakt upp.
function findExit(dim, route) {
  const end = route[route.length - 1];
  const before = route[route.length - 2];
  const forward = before ? { x: end.x - before.x, y: end.y - before.y, z: end.z - before.z } : STEP.Up;
  for (const s of [forward, STEP.North, STEP.South, STEP.East, STEP.West, STEP.Up]) {
    const l = add(end, s);
    if (isFree(dim, l)) return l;
  }
  for (let i = 2; i <= 20; i++) {
    const l = add(end, { x: 0, y: i, z: 0 });
    if (isFree(dim, l)) return l;
  }
  return add(end, STEP.Up);
}

export function flush(who, toilet) {
  const isPlayer = who.typeId === "minecraft:player";
  const route = findRoute(toilet);
  if (route.length === 0) {
    if (isPlayer) say(who, "algot.toilet.no_pipe");
    return;
  }
  if (travelling.has(who.id)) return;
  travelling.add(who.id);
  const dim = toilet.dimension;
  const exit = findExit(dim, route);
  if (isPlayer) say(who, "algot.toilet.flush");
  dim.playSound("bucket.empty_water", toilet.location);
  who.addEffect("resistance", route.length * STEP_TICKS + 60, { amplifier: 4, showParticles: false });

  let i = 0;
  const run = system.runInterval(() => {
    try {
      if (!who.isValid) throw new Error("borta");
      if (i < route.length) {
        const p = route[i++];
        who.teleport({ x: p.x + 0.5, y: p.y, z: p.z + 0.5 });
        if (i % 3 === 0) dim.playSound("random.splash", p);
        return;
      }
      who.teleport({ x: exit.x + 0.5, y: exit.y, z: exit.z + 0.5 });
      dim.playSound("random.splash", exit);
      console.warn(`toilet: spolade ${who.typeId} genom ${route.length} rör till ${exit.x} ${exit.y} ${exit.z}`);
    } catch (e) {
      console.warn(`toilet: ${e}`);
    }
    system.clearRun(run);
    travelling.delete(who.id);
  }, STEP_TICKS);
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block.typeId !== TOILET || ev.player.isSneaking) return;
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  const { player, block } = ev;
  system.run(() => flush(player, block));
});

// Testkrok (kräver fusk): /scriptevent algot:flush x y z  - spolar närmaste gris vid toaletten.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:flush") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const dim = world.getDimension("overworld");
  const block = dim.getBlock({ x, y, z });
  const pig = dim.getEntities({ type: "minecraft:pig", location: { x, y, z }, maxDistance: 4 })[0];
  if (block?.typeId === TOILET && pig) flush(pig, block);
});
