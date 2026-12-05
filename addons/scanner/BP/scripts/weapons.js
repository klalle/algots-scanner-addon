import { world, system, EntityDamageCause } from "@minecraft/server";
import { posKey, table, give, onPlaceItem, keepStraight } from "./util.js";

// Placerbara vapen:
//  - Kanon (algot:turret): står still och skjuter på monster och på alla spelare utom ägaren.
//  - Mina (algot:landmine): smäller när någon annan än ägaren går på den. Förstör inga block.

const TURRET = "algot:turret";
const TURRET_ITEM = "algot:turret_item";
const SHOT = "algot:turret_shot";
const MINE = "algot:landmine";
const RANGE = 16;
const COOLDOWN = 20;
const DAMAGE = 5;
const MINE_POWER = 2.5;
const DIMENSIONS = ["overworld", "nether", "the_end"];

const mines = table("scanner:mines"); // plats -> { dim, x, y, z, owner }
const lastShot = new Map();
keepStraight(SHOT);

onPlaceItem(TURRET_ITEM, (player, target) => {
  const l = target.location;
  const t = target.dimension.spawnEntity(TURRET, { x: l.x + 0.5, y: l.y, z: l.z + 0.5 });
  t.setDynamicProperty("owner", player.id);
  target.dimension.playSound("random.anvil_land", t.location);
  return true;
});

// Ägaren plockar upp sin kanon med smyg + högerklick.
world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const { target, player } = ev;
  if (target.typeId !== TURRET || !player.isSneaking) return;
  if (target.getDynamicProperty("owner") !== player.id) return;
  ev.cancel = true;
  system.run(() => {
    if (!target.isValid) return;
    target.remove();
    give(player, TURRET_ITEM);
  });
});

function clearSight(dim, from, to) {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const len = Math.hypot(d.x, d.y, d.z);
  try {
    return !dim.getBlockFromRay(from, { x: d.x / len, y: d.y / len, z: d.z / len }, { maxDistance: Math.max(0, len - 0.5) });
  } catch {
    return true;
  }
}

function aimAndFire(turret) {
  const now = system.currentTick;
  if (now - (lastShot.get(turret.id) ?? -1000) < COOLDOWN) return;
  const owner = turret.getDynamicProperty("owner");
  const dim = turret.dimension;
  const loc = turret.location;
  const origin = { x: loc.x, y: loc.y + 0.8, z: loc.z };
  const near = { location: loc, maxDistance: RANGE };
  const targets = [
    ...dim.getEntities({ ...near, families: ["monster"] }),
    ...dim.getPlayers(near).filter((p) => p.id !== owner && String(p.getGameMode()).toLowerCase() !== "spectator"),
  ];
  const dist = (e) => Math.hypot(e.location.x - loc.x, e.location.y - loc.y, e.location.z - loc.z);
  targets.sort((a, b) => dist(a) - dist(b));
  for (const t of targets) {
    const head = t.getHeadLocation();
    const aim = { x: head.x, y: head.y - 0.3, z: head.z };
    if (!clearSight(dim, origin, aim)) continue;
    lastShot.set(turret.id, now);
    turret.teleport(loc, { facingLocation: aim });
    const d = { x: aim.x - origin.x, y: aim.y - origin.y, z: aim.z - origin.z };
    const len = Math.hypot(d.x, d.y, d.z);
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    const shot = dim.spawnEntity(SHOT, { x: origin.x + dir.x * 0.9, y: origin.y + dir.y * 0.9, z: origin.z + dir.z * 0.9 });
    const proj = shot.getComponent("minecraft:projectile");
    proj.owner = turret;
    proj.shoot(dir);
    dim.playSound("crossbow.shoot", loc);
    return;
  }
}

system.runInterval(() => {
  for (const id of DIMENSIONS) {
    let turrets = [];
    try {
      turrets = world.getDimension(id).getEntities({ type: TURRET });
    } catch {
      continue;
    }
    for (const t of turrets) {
      try {
        aimAndFire(t);
      } catch (e) {
        console.warn(`turret: ${e}`);
      }
    }
  }
}, 5);

world.afterEvents.projectileHitEntity.subscribe((ev) => {
  try {
    if (ev.projectile.typeId !== SHOT) return;
    const hit = ev.getEntityHit()?.entity;
    // Målet kan redan vara borta när händelsen kommer (många skott på samma mål).
    if (!hit?.isValid || !hit.getComponent("minecraft:health")) return;
    const shooter = ev.source;
    hit.applyDamage(DAMAGE, {
      cause: EntityDamageCause.entityAttack,
      ...(shooter?.isValid ? { damagingEntity: shooter } : {}),
    });
  } catch (e) {
    console.warn(`turret: träff ${e}`);
  }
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
