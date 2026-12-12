import { world, system } from "@minecraft/server";
import { STEP, add, posKey, table, say } from "./util.js";
import { playFilm } from "./film.js";

// Överlevnadsläget:
//   dag 10  en film spelas upp: mutanterna är på väg. 5 dagar att säkra huset.
//   dag 15  mutanterna kommer, i vågor. Varje dag blir det svårare, och nya sorter dyker upp.
//   dag 25  giftig rök, men bara på natten. Man måste vara nära en fläkt eller ventilation.
//
// Kommandon (kräver fusk):
//   /scriptevent algot:day 15        hoppa till en dag
//   /scriptevent algot:film          spela filmen igen
//   /scriptevent algot:apocalypse off|on|reset
//   /scriptevent algot:wave          en våg direkt

const FILM_DAY = 10;
const ATTACK_DAY = 15;
const SMOKE_DAY = ATTACK_DAY + 10;
const RUNNER_DAY = 17;
const BRUTE_DAY = 20;
const GIANT_DAY = 30;

const FAN_RADIUS = 7;
const VENT_RADIUS = 16;
const DUCT_RADIUS = 5;
const MAX_DUCTS = 120;
const FOG = "algot_smoke";

const NIGHT_WAVE_TICKS = 20 * 40;
const DAY_WAVE_TICKS = 20 * 150;
const FOREVER = 20000000;

const cleaners = table("apoc:cleaners"); // plats -> { dim, x, y, z, type }
const NEIGHBOURS = Object.values(STEP);

// ---------- dagräknare ----------

// "Dag" räknas från första gången addonet laddades i världen (i en ny värld = världens dag).
function currentDay() {
  let start = world.getDynamicProperty("apoc:start");
  if (start === undefined) {
    start = world.getDay();
    world.setDynamicProperty("apoc:start", start);
  }
  return world.getDay() - start;
}

function setDay(day) {
  world.setDynamicProperty("apoc:start", world.getDay() - day);
  world.setDynamicProperty("apoc:announced", undefined);
}

// Natt: samma tider som monstervågorna räknar.
export function isNight(time = world.getTimeOfDay()) {
  return time > 12500 && time < 23500;
}

const enabled = () => world.getDynamicProperty("apoc:off") !== true;
const runId = () => world.getDynamicProperty("apoc:run") ?? 1;

function tell(player, key, ...values) {
  player.sendMessage(values.length ? { translate: key, with: values.map(String) } : { translate: key });
}

function announce(day) {
  for (const p of world.getAllPlayers()) {
    if (day > FILM_DAY && day < ATTACK_DAY) tell(p, "algot.day.prepare", day, ATTACK_DAY - day);
    if (day >= ATTACK_DAY) {
      tell(p, "algot.day.attack", day, day - ATTACK_DAY + 1);
      p.playSound("mob.wither.spawn", { volume: 0.3 });
    }
    if (day === RUNNER_DAY) tell(p, "algot.day.new_runner");
    if (day === BRUTE_DAY) tell(p, "algot.day.new_brute");
    if (day === GIANT_DAY) tell(p, "algot.day.new_giant");
    if (day >= SMOKE_DAY - 5 && day < SMOKE_DAY) tell(p, "algot.day.smoke_soon", SMOKE_DAY - day);
    if (day === SMOKE_DAY) tell(p, "algot.day.smoke");
  }
}

// Dagbyte och filmen (även för den som loggar in efter dag 10).
system.runInterval(() => {
  if (!enabled() || world.getAllPlayers().length === 0) return;
  const day = currentDay();
  if (world.getDynamicProperty("apoc:announced") !== day) {
    world.setDynamicProperty("apoc:announced", day);
    if (day !== FILM_DAY) announce(day);
  }
  if (day < FILM_DAY) return;
  for (const p of world.getAllPlayers()) {
    if (p.getDynamicProperty("apoc:seen") === runId()) continue;
    p.setDynamicProperty("apoc:seen", runId());
    playFilm(p, FILM_DAY);
  }
}, 40);

