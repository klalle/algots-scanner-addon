import { world, system, EntityDamageCause } from "@minecraft/server";
import { posKey, table, say } from "./util.js";

// Köttätande träd (algot:meat_tree): ser ut som en vanlig ek men attackerar den som går för nära.
//  - De dyker upp i skogar (där det finns lövkronor) en bit från spelarna.
//  - Med förstoringsglaset (algot:magnifying_glass) i handen ser man, om man tittar noga, ögon och mun.
//  - Köttträdsplantan (algot:meat_sapling) växer till ett träd. Det rör inte den som planterade det.

const TREE = "algot:meat_tree";
const SAPLING = "algot:meat_sapling";
const GLASS = "algot:magnifying_glass";
const REACH = 3.0;
const DAMAGE = 4;
const LOOK_SECONDS = 2; // så länge måste man titta (i halvsekunder)
const GROW_SECONDS = 120;
const SPAWN_CHANCE = 0.35;
const MAX_WILD = 3;
const SOIL = new Set(["minecraft:grass_block", "minecraft:dirt", "minecraft:podzol", "minecraft:coarse_dirt", "minecraft:moss_block"]);

const saplings = table("trees:saplings"); // plats -> { dim, x, y, z, owner, left }
const DIMENSIONS = ["overworld", "nether", "the_end"];

function allTrees() {
  const out = [];
  for (const id of DIMENSIONS) {
    try {
      out.push(...world.getDimension(id).getEntities({ type: TREE }));
    } catch {
      // dimensionen inte laddad
    }
  }
  return out;
}

// ---------- attack ----------

function attack(tree) {
  const owner = tree.getDynamicProperty("owner");
  const loc = tree.location;
  const dim = tree.dimension;
  const near = { location: loc, maxDistance: REACH };
  const victims = [
    ...dim.getPlayers(near).filter((p) => p.id !== owner && !["creative", "spectator"].includes(String(p.getGameMode()).toLowerCase())),
    ...dim.getEntities({ ...near, families: ["monster"] }),
  ];
  if (victims.length === 0) return;
  tree.playAnimation("animation.algot_meat_tree.attack");
  dim.playSound("mob.zombie.woodbreak", loc, { pitch: 0.6 });
  dim.playSound("random.eat", loc, { pitch: 0.5 });
  for (const v of victims) {
    v.applyDamage(DAMAGE, { cause: EntityDamageCause.entityAttack, damagingEntity: tree });
    if (v.typeId === "minecraft:player") v.addEffect("slowness", 30, { amplifier: 2, showParticles: false });
  }
}

system.runInterval(() => {
  for (const tree of allTrees()) {
    try {
      attack(tree);
    } catch (e) {
      console.warn(`träd: attack ${e}`);
    }
  }
}, 20);

// ---------- förstoringsglaset ----------

const staring = new Map(); // spelare -> { tree, count }

function holdsGlass(player) {
  const item = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex);
  return item?.typeId === GLASS;
}

function showFace(player, tree) {
  const l = tree.location;
  const dx = player.location.x - l.x;
  const dz = player.location.z - l.z;
  const len = Math.hypot(dx, dz) || 1;
  // Stammen är en kub: lägg ansiktet strax utanför den sida (eller det hörn) som vänds mot spelaren.
  const out = 0.55 / Math.max(Math.abs(dx / len), Math.abs(dz / len)) + 0.05;
  player.spawnParticle("algot:tree_face", { x: l.x + (dx / len) * out, y: l.y + 1.7, z: l.z + (dz / len) * out });
}

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    try {
      const tree = holdsGlass(player)
        ? player.getEntitiesFromViewDirection({ maxDistance: 16 }).find((h) => h.entity.typeId === TREE)?.entity
        : undefined;
      if (!tree) {
        staring.delete(player.id);
        continue;
      }
      let s = staring.get(player.id);
      if (!s || s.tree !== tree.id) staring.set(player.id, (s = { tree: tree.id, count: 0 }));
      s.count++;
      if (s.count < LOOK_SECONDS * 2) continue;
      showFace(player, tree);
      if (s.count === LOOK_SECONDS * 2) {
        say(player, "algot.tree.seen");
        player.playSound("mob.zombie.say", { pitch: 0.5 });
      }
    } catch (e) {
      console.warn(`träd: förstoringsglas ${e}`);
    }
  }
}, 10);

