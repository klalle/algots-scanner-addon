import { world, system, EntityDamageCause, InputButton, ButtonState } from "@minecraft/server";
import { say, give, onPlaceItem } from "./util.js";

// Placerbar kulspruta (algot:machinegun). Ägaren ställer sig bakom den, siktar och håller SMYG:
// då vrider den sig dit man tittar och skjuter snabbt. Högerklick plockar upp den.

const GUN = "algot:machinegun";
const ITEM = "algot:machinegun_item";
const DAMAGE = 6;
const RANGE = 40;
const REACH = 2.2; // så nära måste man stå
const FIRE_EVERY = 2;

onPlaceItem(ITEM, (player, target) => {
  const l = target.location;
  const gun = target.dimension.spawnEntity(GUN, { x: l.x + 0.5, y: l.y, z: l.z + 0.5 });
  gun.setDynamicProperty("owner", player.id);
  gun.teleport(gun.location, { rotation: { x: 0, y: player.getRotation().y } });
  target.dimension.playSound("random.anvil_land", gun.location);
  player.sendMessage({ translate: "algot.mg.hint" });
  return true;
});

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const { target, player } = ev;
  if (target.typeId !== GUN) return;
  ev.cancel = true;
  system.run(() => {
    if (!target.isValid) return;
    if (target.getDynamicProperty("owner") !== player.id) return say(player, "algot.mg.not_yours");
    target.remove();
    give(player, ITEM);
  });
});

// Skjut ett skott mot en punkt. Kulan är en stråle (träffar direkt) med ett spår av partiklar.
// Egna kul-entiteter krockade med varandra vid så snabb eld.
export function fire(gun, shooter, aim) {
  const dim = gun.dimension;
  const base = { x: gun.location.x, y: gun.location.y + 0.85, z: gun.location.z };
  const d = { x: aim.x - base.x, y: aim.y - base.y, z: aim.z - base.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const spread = () => (Math.random() - 0.5) * 0.02;
  const dir = { x: d.x / len + spread(), y: d.y / len + spread(), z: d.z / len + spread() };
  gun.teleport(gun.location, { facingLocation: aim });

  const wall = dim.getBlockFromRay(base, dir, { maxDistance: RANGE, includePassableBlocks: false });
  let reach = RANGE;
  if (wall) {
    const w = { x: wall.block.x + wall.faceLocation.x, y: wall.block.y + wall.faceLocation.y, z: wall.block.z + wall.faceLocation.z };
    reach = Math.hypot(w.x - base.x, w.y - base.y, w.z - base.z);
  }
  const hit = dim
    .getEntitiesFromRay(base, dir, { maxDistance: reach })
    .find((h) => h.entity.id !== gun.id && h.entity.id !== shooter.id && h.entity.getComponent("minecraft:health"));
  const end = hit ? hit.distance : reach;
  for (let t = 1.2; t < end; t += 2) {
    dim.spawnParticle("minecraft:basic_crit_particle", { x: base.x + dir.x * t, y: base.y + dir.y * t, z: base.z + dir.z * t });
  }
  hit?.entity.applyDamage(DAMAGE, { cause: EntityDamageCause.entityAttack, damagingEntity: shooter });
}

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    try {
      if (player.inputInfo.getButtonState(InputButton.Sneak) !== ButtonState.Pressed && !player.isSneaking) continue;
      const gun = player.dimension
        .getEntities({ type: GUN, location: player.location, maxDistance: REACH })
        .find((g) => g.getDynamicProperty("owner") === player.id);
      if (!gun) continue;
      const eye = player.getHeadLocation();
      const view = player.getViewDirection();
      // Man måste stå bakom: kulsprutan får inte vara bakom ryggen i förhållande till siktet.
      const aim = { x: eye.x + view.x * 30, y: eye.y + view.y * 30, z: eye.z + view.z * 30 };
      const ahead = (player.location.x - gun.location.x) * view.x + (player.location.z - gun.location.z) * view.z;
      if (ahead > 0.3) continue;
      fire(gun, player, aim);
      if (system.currentTick % 4 === 0) player.dimension.playSound("random.explode", gun.location, { volume: 0.12, pitch: 2 });
    } catch (e) {
      console.warn(`kulspruta: ${e}`);
    }
  }
}, FIRE_EVERY);

// Testkrok utan spelare: /scriptevent algot:mg_test x y z  - kulsprutan nära platsen skjuter österut i 2 s.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:mg_test") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const gun = world.getDimension("overworld").getEntities({ type: GUN, location: { x, y, z }, maxDistance: 3 })[0];
  if (!gun) return console.warn("kulspruta test: ingen kulspruta");
  let n = 0;
  const run = system.runInterval(() => {
    if (!gun.isValid || ++n > 20) return system.clearRun(run);
    fire(gun, gun, { x: gun.location.x + 12, y: gun.location.y + 1, z: gun.location.z });
  }, FIRE_EVERY);
});