// ---------- mutantvågor ----------

function waveTypes(day) {
  const list = ["algot:mutant", "algot:mutant", "algot:mutant"];
  if (day >= RUNNER_DAY) list.push("algot:mutant_runner", "algot:mutant_runner");
  if (day >= BRUTE_DAY) list.push("algot:mutant_brute");
  return list;
}

// Gör ett monster starkare ju längre tiden går.
function strengthen(mob, level) {
  const health = Math.min(9, Math.floor(level / 2));
  const strength = Math.min(4, Math.floor(level / 5));
  const speed = Math.min(2, Math.floor(level / 8));
  const opt = (amplifier) => ({ amplifier, showParticles: false });
  if (health > 0) mob.addEffect("health_boost", FOREVER, opt(health - 1));
  if (strength > 0) mob.addEffect("strength", FOREVER, opt(strength - 1));
  if (speed > 0) mob.addEffect("speed", FOREVER, opt(speed - 1));
  mob.addEffect("fire_resistance", FOREVER, opt(0));
  system.runTimeout(() => {
    if (mob.isValid) mob.getComponent("minecraft:health")?.resetToMaxValue();
  }, 2);
}

function spawnSpot(dim, center) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 18 + Math.random() * 14;
    const x = Math.floor(center.x + Math.cos(a) * r);
    const z = Math.floor(center.z + Math.sin(a) * r);
    try {
      const top = dim.getTopmostBlock({ x, z });
      if (!top || top.isLiquid || top.typeId.includes("leaves")) continue;
      if (Math.abs(top.y - center.y) > 24) continue;
      return { x: x + 0.5, y: top.y + 1, z: z + 0.5 };
    } catch {
      // inte laddat
    }
  }
  return undefined;
}

export function spawnWave(dim, center, day) {
  const level = Math.max(0, day - ATTACK_DAY);
  const near = dim.getEntities({ location: center, maxDistance: 64, families: ["algot_mutant"] }).length;
  const cap = Math.min(24, 6 + level);
  let count = Math.min(2 + Math.floor(level / 2), 10, cap - near);
  const types = waveTypes(day);
  const chosen = [];
  while (count-- > 0) chosen.push(types[Math.floor(Math.random() * types.length)]);
  // En jätte åt gången.
  if (day >= GIANT_DAY && dim.getEntities({ location: center, maxDistance: 96, type: "algot:mutant_giant" }).length === 0) {
    chosen.push("algot:mutant_giant");
  }
  let spawned = 0;
  for (const type of chosen) {
    const spot = spawnSpot(dim, center);
    if (!spot) continue;
    strengthen(dim.spawnEntity(type, spot), level);
    spawned++;
  }
  if (spawned) console.warn(`apoc: våg dag ${day}: ${spawned} mutanter`);
  return spawned;
}

let lastWave = 0;
let warnedPeaceful = -1;
system.runInterval(() => {
  if (!enabled()) return;
  const day = currentDay();
  if (day < ATTACK_DAY) return;
  const night = isNight();
  if (system.currentTick - lastWave < (night ? NIGHT_WAVE_TICKS : DAY_WAVE_TICKS)) return;
  lastWave = system.currentTick;
  for (const p of world.getAllPlayers()) {
    if (p.dimension.id !== "minecraft:overworld") continue;
    try {
      spawnWave(p.dimension, p.location, day);
    } catch (e) {
      if (String(e).includes("peaceful")) {
        if (warnedPeaceful !== day) tell(p, "algot.apoc.peaceful");
        warnedPeaceful = day;
      } else console.warn(`apoc: våg ${e}`);
    }
  }
}, 100);

// Bjässar och jättar slår sönder svaga block mellan sig och spelaren.
const WEAK = /(planks|glass|dirt$|grass_block|wool|wooden_door|_door$|fence|_log$|leaves|bamboo|hay_block)/;

