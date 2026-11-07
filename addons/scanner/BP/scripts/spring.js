import { world, system } from "@minecraft/server";

// Fjäder (algot:spring): lägg en matta (valfri färg, vanilla) ovanpå fjädern. Den som går på mattan
// skjuts ca 70 block rakt upp och faller sedan ner igen utan att ta skada.
// Uppskjutet görs med effekten levitation (jämn stigning) som släpps efter LIFT_TICKS; skriptet loggar
// hur högt spelaren faktiskt kom ("spring: toppen ... block") så att LIFT_TICKS/LEVITATION_AMP kan justeras.

const SPRING = "algot:spring";
const LEVITATION_AMP = 19;
const LIFT_TICKS = 78;
const SAFE_TICKS = 20 * 12; // skadeskydd (motstånd) under flygningen och nedfärden
const COOLDOWN_TICKS = 40;

const flights = new Map(); // playerId -> { startY, maxY, start, player }
const lastLaunch = new Map();

function isCarpet(block) {
  const id = block?.typeId ?? "";
  return id === "minecraft:carpet" || id.endsWith("_carpet");
}

function launch(player) {
  const now = system.currentTick;
  lastLaunch.set(player.id, now);
  player.addEffect("levitation", LIFT_TICKS, { amplifier: LEVITATION_AMP, showParticles: false });
  player.addEffect("resistance", SAFE_TICKS, { amplifier: 4, showParticles: false });
  player.dimension.playSound("firework.launch", player.location);
  player.dimension.spawnParticle("minecraft:basic_smoke_particle", player.location);
  flights.set(player.id, { player, startY: player.location.y, maxY: player.location.y, start: now });
}

system.runInterval(() => {
  const now = system.currentTick;

  for (const p of world.getAllPlayers()) {
    try {
      if (flights.has(p.id)) continue;
      if (!p.isOnGround) continue;
      if (now - (lastLaunch.get(p.id) ?? -1000) < COOLDOWN_TICKS) continue;
      const l = p.location;
      const bx = Math.floor(l.x);
      const bz = Math.floor(l.z);
      const by = Math.floor(l.y);
      const carpet = p.dimension.getBlock({ x: bx, y: by, z: bz });
      if (!isCarpet(carpet)) continue;
      const below = p.dimension.getBlock({ x: bx, y: by - 1, z: bz });
      if (below?.typeId !== SPRING) continue;
      launch(p);
    } catch (e) {
      console.warn(`spring: ${e}`);
    }
  }

  // Följ flygningen: mät toppen och släpp skyddet när spelaren landat.
  for (const [id, f] of [...flights.entries()]) {
    try {
      if (!f.player.isValid) {
        flights.delete(id);
        continue;
      }
      f.maxY = Math.max(f.maxY, f.player.location.y);
      const landed = f.player.isOnGround && now - f.start > LIFT_TICKS + 10;
      if (landed || now - f.start > SAFE_TICKS) {
        console.warn(`spring: toppen ${(f.maxY - f.startY).toFixed(1)} block över starten`);
        if (landed) f.player.removeEffect("resistance"); // skyddet behövs inte efter landningen
        flights.delete(id);
      }
    } catch (e) {
      console.warn(`spring: flygning ${e}`);
      flights.delete(id);
    }
  }
}, 2);
