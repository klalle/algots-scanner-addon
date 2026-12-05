import { world, system, EntityDamageCause } from "@minecraft/server";
import { posKey, table } from "./util.js";
import { aimBlock, muzzle, shootRay } from "./gunblock.js";

// Placerbara vapen:
//  - Kanon (blocket algot:turret): står still och skjuter på monster och på alla spelare utom ägaren.
//  - Mina (algot:landmine): smäller när någon annan än ägaren går på den. Förstör inga block.

const TURRET = "algot:turret";
const RANGE = 16;
const COOLDOWN = 20;
const DAMAGE = 5;
const HEIGHT = 0.8;
const MINE = "algot:landmine";
const MINE_POWER = 2.5;

const mines = table("scanner:mines"); // plats -> { dim, x, y, z, owner }
const turrets = table("scanner:turrets"); // plats -> { dim, x, y, z, owner }
const lastShot = new Map();

export function addTurret(block, owner, view) {
  const all = turrets.load();
  const l = block.location;
  all[posKey(block.dimension.id, l)] = { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, owner };
  turrets.save(all);
  aimBlock(block, view);
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId === TURRET) addTurret(ev.block, ev.player.id, ev.player.getViewDirection());
});

function clearSight(dim, shot) {
  try {
    return !dim.getBlockFromRay(shot.from, shot.dir, { maxDistance: shot.distance, includePassableBlocks: false });
  } catch {
    return true;
  }
}

function aimAndFire(key, block, owner) {
  const now = system.currentTick;
  if (now - (lastShot.get(key) ?? -1000) < COOLDOWN) return;
  const dim = block.dimension;
  const loc = { x: block.location.x + 0.5, y: block.location.y, z: block.location.z + 0.5 };
  const near = { location: loc, maxDistance: RANGE };
  const targets = [
    ...dim.getEntities({ ...near, families: ["monster"] }),
    ...dim.getPlayers(near).filter((p) => p.id !== owner && !["creative", "spectator"].includes(String(p.getGameMode()).toLowerCase())),
  ];
  const dist = (e) => Math.hypot(e.location.x - loc.x, e.location.y - loc.y, e.location.z - loc.z);
  targets.sort((a, b) => dist(a) - dist(b));
  for (const t of targets) {
    const head = t.getHeadLocation();
    const shot = muzzle(block, HEIGHT, { x: head.x, y: head.y - 0.3, z: head.z });
    if (!clearSight(dim, shot)) continue;
    lastShot.set(key, now);
    aimBlock(block, shot.dir);
    shootRay(dim, shot.from, shot.dir, shot.distance, undefined); // bara spåret
    t.applyDamage(DAMAGE, { cause: EntityDamageCause.entityAttack });
    dim.playSound("crossbow.shoot", loc);
    return;
  }
}

system.runInterval(() => {
  const all = turrets.load();
  let changed = false;
  for (const [key, t] of Object.entries(all)) {
    try {
      const block = world.getDimension(t.dim).getBlock(t);
      if (!block) continue;
      if (block.typeId !== TURRET) {
        delete all[key];
        changed = true;
        continue;
      }
      aimAndFire(key, block, t.owner);
    } catch (e) {
      if (!String(e).includes("Unloaded")) console.warn(`turret: ${e}`);
    }
  }
  if (changed) turrets.save(all);
}, 5);

// Testkrok utan spelare: /scriptevent algot:turret_test x y z  - registrerar kanonen på platsen.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:turret_test") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const block = world.getDimension("overworld").getBlock({ x, y, z });
  if (block?.typeId === TURRET) addTurret(block, "test", { x: 1, y: 0, z: 0 });
});

// ---------- minor ----------

export function addMine(block, owner) {
  const all = mines.load();
  const l = block.location;
  all[posKey(block.dimension.id, l)] = { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, owner };
  mines.save(all);
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId === MINE) addMine(ev.block, ev.player.id);
});

// Testkrok (kräver fusk): /scriptevent algot:arm_mine x y z
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:arm_mine") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const block = world.getDimension("overworld").getBlock({ x, y, z });
  if (block?.typeId === MINE) addMine(block, "test");
});

system.runInterval(() => {
  const all = mines.load();
  let changed = false;
  for (const [key, m] of Object.entries(all)) {
    try {
      const dim = world.getDimension(m.dim);
      const block = dim.getBlock(m);
      if (!block) continue;
      if (block.typeId !== MINE) {
        delete all[key];
        changed = true;
        continue;
      }
      const center = { x: m.x + 0.5, y: m.y, z: m.z + 0.5 };
      const victim = dim
        .getEntities({ location: center, maxDistance: 1.2 })
        .find(
          (e) =>
            e.id !== m.owner &&
            e.getComponent("minecraft:health") &&
            !e.getComponent("minecraft:projectile") && // skott som flyger förbi utlöser inte
            Math.floor(e.location.x) === m.x &&
            Math.floor(e.location.z) === m.z &&
            Math.abs(e.location.y - m.y) < 0.6,
        );
      if (!victim) continue;
      block.setType("minecraft:air");
      delete all[key];
      changed = true;
      dim.createExplosion(center, MINE_POWER, { breaksBlocks: false, causesFire: false });
      console.warn(`mine: smällde under ${victim.typeId}`);
    } catch (e) {
      if (!String(e).includes("Unloaded")) console.warn(`mine: ${e}`);
    }
  }
  if (changed) mines.save(all);
}, 4);