function isWeak(typeId) {
  return typeId.startsWith("minecraft:") && !typeId.includes("iron") && !typeId.includes("copper") && WEAK.test(typeId);
}

export function smash(mob, target) {
  const l = mob.location;
  const dx = target.x - l.x;
  const dz = target.z - l.z;
  const len = Math.hypot(dx, dz) || 1;
  const height = mob.typeId === "algot:mutant_giant" ? 4 : 3;
  let broken = 0;
  for (const reach of [1, 2]) {
    for (let h = 0; h < height && broken < 3; h++) {
      const b = mob.dimension.getBlock({
        x: Math.floor(l.x + (dx / len) * reach),
        y: Math.floor(l.y) + h,
        z: Math.floor(l.z + (dz / len) * reach),
      });
      if (!b || !isWeak(b.typeId)) continue;
      mob.dimension.playSound("mob.zombie.woodbreak", b.location);
      b.setType("minecraft:air");
      broken++;
    }
  }
  return broken;
}

system.runInterval(() => {
  if (!enabled()) return;
  const dim = world.getDimension("overworld");
  for (const type of ["algot:mutant_brute", "algot:mutant_giant"]) {
    for (const mob of dim.getEntities({ type })) {
      try {
        const p = dim.getPlayers({ location: mob.location, maxDistance: 24, closest: 1 })[0];
        if (p && String(p.getGameMode()).toLowerCase() !== "creative") smash(mob, p.location);
      } catch (e) {
        console.warn(`apoc: slå sönder ${e}`);
      }
    }
  }
}, 40);

// ---------- fläktar och ventilation ----------

const CLEANERS = new Set(["algot:fan", "algot:ventilation"]);

export function addCleaner(block) {
  const all = cleaners.load();
  const l = block.location;
  all[posKey(block.dimension.id, l)] = { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, type: block.typeId };
  cleaners.save(all);
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (CLEANERS.has(ev.block.typeId)) addCleaner(ev.block);
});

// Ventilationsrör som sitter ihop med aggregatet för den rena luften vidare.
function ducts(unit) {
  const dim = unit.dimension;
  const seen = new Set();
  const found = [];
  const queue = [unit.location];
  while (queue.length && found.length < MAX_DUCTS) {
    const from = queue.shift();
    for (const s of NEIGHBOURS) {
      const next = add(from, s);
      const key = posKey(dim.id, next);
      if (seen.has(key)) continue;
      seen.add(key);
      if (dim.getBlock(next)?.typeId !== "algot:air_duct") continue;
      found.push(next);
      queue.push(next);
    }
  }
  return found;
}

// Alla platser med ren luft: { dim, x, y, z, r }.
export function cleanZones() {
  const all = cleaners.load();
  const zones = [];
  let changed = false;
  for (const [key, c] of Object.entries(all)) {
    let block;
    try {
      block = world.getDimension(c.dim).getBlock(c);
    } catch {
      block = undefined;
    }
    if (block && block.typeId !== c.type) {
      delete all[key];
      changed = true;
      continue;
    }
    const centre = (l, r) => ({ dim: c.dim, x: l.x + 0.5, y: l.y + 0.5, z: l.z + 0.5, r });
    zones.push(centre(c, c.type === "algot:ventilation" ? VENT_RADIUS : FAN_RADIUS));
    if (block && c.type === "algot:ventilation") for (const d of ducts(block)) zones.push(centre(d, DUCT_RADIUS));
  }
  if (changed) cleaners.save(all);
  return zones;
}

export function isClean(zones, dimId, l) {
  return zones.some((z) => z.dim === dimId && Math.hypot(l.x - z.x, l.y + 1 - z.y, l.z - z.z) <= z.r);
}

// ---------- giftig rök ----------

const fogged = new Set();

function fog(player, on) {
  if (on === fogged.has(player.id)) return;
  player.runCommand(on ? `fog @s push algot:toxic_fog ${FOG}` : `fog @s remove ${FOG}`);
  if (on) fogged.add(player.id);
  else fogged.delete(player.id);
}

