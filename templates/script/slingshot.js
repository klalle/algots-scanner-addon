// Skjut en projektil med högerklick, förbruka ammunition och slit på föremålet.
import { world, EquipmentSlot } from "@minecraft/server";

const WEAPON = "ns:slingshot";
const AMMO = "ns:ball"; // föremålet i inventariet
const PROJECTILE = "ns:ball"; // entiteten som flyger (kan ha samma id som föremålet)
const SPEED = 2.2;

function takeAmmo(player) {
  const container = player.getComponent("minecraft:inventory").container;
  for (let i = 0; i < container.size; i++) {
    const item = container.getItem(i);
    if (item?.typeId !== AMMO) continue;
    if (item.amount > 1) {
      item.amount -= 1;
      container.setItem(i, item);
    } else {
      container.setItem(i, undefined);
    }
    return true;
  }
  return false;
}

world.afterEvents.itemUse.subscribe((ev) => {
  const player = ev.source;
  if (ev.itemStack?.typeId !== WEAPON) return;

  const creative = player.getGameMode() === "Creative";
  if (!creative && !takeAmmo(player)) {
    player.onScreenDisplay.setActionBar({ translate: "ns.no_ammo" });
    return;
  }

  const dir = player.getViewDirection();
  const head = player.getHeadLocation();
  const ball = player.dimension.spawnEntity(PROJECTILE, { x: head.x + dir.x, y: head.y + dir.y - 0.1, z: head.z + dir.z });
  const projectile = ball.getComponent("minecraft:projectile");
  projectile.owner = player;
  projectile.shoot({ x: dir.x * SPEED, y: dir.y * SPEED, z: dir.z * SPEED });
  player.playSound("random.bow");

  if (!creative) {
    const equip = player.getComponent("minecraft:equippable");
    const held = equip.getEquipment(EquipmentSlot.Mainhand);
    if (held?.typeId === WEAPON) {
      const d = held.getComponent("minecraft:durability");
      if (d.damage + 1 >= d.maxDurability) {
        equip.setEquipment(EquipmentSlot.Mainhand, undefined);
        player.playSound("random.break");
      } else {
        d.damage += 1;
        equip.setEquipment(EquipmentSlot.Mainhand, held);
      }
    }
  }
});