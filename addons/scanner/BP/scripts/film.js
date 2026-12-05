import { world, system, InputPermissionCategory } from "@minecraft/server";

// "Filmen": Bedrock kan inte spela upp videofiler, så den görs i spelet. Kameran lyfts från spelaren,
// mutantstatister vandrar mot kameran och stora textrutor berättar vad som händer. Ca 16 sekunder.

const ACTORS = ["algot:film_mutant", "algot:film_brute"];
const LENGTH = 20 * 16;
const SCENES = [
  { tick: 15, n: 1, sound: "ambient.weather.thunder" },
  { tick: 85, n: 2, sound: "mob.zombie.say" },
  { tick: 155, n: 3, sound: "mob.enderdragon.growl" },
  { tick: 235, n: 4, sound: "note.bell" },
];

const filming = new Map(); // spelare -> statister

function lock(player, locked) {
  player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, !locked);
  player.inputPermissions.setPermissionCategory(InputPermissionCategory.Camera, !locked);
  player.setDynamicProperty("apoc:filming", locked ? true : undefined);
}

function groundAt(dim, x, z, fallback) {
  try {
    const top = dim.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) });
    return top ? top.y + 1 : fallback;
  } catch {
    return fallback;
  }
}

export function playFilm(player, day) {
  if (filming.has(player.id)) return;
  const actors = [];
  filming.set(player.id, actors);
  try {
    const dim = player.dimension;
    const p = { ...player.location };
    const yaw = (player.getRotation().y * Math.PI) / 180;
    const f = { x: -Math.sin(yaw), z: Math.cos(yaw) }; // framåt
    const side = { x: f.z, z: -f.x };
    const camera = { x: p.x, y: groundAt(dim, p.x, p.z, p.y) + 2.5, z: p.z };
    const look = { x: p.x + f.x * 12, z: p.z + f.z * 12 };
    const ground = groundAt(dim, look.x, look.z, p.y);

    lock(player, true);
    player.addEffect("resistance", LENGTH + 40, { amplifier: 255, showParticles: false });
    player.camera.fade({ fadeTime: { fadeInTime: 0.4, holdTime: 0.4, fadeOutTime: 0.8 }, fadeColor: { red: 0, green: 0, blue: 0 } });

    system.runTimeout(() => {
      if (!player.isValid) return;
      player.camera.setCamera("minecraft:free", { location: camera, facingLocation: { x: look.x, y: ground + 1.2, z: look.z } });
      [-5, -3, -1, 1, 3, 5, 0].forEach((offset, i) => {
        const far = i === 6 ? 22 : 15 + (i % 3) * 2;
        const x = p.x + f.x * far + side.x * offset;
        const z = p.z + f.z * far + side.z * offset;
        try {
          actors.push(dim.spawnEntity(ACTORS[i === 6 ? 1 : 0], { x, y: groundAt(dim, x, z, ground), z }));
        } catch (e) {
          console.warn(`film: statist ${e}`);
        }
      });
    }, 8);

    let t = 0;
    const run = system.runInterval(() => {
      t += 1;
      try {
        if (!player.isValid) throw new Error("spelaren lämnade");
        for (const a of actors) {
          if (!a.isValid) continue;
          const l = a.location;
          const x = l.x - f.x * 0.03;
          const z = l.z - f.z * 0.03;
          a.teleport({ x, y: l.y, z }, { facingLocation: { x: camera.x, y: l.y, z: camera.z } });
        }
        const scene = SCENES.find((s) => s.tick === t);
        if (scene) {
          player.onScreenDisplay.setTitle(
            { translate: `algot.film.${scene.n}`, with: [String(day)] },
            { subtitle: { translate: `algot.film.${scene.n}s` }, fadeInDuration: 8, stayDuration: 50, fadeOutDuration: 10 },
          );
          player.playSound(scene.sound);
        }
        if (t < LENGTH) return;
      } catch (e) {
        console.warn(`film: ${e}`);
      }
      system.clearRun(run);
      for (const a of actors) if (a.isValid) a.remove();
      filming.delete(player.id);
      if (player.isValid) {
        player.camera.clear();
        lock(player, false);
      }
    }, 1);
    console.warn(`film: spelas upp för ${player.name}`);
  } catch (e) {
    console.warn(`film: kunde inte starta ${e}`);
    filming.delete(player.id);
    if (player.isValid) lock(player, false);
  }
}

// Försvann spelaren mitt i filmen: ge tillbaka styrningen när hen kommer tillbaka.
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn || ev.player.getDynamicProperty("apoc:filming") !== true) return;
  ev.player.camera.clear();
  lock(ev.player, false);
  // Visa filmen igen från början.
  ev.player.setDynamicProperty("apoc:seen", undefined);
});

// Statister som blivit kvar (servern stängdes under filmen) tas bort.
system.runInterval(() => {
  const busy = new Set([...filming.values()].flat().map((a) => a.id));
  for (const type of ACTORS) {
    for (const a of world.getDimension("overworld").getEntities({ type })) if (!busy.has(a.id)) a.remove();
  }
}, 20 * 10);