// Ta bort dimma som kan ha blivit kvar från förra gången.
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  system.runTimeout(() => {
    if (!ev.player.isValid) return;
    ev.player.runCommand(`fog @s remove ${FOG}`);
    fogged.delete(ev.player.id);
  }, 20);
});

let smokeRound = 0;
system.runInterval(() => {
  const day = currentDay();
  const active = enabled() && day >= SMOKE_DAY && isNight();
  if (!active && fogged.size === 0) return;
  smokeRound++;
  const zones = active ? cleanZones() : [];
  for (const p of world.getAllPlayers()) {
    try {
      const mode = String(p.getGameMode()).toLowerCase();
      const clean = !active || p.dimension.id !== "minecraft:overworld" || isClean(zones, p.dimension.id, p.location);
      if (clean) {
        if (fogged.has(p.id)) say(p, enabled() && day >= SMOKE_DAY && !isNight() ? "algot.smoke.gone" : "algot.smoke.clean");
        fog(p, false);
        continue;
      }
      fog(p, true);
      for (let i = 0; i < 6; i++) {
        const spot = {
          x: p.location.x + (Math.random() - 0.5) * 12,
          y: p.location.y + Math.random() * 3,
          z: p.location.z + (Math.random() - 0.5) * 12,
        };
        p.spawnParticle("minecraft:campfire_smoke_particle", spot);
      }
      if (mode === "creative" || mode === "spectator") continue;
      // Skada var 4:e sekund, mer ju längre tiden går.
      if (smokeRound % 4 === 0) {
        p.applyDamage(Math.min(5, 1 + Math.floor((day - SMOKE_DAY) / 4)), { cause: "magic" });
        p.addEffect("nausea", 20 * 5, { showParticles: false });
        say(p, "algot.smoke.cough");
      }
    } catch (e) {
      console.warn(`apoc: rök ${e}`);
    }
  }
}, 20);

// ---------- kommandon ----------

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const arg = ev.message.trim();
  const players = world.getAllPlayers();
  switch (ev.id) {
    case "algot:day":
      if (/^\d+$/.test(arg)) setDay(Number(arg));
      console.warn(`apoc: dag ${currentDay()}`);
      break;
    case "algot:film":
      for (const p of players) playFilm(p, FILM_DAY);
      break;
    case "algot:apocalypse":
      if (arg === "reset") {
        setDay(0);
        world.setDynamicProperty("apoc:off", undefined);
        world.setDynamicProperty("apoc:run", runId() + 1);
      } else world.setDynamicProperty("apoc:off", arg === "off" ? true : undefined);
      for (const p of players) tell(p, enabled() ? "algot.apoc.on" : "algot.apoc.off");
      break;
    case "algot:wave":
      for (const p of players) spawnWave(p.dimension, p.location, Math.max(ATTACK_DAY, currentDay()));
      break;
    // Testkrok utan spelare: /scriptevent algot:apoc_test x y z
    case "algot:apoc_test": {
      const [x, y, z] = arg.split(" ").map(Number);
      const dim = world.getDimension("overworld");
      const wall = dim.getBlock({ x: x + 6, y, z });
      if (wall?.typeId === "algot:ventilation") addCleaner(wall);
      const zones = cleanZones();
      const at = (dx) => isClean(zones, dim.id, { x: x + dx, y, z });
      console.warn(`apoc test: ren luft vid +6=${at(6)} +30 (via rör)=${at(30)} +50=${at(50)}`);
      const brute = dim.getEntities({ type: "algot:mutant_brute", location: { x, y, z }, maxDistance: 8 })[0];
      if (brute) console.warn(`apoc test: bjässen slog sönder ${smash(brute, { x: x - 10, y, z })} block`);
      console.warn(`apoc test: dag ${currentDay()}, våg med ${spawnWave(dim, { x, y, z }, 32)} mutanter`);
      break;
    }
  }
});
