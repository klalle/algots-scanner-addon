import { world, system, EquipmentSlot, EntityDamageCause } from "@minecraft/server";
import { say, isCreative } from "./util.js";

// Pistol och gevär (byggt på vapnen i algots-pistol-addon). Högerklick skjuter ett skott (algot:bullet).
// Pistolen skjuter tätare, geväret gör mer skada och skottet går fortare.

const WEAPONS = {
  "algot:pistol": { projectile: "algot:bullet", speed: 3.0, pitch: 1.2 },
  "algot:rifle": { projectile: "algot:rifle_bullet", speed: 4.5, pitch: 0.6 },
};
const DAMAGE = { "algot:bullet": 4, "algot:rifle_bullet": 9 };
const AMMO = "algot:bullet";
const CLOSE_RANGE = 3;
const LIFETIME_TICKS = 20 * 5;

const flying = new Map(); // id -> { entity, born, v, from, shooter }

function hurt(type, target, shooter) {
  if (!target?.isValid) return;
  target.applyDamage(DAMAGE[type], shooter?.isValid ? { cause: EntityDamageCause.entityAttack, damagingEntity: shooter } : { cause: EntityDamageCause.none });
}

// Första träffen längs en sträcka: närmaste levande sak (inte skytten) eller ett fast block.
function firstHit(dim, from, dir, maxDistance, ignore) {
  let best;
  try {
    for (const h of dim.getEntitiesFromRay(from, dir, { maxDistance })) {
      if (ignore.includes(h.entity.id) || !h.entity.getComponent("minecraft:health")) continue;
      if (!best || h.distance < best.distance) best = { entity: h.entity, distance: h.distance };
    }
    const b = dim.getBlockFromRay(from, dir, { maxDistance, includeLiquidBlocks: false, includePassableBlocks: false });
    if (b) {
      const l = b.block.location;
      const f = b.faceLocation;
      const distance = Math.hypot(l.x + f.x - from.x, l.y + f.y - from.y, l.z + f.z - from.z);
      if (!best || distance < best.distance) best = { distance };
    }
  } catch {
    // oladdad chunk
  }
  return best;
}

// På nära håll räknas träffen direkt: skottet skapas annars 1 block framför huvudet och kan hamna bakom målet.
export function fireShot(shooter, type, dir, speed) {
  const dim = shooter.dimension;
  const head = shooter.getHeadLocation();
  const hit = firstHit(dim, head, dir, CLOSE_RANGE, [shooter.id]);
  if (hit) return hurt(type, hit.entity, shooter);
  const bullet = dim.spawnEntity(type, { x: head.x + dir.x, y: head.y + dir.y - 0.1, z: head.z + dir.z });
  const projectile = bullet.getComponent("minecraft:projectile");
  projectile.owner = shooter;
  projectile.shoot({ x: dir.x * speed, y: dir.y * speed, z: dir.z * speed });
  flying.set(bullet.id, { entity: bullet, born: system.currentTick, v: undefined, from: head, shooter });
}

// Varje tick: håll farten (spelet bromsar annars skottet) och kolla sträckan sedan förra ticken,
// så att snabba skott inte går rakt igenom något.
system.runInterval(() => {
  for (const [id, shot] of flying) {
    const e = shot.entity;
    try {
      if (!e.isValid) {
        flying.delete(id);
        continue;
      }
      const to = e.location;
      const seg = { x: to.x - shot.from.x, y: to.y - shot.from.y, z: to.z - shot.from.z };
      const len = Math.hypot(seg.x, seg.y, seg.z);
      const hit = len > 0.01 ? firstHit(e.dimension, shot.from, { x: seg.x / len, y: seg.y / len, z: seg.z / len }, len + 0.3, [id, shot.shooter.id]) : undefined;
      shot.from = to;
      if (hit || system.currentTick - shot.born > LIFETIME_TICKS) {
        flying.delete(id);
        const type = e.typeId;
        e.remove();
        if (hit) hurt(type, hit.entity, shot.shooter);
        continue;
      }
      const now = e.getVelocity();
      if (!shot.v) {
        if (Math.hypot(now.x, now.y, now.z) > 0.01) shot.v = now;
      } else e.applyImpulse({ x: shot.v.x - now.x, y: shot.v.y - now.y, z: shot.v.z - now.z });
    } catch (err) {
      console.warn(`vapen: skott ${err}`);
      flying.delete(id);
    }
  }
}, 1);

// Skott som spelet självt träffar något med. Skottet är då oftast redan borttaget (remove_on_hit),
// så skadan får inte hänga på att det finns kvar. Sorten och skytten går ändå att läsa.
world.afterEvents.projectileHitEntity.subscribe((ev) => {
  let type;
  try {
    type = ev.projectile.typeId;
  } catch {
    return;
  }
  if (!DAMAGE[type]) return;
  try {
    if (ev.projectile.isValid) {
      flying.delete(ev.projectile.id);
      ev.projectile.remove();
    }
    hurt(type, ev.getEntityHit()?.entity, ev.source);
  } catch (e) {
    console.warn(`vapen: träff ${e}`);
  }
});

function takeAmmo(player) {
  const container = player.getComponent("minecraft:inventory").container;
  for (let i = 0; i < container.size; i++) {
    const item = container.getItem(i);
    if (item?.typeId !== AMMO) continue;
    if (item.amount > 1) {
      item.amount -= 1;
      container.setItem(i, item);
    } else container.setItem(i, undefined);
    return true;
  }
  return false;
}

function wear(player, weaponId) {
  const equip = player.getComponent("minecraft:equippable");
  const held = equip.getEquipment(EquipmentSlot.Mainhand);
  const d = held?.typeId === weaponId ? held.getComponent("minecraft:durability") : undefined;
  if (!d) return;
  if (d.damage + 1 >= d.maxDurability) {
    equip.setEquipment(EquipmentSlot.Mainhand, undefined);
    player.playSound("random.break");
  } else {
    d.damage += 1;
    equip.setEquipment(EquipmentSlot.Mainhand, held);
  }
}

world.afterEvents.itemUse.subscribe((ev) => {
  const player = ev.source;
  const weaponId = ev.itemStack?.typeId;
  const weapon = WEAPONS[weaponId];
  if (!weapon) return;
  const creative = isCreative(player);
  if (!creative && !takeAmmo(player)) {
    say(player, "algot.gun.no_ammo");
    player.playSound("random.click");
    return;
  }
  fireShot(player, weapon.projectile, player.getViewDirection(), weapon.speed);
  player.dimension.playSound("crossbow.shoot", player.location, { pitch: weapon.pitch });
  if (!creative) wear(player, weaponId);
});

// Testkrok utan spelare: /scriptevent algot:gun_test x y z pistol|rifle
// Entiteten med taggen "gun_shooter" nära platsen skjuter ett skott österut.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:gun_test") return;
  const [x, y, z, name] = ev.message.split(" ");
  const shooter = world.getDimension("overworld").getEntities({ tags: ["gun_shooter"], location: { x: Number(x), y: Number(y), z: Number(z) }, maxDistance: 3 })[0];
  const weapon = WEAPONS[`algot:${name}`];
  if (!shooter || !weapon) return console.warn("vapen test: skytt eller vapen saknas");
  fireShot(shooter, weapon.projectile, { x: 1, y: 0, z: 0 }, weapon.speed);
});