// ---------- vilda träd i skogen ----------

// Marken under en lövkrona, med plats för stammen.
// (getTopmostBlock hoppar över löv, så kronan letas upp ovanför marken.)
export function forestGround(dim, x, z) {
  let ground = dim.getTopmostBlock({ x, z });
  while (ground && (ground.isAir || ground.typeId.includes("leaves"))) ground = ground.below();
  if (!ground || !SOIL.has(ground.typeId)) return undefined;
  const above = (h) => dim.getBlock({ x, y: ground.y + h, z });
  for (let h = 1; h <= 3; h++) if (!above(h)?.isAir) return undefined;
  for (let h = 4; h <= 14; h++) {
    if (above(h)?.typeId.includes("leaves")) return { x: x + 0.5, y: ground.y + 1, z: z + 0.5 };
  }
  return undefined;
}

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    try {
      const dim = player.dimension;
      if (dim.id !== "minecraft:overworld" || Math.random() > SPAWN_CHANCE) continue;
      const wild = dim.getEntities({ type: TREE, location: player.location, maxDistance: 80 });
      if (wild.filter((t) => !t.getDynamicProperty("owner")).length >= MAX_WILD) continue;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 24 + Math.random() * 24;
        const spot = forestGround(dim, Math.floor(player.location.x + Math.cos(a) * r), Math.floor(player.location.z + Math.sin(a) * r));
        if (!spot) continue;
        dim.spawnEntity(TREE, spot);
        console.warn(`träd: nytt köttätande träd vid ${Math.floor(spot.x)} ${spot.y} ${Math.floor(spot.z)}`);
        break;
      }
    } catch (e) {
      if (!String(e).includes("Unloaded")) console.warn(`träd: spawn ${e}`);
    }
  }
}, 20 * 30);

// ---------- plantan ----------

export function plant(block, owner, seconds = GROW_SECONDS) {
  const all = saplings.load();
  const l = block.location;
  all[posKey(block.dimension.id, l)] = { dim: block.dimension.id, x: l.x, y: l.y, z: l.z, owner, left: seconds };
  saplings.save(all);
}

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId === SAPLING) plant(ev.block, ev.player.id);
});

system.runInterval(() => {
  const all = saplings.load();
  const entries = Object.entries(all);
  if (entries.length === 0) return;
  for (const [key, s] of entries) {
    try {
      const dim = world.getDimension(s.dim);
      const block = dim.getBlock(s);
      if (!block) continue;
      if (block.typeId !== SAPLING) {
        delete all[key];
        continue;
      }
      s.left -= 5;
      if (s.left > 0) continue;
      // Väntar tills det finns plats ovanför.
      if (![1, 2, 3].every((h) => dim.getBlock({ x: s.x, y: s.y + h, z: s.z })?.isAir)) continue;
      block.setType("minecraft:air");
      const tree = dim.spawnEntity(TREE, { x: s.x + 0.5, y: s.y, z: s.z + 0.5 });
      tree.setDynamicProperty("owner", s.owner);
      dim.playSound("item.bone_meal.use", s);
      console.warn(`träd: plantan vid ${s.x} ${s.y} ${s.z} växte upp`);
      delete all[key];
    } catch (e) {
      console.warn(`träd: planta ${e}`);
    }
  }
  saplings.save(all);
}, 20 * 5);

// Benmjöl gör att plantan växer direkt.
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block.typeId !== SAPLING || ev.itemStack?.typeId !== "minecraft:bone_meal") return;
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  const { block, player } = ev;
  system.run(() => {
    const entry = saplings.load()[posKey(block.dimension.id, block.location)];
    plant(block, entry?.owner ?? player.id, 0);
  });
});

// Testkrok utan spelare: /scriptevent algot:tree_test x y z (planta på platsen, skogskoll 4 block öster om).
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "algot:tree_test") return;
  const [x, y, z] = ev.message.split(" ").map(Number);
  const dim = world.getDimension("overworld");
  const block = dim.getBlock({ x, y, z });
  if (block?.typeId === SAPLING) plant(block, "test", 5);
  console.warn(`träd test: skogsmark vid +4: ${JSON.stringify(forestGround(dim, x + 4, z))}`);
});
