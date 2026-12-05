import { world, system, ItemStack, EntityDamageCause, InputPermissionCategory } from "@minecraft/server";
import { posKey, table, say, useUp, isCreative } from "./util.js";

// Köttätande träd: helt vanliga träd av vanliga block, men skriptet vet vilka stammar som är hungriga.
//  - Vissa träd i skogar förvandlas (de ser precis ut som förut).
//  - Går man för nära attackerar de. Hugger man ner nedersta stocken dör trädet.
//  - Förstoringsglaset (algot:magnifying_glass): klicka på en stam några block bort. Man tittar genom
//    en träring med glas, och på ett köttätande träd syns ögon och mun.
//  - Köttträdsplantan (algot:meat_sapling) växer till ett träd (benmjöl: direkt). Det rör inte den som planterade det.

const SAPLING = "algot:meat_sapling";
const GLASS = "algot:magnifying_glass";
const REACH = 3.0;
const DAMAGE = 4;
const GROW_SECONDS = 120;
const SPAWN_CHANCE = 0.35;
const MAX_WILD = 3; // vilda träd nära en spelare
const MAX_SAVED = 150; // vilda träd som sparas i hela världen
const LENS_TICKS = 20 * 4;
const LENS_MIN = 3;
const LENS_MAX = 9;
const SOIL = new Set(["minecraft:grass_block", "minecraft:dirt", "minecraft:podzol", "minecraft:coarse_dirt", "minecraft:moss_block"]);

const trees = table("trees:meat"); // nedersta stocken -> { dim, x, y, z, owner }
const saplings = table("trees:saplings"); // plats -> { dim, x, y, z, owner, left }

const isLog = (b) => !!b && b.typeId.endsWith("_log") && !b.typeId.includes("stripped");
const isLeaves = (b) => !!b && b.typeId.includes("leaves");

export function register(dimId, base, owner) {
  const all = trees.load();
  all[posKey(dimId, base)] = { dim: dimId, x: base.x, y: base.y, z: base.z, owner };
  const wild = Object.keys(all).filter((k) => !all[k].owner);
  if (wild.length > MAX_SAVED) delete all[wild[0]];
  trees.save(all);
}

// ---------- bygga och hitta träd ----------

// Bygger en vanlig ek med nedersta stocken på `base`. Returnerar false om det inte får plats.
export function buildTree(dim, base) {
  const height = 4 + Math.floor(Math.random() * 2);
  const at = (dx, dy, dz) => dim.getBlock({ x: base.x + dx, y: base.y + dy, z: base.z + dz });
  for (let h = 1; h < height; h++) {
    const b = at(0, h, 0);
    if (!b || !(b.isAir || isLeaves(b))) return false;
  }
  for (let h = 0; h < height; h++) at(0, h, 0).setType("minecraft:oak_log");
  const top = height - 1;
  for (const [dy, r] of [[top - 2, 2], [top - 1, 2], [top, 1], [top + 1, 1]]) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const corner = Math.abs(dx) === r && Math.abs(dz) === r;
        if (corner && (dy === top + 1 || Math.random() < 0.6)) continue;
        const b = at(dx, dy, dz);
        if (b?.isAir) b.setType("minecraft:oak_leaves");
      }
    }
  }
  return true;
}

// Ett vanligt träd i kolumnen x,z: minst 3 stockar på jord med löv i toppen. Returnerar nedersta stockens plats.
// (getTopmostBlock hoppar över löv, så den ger översta stocken.)
export function findTrunk(dim, x, z) {
  let b = dim.getTopmostBlock({ x, z });
  while (b && (b.isAir || isLeaves(b))) b = b.below();
  if (!isLog(b)) return undefined;
  const top = b;
  let count = 1;
  while (isLog(b.below())) {
    b = b.below();
    count++;
  }
  const ground = b.below();
  if (count < 3 || !ground || !SOIL.has(ground.typeId)) return undefined;
  if (!isLeaves(top.above()) && !isLeaves(top.above(2))) return undefined;
  return { x, y: b.location.y, z };
}

// ---------- attack ----------

