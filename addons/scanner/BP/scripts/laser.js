import { world, system } from "@minecraft/server";

// Laser (algot:laser): en sändare som skickar en röd stråle rakt fram (åt blockets cardinal_direction)
// tills den träffar ett fast block. Den som går genom strålen börjar brinna. Den som la ut lasern
// är immun. Strålen sitter 0,5 block över sändarens fot: man kan hoppa över den.

const LASER = "algot:laser";
const KEY = "scanner:lasers";
const MAX_LEN = 24;
const BURN_SECONDS = 5;
const COOLDOWN_TICKS = 40; // samma offer tänds inte om oftare än så
const HALF_WIDTH = 0.55; // hur nära strålen i sidled räknas som "genom"

const DIRS = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: 1, z: 0 },
  west: { x: -1, z: 0 },
};

const lastBurn = new Map(); // entity.id -> tick

function posKey(dimId, l) {
  return `${dimId}|${l.x}|${l.y}|${l.z}`;
}

function load() {
  try {
    return JSON.parse(world.getDynamicProperty(KEY) ?? "{}");
  } catch {
    return {};
  }
}

function save(o) {
  world.setDynamicProperty(KEY, JSON.stringify(o));
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId !== LASER) return;
  const l = ev.block.location;
  const lasers = load();
  lasers[posKey(ev.block.dimension.id, l)] = {
    dim: ev.block.dimension.id,
    x: l.x,
    y: l.y,
    z: l.z,
    dir: ev.block.permutation.getState("minecraft:cardinal_direction") ?? "north",
    owner: ev.player.id,
  };
  save(lasers);
});

world.afterEvents.playerBreakBlock.subscribe((ev) => {
  if (ev.brokenBlockPermutation.type.id !== LASER) return;
  const lasers = load();
  delete lasers[posKey(ev.block.dimension.id, ev.block.location)];
  save(lasers);
});

// Strålens längd: antal block framåt tills ett fast block (eller MAX_LEN).
function beamLength(dim, l, d) {
  let len = 0;
  for (let i = 1; i <= MAX_LEN; i++) {
    const b = dim.getBlock({ x: l.x + d.x * i, y: l.y, z: l.z + d.z * i });
    if (!b) break; // ej laddad
    if (!b.isAir && !b.isLiquid && b.typeId !== "minecraft:tripwire") break;
    len = i;
  }
  return len;
}

let particleName = null;
const PARTICLES = ["minecraft:redstone_wire_dust_particle", "minecraft:basic_flame_particle"];

function spark(dim, p) {
  if (particleName) {
    try {
      dim.spawnParticle(particleName, p);
    } catch {
      /* ignoreras */
    }
    return;
  }
  for (const n of PARTICLES) {
    try {
      dim.spawnParticle(n, p);
      particleName = n;
      console.warn(`laser: partikel ${n}`);
      return;
    } catch {
      /* prova nästa */
    }
  }
}

function tickLaser(L) {
  const dim = world.getDimension(L.dim);
  const d = DIRS[L.dir] ?? DIRS.north;
  const base = dim.getBlock(L);
  if (!base) return true; // ej laddad del av världen: behåll
  if (base.typeId !== LASER) return false; // borta: ta bort ur listan
  const len = beamLength(dim, L, d);
  if (len === 0) return true;
  const bx = L.x + 0.5;
  const by = L.y + 0.5;
  const bz = L.z + 0.5;
  const now = system.currentTick;

  // Rita strålen (var 4:e tick).
  if (now % 4 === 0) {
    for (let t = 0.6; t <= len + 0.4; t += 0.5) spark(dim, { x: bx + d.x * t, y: by, z: bz + d.z * t });
  }

  // Träffa den som korsar strålen.
  const mid = { x: bx + (d.x * len) / 2, y: by, z: bz + (d.z * len) / 2 };
  for (const e of dim.getEntities({ location: mid, maxDistance: len / 2 + 2 })) {
    if (e.typeId === "minecraft:item" || e.typeId.startsWith("algot:")) continue;
    if (e.id === L.owner) continue;
    if (!e.getComponent("minecraft:health")) continue;
    const p = e.location;
    const along = (p.x - bx) * d.x + (p.z - bz) * d.z; // framåt längs strålen
    const side = Math.abs((p.x - bx) * d.z - (p.z - bz) * d.x); // sidled
    if (along < 0.3 || along > len + 0.5 || side > HALF_WIDTH) continue;
    const height = e.typeId === "minecraft:player" ? 1.8 : 0.9;
    if (by < p.y || by > p.y + height) continue; // hoppar man över (eller ducka under) räknas inte
    if (now - (lastBurn.get(e.id) ?? -1000) < COOLDOWN_TICKS) continue;
    lastBurn.set(e.id, now);
    e.setOnFire(BURN_SECONDS, true);
    dim.playSound("random.fizz", p);
  }
  return true;
}

system.runInterval(() => {
  const lasers = load();
  let changed = false;
  for (const [k, L] of Object.entries(lasers)) {
    try {
      if (!tickLaser(L)) {
        delete lasers[k];
        changed = true;
      }
    } catch (e) {
      // Sändaren i en ej laddad del av världen: hoppa över utan att ta bort den.
      if (!String(e).includes("not loaded") && !String(e).includes("LocationInUnloadedChunkError")) {
        console.warn(`laser: ${e}`);
      }
    }
  }
  if (changed) save(lasers);
}, 2);
