import { world, system } from "@minecraft/server";

// Endast för labbservern (ligger i dev/, aldrig i addons/, så det hamnar inte i .mcaddon).
// Ändra till din egen namnrymd för att logga dina entiteter:
const NAMESPACE = "algot:";

// Tiden går som vanligt (överlevnadsläget räknar dagar), men vädret hålls klart.
// gamerule sparas i världen, därför slås dygnet på uttryckligen. Körs vid start och varje minut.
function setWorldRules() {
  const overworld = world.getDimension("overworld");
  for (const cmd of ["gamerule doDaylightCycle true", "gamerule doWeatherCycle false", "weather clear"]) {
    try {
      overworld.runCommand(cmd);
    } catch (e) {
      console.warn(`dev-tools: '${cmd}' misslyckades: ${e}`);
    }
  }
}

world.afterEvents.worldLoad.subscribe(() => {
  setWorldRules();
  try {
    console.warn(`dev-tools: svårighet=${world.getDifficulty()} dag=${world.getDay()} tid=${world.getTimeOfDay()}`);
  } catch (e) {
    console.warn(`dev-tools: kunde inte läsa svårighet/tid: ${e}`);
  }
  try {
    world.gameRules.doMobSpawning = true;
    console.warn(`dev-tools: doMobSpawning=${world.gameRules.doMobSpawning}`);
  } catch (e) {
    console.warn(`dev-tools: kunde inte läsa/sätta doMobSpawning: ${e}`);
  }
});
system.runInterval(setWorldRules, 20 * 60);
// Visar i loggen att klockan faktiskt går.
system.runTimeout(() => console.warn(`dev-tools: efter 10 s: dag=${world.getDay()} tid=${world.getTimeOfDay()}`), 200);

// Felsökning av spawn: var står spelaren, vilka djur finns nära och vilken terräng omger hen?
// (Ytblock som gräs, löv, sand eller snö visar ungefär vilket biom det är. Loggas var 30:e sekund.)
function describeSurroundings() {
  for (const player of world.getAllPlayers()) {
    const { x, y, z } = player.location;
    const dim = player.dimension;
    const surface = {};
    for (let dx = -24; dx <= 24; dx += 4) {
      for (let dz = -24; dz <= 24; dz += 4) {
        try {
          const block = dim.getTopmostBlock({ x: Math.floor(x) + dx, z: Math.floor(z) + dz });
          if (block) {
            const id = block.typeId.replace("minecraft:", "");
            surface[id] = (surface[id] ?? 0) + 1;
          }
        } catch {
          // ej laddad chunk
        }
      }
    }
    const mobs = {};
    for (const e of dim.getEntities({ location: player.location, maxDistance: 64 })) {
      if (e.typeId === "minecraft:player") continue;
      const id = e.typeId.replace("minecraft:", "");
      mobs[id] = (mobs[id] ?? 0) + 1;
    }
    console.warn(`dev-tools: ${player.name} at ${Math.floor(x)},${Math.floor(y)},${Math.floor(z)} surface=${JSON.stringify(surface)} mobs64=${JSON.stringify(mobs)}`);
  }
}
system.runInterval(describeSurroundings, 20 * 30);

// Logga varje gång en entitet från din namnrymd uppstår (orsak + plats), så ser du om naturlig spawn fungerar.
world.afterEvents.entitySpawn.subscribe((ev) => {
  if (!ev.entity.typeId.startsWith(NAMESPACE)) return;
  const { x, y, z } = ev.entity.location;
  console.warn(`dev-tools: ${ev.entity.typeId} spawned cause=${ev.cause} at ${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`);
});