function attack(dim, t) {
  const center = { x: t.x + 0.5, y: t.y + 0.5, z: t.z + 0.5 };
  const near = { location: center, maxDistance: REACH };
  const victims = [
    ...dim.getPlayers(near).filter((p) => p.id !== t.owner && !["creative", "spectator"].includes(String(p.getGameMode()).toLowerCase())),
    ...dim.getEntities({ ...near, families: ["monster"] }),
  ];
  if (victims.length === 0) return;
  dim.playSound("mob.zombie.woodbreak", center, { pitch: 0.6 });
  dim.playSound("random.eat", center, { pitch: 0.5 });
  for (const v of victims) {
    dim.spawnParticle("minecraft:critical_hit_emitter", v.getHeadLocation());
    v.applyDamage(DAMAGE, { cause: EntityDamageCause.entityAttack });
    if (v.isValid && v.typeId === "minecraft:player") v.addEffect("slowness", 30, { amplifier: 2, showParticles: false });
  }
}

system.runInterval(() => {
  const all = trees.load();
  let changed = false;
  for (const [key, t] of Object.entries(all)) {
    try {
      const dim = world.getDimension(t.dim);
      const base = dim.getBlock(t);
      if (!base) continue;
      if (!isLog(base)) {
        delete all[key];
        changed = true;
        continue;
      }
      attack(dim, t);
    } catch (e) {
      if (!String(e).includes("Unloaded")) console.warn(`träd: attack ${e}`);
    }
  }
  if (changed) trees.save(all);
}, 20);

// Nedersta stocken huggs ner: trädet dör och lämnar kött och kanske en planta.
world.afterEvents.playerBreakBlock.subscribe((ev) => {
  const l = ev.block.location;
  const all = trees.load();
  const key = posKey(ev.block.dimension.id, l);
  if (!all[key]) return;
  delete all[key];
  trees.save(all);
  const at = { x: l.x + 0.5, y: l.y + 0.5, z: l.z + 0.5 };
  ev.block.dimension.playSound("mob.zombie.death", at, { pitch: 0.5 });
  if (isCreative(ev.player)) return;
  ev.block.dimension.spawnItem(new ItemStack("minecraft:rotten_flesh", 1 + Math.floor(Math.random() * 3)), at);
  if (Math.random() < 0.5) ev.block.dimension.spawnItem(new ItemStack(SAPLING, 1), at);
});

// ---------- förstoringsglaset ----------

const looking = new Set();

// Vilket köttätande träd hör blocket till? Stammen, eller lövverket runt den.
function treeAt(block) {
  const l = block.location;
  const spread = isLeaves(block) ? 2 : 0;
  return Object.values(trees.load()).find(
    (t) => t.dim === block.dimension.id && Math.abs(t.x - l.x) <= spread && Math.abs(t.z - l.z) <= spread && l.y >= t.y && l.y <= t.y + 8,
  );
}

function endLens(player) {
  looking.delete(player.id);
  if (!player.isValid) return;
  player.camera.clear();
  player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, true);
}

function useGlass(player) {
  if (looking.has(player.id)) return;
  const hit = player.getBlockFromViewDirection({ maxDistance: 20 })?.block;
  if (!hit || !(isLog(hit) || isLeaves(hit))) return say(player, "algot.tree.aim");
  const tree = treeAt(hit);
  const trunk = tree ?? hit.location;
  const center = { x: trunk.x + 0.5, z: trunk.z + 0.5 };
  const dx = player.location.x - center.x;
  const dz = player.location.z - center.z;
  const distance = Math.hypot(dx, dz);
  if (distance < LENS_MIN) return say(player, "algot.tree.step_back");
  if (distance > LENS_MAX) return say(player, "algot.tree.closer");

  // Kameran flyttas närmare stammen, rakt framför den sida som är vänd mot spelaren (som en kikare).
  const n = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx), z: 0 } : { x: 0, z: Math.sign(dz) };
  const y = tree ? tree.y + 1.6 : hit.location.y + 0.5;
  const along = (d) => ({ x: center.x + n.x * d, y, z: center.z + n.z * d });
  const camera = along(2.7);
  looking.add(player.id);
  player.inputPermissions.setPermissionCategory(InputPermissionCategory.Movement, false);
  player.camera.setCamera("minecraft:free", { location: camera, facingLocation: along(0.5) });
  player.playSound("random.click", { pitch: 1.5 });
  system.runTimeout(() => {
    if (!player.isValid) return looking.delete(player.id);
    player.spawnParticle("algot:lens", along(2.2)); // träringen med glas, en halv meter framför kameran
    if (tree) {
      player.spawnParticle("algot:tree_face", along(0.53));
      say(player, "algot.tree.seen");
      player.playSound("mob.zombie.say", { pitch: 0.5 });
    } else say(player, "algot.tree.normal");
  }, 3);
  system.runTimeout(() => endLens(player), LENS_TICKS);
}

