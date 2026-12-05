import { world, system, EntityDamageCause, InputButton, ButtonState } from "@minecraft/server";
import { posKey, table } from "./util.js";
import { shootRay, aimBlock, muzzle } from "./gunblock.js";

// Placerbar kulspruta (blocket algot:machinegun). Ägaren ställer sig bakom den, siktar och håller SMYG:
// då vrider den sig dit man tittar och skjuter snabbt. Den tas bort genom att slå sönder den.

const GUN = "algot:machinegun";
const DAMAGE = 6;
const RANGE = 40;
const REACH = 2.2; // så nära måste man stå
const HEIGHT = 0.85;
const FIRE_EVERY = 2;

const guns = table("scanner:guns"); // plats -> { dim, x, y, z, owner }

export function addGun(block, owner, view) {
  const all = guns.load();
  const l = block.location;
  all[posKey(block.dimension.id, l)] = { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, owner };
  guns.save(all);
  aimBlock(block, view);
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId !== GUN) return;
  addGun(ev.block, ev.player.id, ev.player.getViewDirection());
  ev.player.sendMessage({ translate: "algot.mg.hint" });
});

// Skjut ett skott mot en punkt. Kulan är en stråle (träffar direkt) med ett spår av partiklar.
export function fire(block, shooter, aim) {
  const base = muzzle(block, HEIGHT, aim);
  const spread = () => (Math.random() - 0.5) * 0.02;
  const dir = { x: base.dir.x + spread(), y: base.dir.y + spread(), z: base.dir.z + spread() };
  aimBlock(block, dir);
  const target = shootRay(block.dimension, base.from, dir, RANGE, shooter?.id);
  target?.applyDamage(DAMAGE, shooter?.isValid ? { cause: EntityDamageCause.entityAttack, damagingEntity: shooter } : { cause: EntityDamageCause.entityAttack });
}

system.runInterval(() => {
  const sneaking = world
    .getAllPlayers()
    .filter((p) => p.isSneaking || p.inputInfo.getButtonState(InputButton.Sneak) === ButtonState.Pressed);
  if (sneaking.length === 0) return;
  const all = guns.load();
  for (const player of sneaking) {
    for (const [key, g] of Object.entries(all)) {
      if (g.owner !== player.id || g.dim !== player.dimension.id) continue;
      const l = player.location;
      if (Math.hypot(l.x - g.x - 0.5, l.z - g.z - 0.5) > REACH || Math.abs(l.y - g.y) > 1.5) continue;
      try {
        const block = player.dimension.getBlock(g);
        if (!block) continue;
        if (block.typeId !== GUN) {
          delete all[key];
          guns.save(all);
          continue;
        }
        const eye = player.getHeadLocation();
        const view = player.getViewDirection();
        // Man måste stå bakom: kulsprutan får inte vara bakom ryggen i förhållande till siktet.
        if ((l.x - g.x - 0.5) * view.x + (l.z - g.z - 0.5) * view.z > 0.3) continue;
        fire(block, player, { x: eye.x + view.x * 30, y: eye.y + view.y * 30, z: eye.z + view.z * 30 });
        if (system.currentTick % 4 === 0) player.dimension.playSound("random.explode", block.location, { volume: 0.12, pitch: 2 });
        break;
      } catch (e) {
        console.warn(`kulspruta: ${e}`);
      }
    }
  }
}, FIRE_EVERY);

// Testkrok utan spelare: /scriptevent algot:mg_test x y z  - kulsprutan på platsen skjuter österut i 2 s.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:mg_test") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const block = world.getDimension("overworld").getBlock({ x, y, z });
  if (block?.typeId !== GUN) return console.warn("kulspruta test: ingen kulspruta");
  addGun(block, "test", { x: 1, y: 0, z: 0 });
  let n = 0;
  const run = system.runInterval(() => {
    if (++n > 20) return system.clearRun(run);
    fire(block, undefined, { x: x + 12.5, y: y + 1, z: z + 0.5 });
  }, FIRE_EVERY);
});
