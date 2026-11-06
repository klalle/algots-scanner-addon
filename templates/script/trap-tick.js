// Fällor: levande varelser som står på ett visst block tar skada (och ev. gift). Körs var 10:e tick.
import { world, system, EntityDamageCause } from "@minecraft/server";

const TRAPS = {
  "ns:spike_trap": { damage: 3 },
  "ns:poison_trap": { damage: 3, poisonSeconds: 8 },
};
const IGNORE_TYPES = ["ns:hedgehog"];

system.runInterval(() => {
  const seen = new Set();
  for (const player of world.getAllPlayers()) {
    for (const entity of player.dimension.getEntities({ location: player.location, maxDistance: 24 })) {
      if (seen.has(entity.id)) continue;
      seen.add(entity.id);
      if (!entity.isValid || !entity.isOnGround || IGNORE_TYPES.includes(entity.typeId)) continue;
      if (!entity.getComponent("minecraft:health")) continue;
      const { x, y, z } = entity.location;
      const block = entity.dimension.getBlock({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
      const trap = block && TRAPS[block.typeId];
      if (!trap) continue;
      entity.applyDamage(trap.damage, { cause: EntityDamageCause.contact });
      if (trap.poisonSeconds) entity.addEffect("poison", trap.poisonSeconds * 20, { amplifier: 0 });
    }
  }
}, 10);