world.afterEvents.itemUse.subscribe((ev) => {
  if (ev.itemStack?.typeId === GLASS) useGlass(ev.source);
});
// Klick direkt på ett block som är inom räckhåll.
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.itemStack?.typeId !== GLASS) return;
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  const { player } = ev;
  system.run(() => useGlass(player));
});
world.afterEvents.playerLeave.subscribe((ev) => looking.delete(ev.playerId));

// ---------- vilda träd i skogen ----------

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    try {
      const dim = player.dimension;
      if (dim.id !== "minecraft:overworld" || Math.random() > SPAWN_CHANCE) continue;
      const all = Object.values(trees.load());
      const l = player.location;
      if (all.filter((t) => !t.owner && Math.hypot(t.x - l.x, t.z - l.z) < 80).length >= MAX_WILD) continue;
      for (let i = 0; i < 80; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 20 + Math.random() * 28;
        const base = findTrunk(dim, Math.floor(l.x + Math.cos(a) * r), Math.floor(l.z + Math.sin(a) * r));
        if (!base || all.some((t) => t.x === base.x && t.z === base.z)) continue;
        register(dim.id, base, undefined);
        console.warn(`träd: köttätande träd vid ${base.x} ${base.y} ${base.z}`);
        break;
      }
    } catch (e) {
      if (!String(e).includes("Unloaded")) console.warn(`träd: spawn ${e}`);
    }
  }
}, 20 * 30);

// ---------- plantan ----------

export function plant(block, owner) {
  const all = saplings.load();
  const l = block.location;
  all[posKey(block.dimension.id, l)] = { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, owner, left: GROW_SECONDS };
  saplings.save(all);
}

// Gör plantan till ett träd. Returnerar false om det inte finns plats.
export function grow(block, owner) {
  const dim = block.dimension;
  const l = block.location;
  if (!buildTree(dim, l)) return false;
  register(dim.id, l, owner);
  const all = saplings.load();
  delete all[posKey(dim.id, l)];
  saplings.save(all);
  dim.playSound("item.bone_meal.use", l);
  console.warn(`träd: plantan vid ${l.x} ${l.y} ${l.z} växte upp`);
  return true;
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId === SAPLING) plant(ev.block, ev.player.id);
});

system.runInterval(() => {
  const all = saplings.load();
  const ready = [];
  let changed = false;
  for (const [key, s] of Object.entries(all)) {
    try {
      const block = world.getDimension(s.dim).getBlock(s);
      if (!block) continue;
      changed = true;
      if (block.typeId !== SAPLING) delete all[key];
      else if ((s.left -= 5) <= 0) ready.push([block, s.owner]);
    } catch (e) {
      if (!String(e).includes("Unloaded")) console.warn(`träd: planta ${e}`);
    }
  }
  if (changed) saplings.save(all);
  for (const [block, owner] of ready) grow(block, owner); // utan plats försöker den igen nästa gång
}, 20 * 5);

// Benmjöl: trädet växer upp direkt.
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block.typeId !== SAPLING || ev.itemStack?.typeId !== "minecraft:bone_meal") return;
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  const { block, player } = ev;
  system.run(() => {
    const owner = saplings.load()[posKey(block.dimension.id, block.location)]?.owner ?? player.id;
    if (!grow(block, owner)) return say(player, "algot.tree.no_room");
    useUp(player, "minecraft:bone_meal");
  });
});

// Testkrok utan spelare: /scriptevent algot:tree_test x y z  - växer plantan på platsen och letar sedan upp stammen.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:tree_test") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const dim = world.getDimension("overworld");
  const block = dim.getBlock({ x, y, z });
  if (block?.typeId !== SAPLING) return console.warn("träd test: ingen planta");
  console.warn(`träd test: växte direkt=${grow(block, "test")} stam hittad=${JSON.stringify(findTrunk(dim, x, z))}`);
});
