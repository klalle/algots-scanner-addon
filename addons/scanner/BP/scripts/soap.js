import { world, system, EntityDamageCause } from "@minecraft/server";

// Diskmedel (algot:soap): en tunn pöl. Den som går på den halkar, ramlar och förlorar HEARTS_LOST hjärtan.
// (1 hjärta = 2 hälsopoäng. Ändra HEARTS_LOST för att justera.)

const SOAP = "algot:soap";
const HEARTS_LOST = 6;
const COOLDOWN_TICKS = 60;

const lastSlip = new Map(); // playerId -> tick

function slip(player) {
  const now = system.currentTick;
  lastSlip.set(player.id, now);
  const v = player.getVelocity();
  const dim = player.dimension;
  dim.playSound("mob.slime.big", player.location);
  player.onScreenDisplay.setActionBar({ translate: "algot.soap.slipped" });
  // Halka framåt, kasta lite uppåt, ramla och bli yr en stund.
  try {
    player.applyKnockback({ x: v.x * 6, z: v.z * 6 }, 0.35);
  } catch (e) {
    console.warn(`soap: knockback ${e}`);
  }
  player.addEffect("slowness", 40, { amplifier: 2, showParticles: false });
  try {
    player.applyDamage(HEARTS_LOST * 2, { cause: EntityDamageCause.fall });
  } catch {
    player.applyDamage(HEARTS_LOST * 2);
  }
}

system.runInterval(() => {
  const now = system.currentTick;
  for (const p of world.getAllPlayers()) {
    try {
      if (!p.isOnGround) continue;
      if (now - (lastSlip.get(p.id) ?? -1000) < COOLDOWN_TICKS) continue;
      const l = p.location;
      const b = p.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) });
      if (b?.typeId === SOAP) slip(p);
    } catch (e) {
      console.warn(`soap: ${e}`);
    }
  }
}, 2);
