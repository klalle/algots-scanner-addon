import { world, system, ItemStack } from "@minecraft/server";

// Små hjälpfunktioner som flera skript delar.

export const STEP = {
  Up: { x: 0, y: 1, z: 0 },
  Down: { x: 0, y: -1, z: 0 },
  North: { x: 0, y: 0, z: -1 },
  South: { x: 0, y: 0, z: 1 },
  East: { x: 1, y: 0, z: 0 },
  West: { x: -1, y: 0, z: 0 },
};

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function posKey(dimId, l) {
  return `${dimId}|${l.x}|${l.y}|${l.z}`;
}

// En sparad tabell (dynamisk egenskap på världen).
export function table(name) {
  return {
    load() {
      try {
        return JSON.parse(world.getDynamicProperty(name) ?? "{}");
      } catch {
        return {};
      }
    },
    save(o) {
      world.setDynamicProperty(name, JSON.stringify(o));
    },
  };
}

export function say(player, key, args) {
  player.onScreenDisplay.setActionBar(args ? { translate: key, with: args } : { translate: key });
}

export function isCreative(player) {
  return String(player.getGameMode()).toLowerCase() === "creative";
}

// Ta ett av föremålet i handen (inte i kreativt läge).
export function useUp(player, typeId) {
  if (isCreative(player)) return;
  const inv = player.getComponent("minecraft:inventory")?.container;
  const slot = player.selectedSlotIndex;
  const item = inv?.getItem(slot);
  if (!item || item.typeId !== typeId) return;
  if (item.amount <= 1) inv.setItem(slot, undefined);
  else {
    item.amount -= 1;
    inv.setItem(slot, item);
  }
}

export function give(player, typeId, amount = 1) {
  const left = player.getComponent("minecraft:inventory")?.container?.addItem(new ItemStack(typeId, amount));
  if (left) player.dimension.spawnItem(left, player.location);
}

// Föremål som sätter ut något: högerklick på ett block. `place(player, ruta)` returnerar true om det gick.
export function onPlaceItem(typeId, place) {
  world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    if (ev.itemStack?.typeId !== typeId) return;
    ev.cancel = true;
    if (!ev.isFirstEvent) return;
    const { player, block, blockFace } = ev;
    system.run(() => {
      try {
        const target = block.dimension.getBlock(add(block.location, STEP[blockFace] ?? STEP.Up));
        if (!target?.isAir) return;
        if (place(player, target)) useUp(player, typeId);
      } catch (e) {
        console.warn(`${typeId}: ${e}`);
      }
    });
  });
}

// Raka skott: entiteten har ingen gravitation, men spelet bromsar farten framåt. Spara farten och håll den.
// Skott som inte träffar något tas bort efter 3 sekunder.
export function keepStraight(typeId) {
  const shots = new Map(); // id -> { entity, v, born }
  world.afterEvents.entitySpawn.subscribe((ev) => {
    const e = ev.entity;
    if (e.isValid && e.typeId === typeId) shots.set(e.id, { entity: e, v: undefined, born: system.currentTick });
  });
  system.runInterval(() => {
    for (const [id, shot] of shots) {
      const e = shot.entity;
      try {
        if (!e.isValid) {
          shots.delete(id);
          continue;
        }
        if (system.currentTick - shot.born > 60) {
          e.remove();
          shots.delete(id);
          continue;
        }
        const now = e.getVelocity();
        if (!shot.v) {
          if (Math.hypot(now.x, now.y, now.z) > 0.01) shot.v = now;
        } else e.applyImpulse({ x: shot.v.x - now.x, y: shot.v.y - now.y, z: shot.v.z - now.z });
      } catch {
        shots.delete(id);
      }
    }
  }, 1);
}
