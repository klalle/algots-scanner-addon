import { world, system, EntityDamageCause } from "@minecraft/server";
import { keepStraight } from "./util.js";

// Vaktkyckling (algot:guard_chicken): står stilla och skjuter ägg (algot:egg_shot) på alla spelare
// utom den som satte ut den. Utsätts med föremålet algot:guard_chicken_item (högerklick på ett block).
// En kyckling som skapats med /summon saknar ägare och skjuter på alla.

const CHICKEN = "algot:guard_chicken";
const ITEM = "algot:guard_chicken_item";
const SHOT = "algot:egg_shot";
const RANGE = 14;
const COOLDOWN_TICKS = 30;
const DAMAGE = 2; // ett hjärta
const DIMENSIONS = ["overworld", "nether", "the_end"];

const lastShot = new Map(); // chicken.id -> tick

const STEP = {
  Up: { x: 0, y: 1, z: 0 },
  Down: { x: 0, y: -1, z: 0 },
  North: { x: 0, y: 0, z: -1 },
  South: { x: 0, y: 0, z: 1 },
  East: { x: 1, y: 0, z: 0 },
  West: { x: -1, y: 0, z: 0 },
};

function useItem(player, block, face) {
  const s = STEP[face] ?? STEP.Up;
  const pos = { x: block.location.x + s.x, y: block.location.y + s.y, z: block.location.z + s.z };
  const target = block.dimension.getBlock(pos);
  if (!target || !target.isAir) return;
  const chicken = block.dimension.spawnEntity(CHICKEN, { x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 });
  chicken.setDynamicProperty("owner", player.id);
  chicken.setDynamicProperty("ownerName", player.name);
  chicken.setRotation({ x: 0, y: player.getRotation().y + 180 });
  block.dimension.playSound("mob.chicken.say", chicken.location);
  // Ta ett föremål (inte i kreativt läge).
  if (String(player.getGameMode()).toLowerCase() === "creative") return;
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return;
  const slot = player.selectedSlotIndex;
  const item = inv.getItem(slot);
  if (!item || item.typeId !== ITEM) return;
  if (item.amount <= 1) inv.setItem(slot, undefined);
  else {
    item.amount -= 1;
    inv.setItem(slot, item);
  }
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.itemStack?.typeId !== ITEM) return;
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  const { player, block, blockFace } = ev;
  system.run(() => {
    try {
      useItem(player, block, blockFace);
    } catch (e) {
      console.warn(`guard_chicken: fel vid utsättning ${e}`);
    }
  });
});

function lineOfSight(dim, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dy, dz);
  try {
    const hit = dim.getBlockFromRay(from, { x: dx / dist, y: dy / dist, z: dz / dist }, { maxDistance: Math.max(0, dist - 0.5) });
    return !hit;
  } catch {
    return true;
  }
}

function guard(chicken) {
  const owner = chicken.getDynamicProperty("owner");
  const dim = chicken.dimension;
  const loc = chicken.location;
  let best = null;
  let bestD = Infinity;
  for (const p of dim.getPlayers({ location: loc, maxDistance: RANGE })) {
    if (p.id === owner) continue;
    if (String(p.getGameMode()).toLowerCase() === "spectator") continue;
    const d = Math.hypot(p.location.x - loc.x, p.location.y - loc.y, p.location.z - loc.z);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (!best) return;
  const now = system.currentTick;
  if (now - (lastShot.get(chicken.id) ?? -1000) < COOLDOWN_TICKS) return;

  const origin = { x: loc.x, y: loc.y + 0.8, z: loc.z };
  const h = best.getHeadLocation();
  const aim = { x: h.x, y: h.y - 0.3, z: h.z };
  if (!lineOfSight(dim, origin, aim)) return;

  lastShot.set(chicken.id, now);
  chicken.teleport(loc, { facingLocation: aim });
  const dx = aim.x - origin.x;
  const dz = aim.z - origin.z;
  const dy = aim.y - origin.y;
  const len = Math.hypot(dx, dy, dz);
  const dir = { x: dx / len, y: dy / len, z: dz / len };
  const egg = dim.spawnEntity(SHOT, { x: origin.x + dir.x * 0.6, y: origin.y + dir.y * 0.6, z: origin.z + dir.z * 0.6 });
  const proj = egg.getComponent("minecraft:projectile");
  proj.owner = chicken;
  proj.shoot({ x: dir.x, y: dir.y, z: dir.z });
  dim.playSound("mob.chicken.say", loc);
}

system.runInterval(() => {
  for (const id of DIMENSIONS) {
    let chickens = [];
    try {
      chickens = world.getDimension(id).getEntities({ type: CHICKEN });
    } catch {
      continue;
    }
    for (const c of chickens) {
      try {
        guard(c);
      } catch (e) {
        console.warn(`guard_chicken: ${e}`);
      }
    }
  }
}, 10);

// Äggets träff: ett hjärta + knuff på spelare.
world.afterEvents.projectileHitEntity.subscribe((ev) => {
  try {
    if (ev.projectile.typeId !== SHOT) return;
    const hit = ev.getEntityHit()?.entity;
    if (!hit || hit.typeId !== "minecraft:player") return;
    const shooter = ev.source;
    hit.applyDamage(DAMAGE, {
      cause: EntityDamageCause.entityAttack,
      ...(shooter?.isValid ? { damagingEntity: shooter } : {}),
    });
  } catch (e) {
    console.warn(`guard_chicken: träff ${e}`);
  }
});

keepStraight(SHOT);
