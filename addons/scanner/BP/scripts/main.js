import { world, system } from "@minecraft/server";
import "./apocalypse.js";
import "./meat_trees.js";
import "./codelock.js";
import "./weapons.js";
import "./machinegun.js";
import "./guns.js";
import "./toilet.js";
import "./helper.js";
import "./cameras.js";
import "./guard_chicken.js";
import "./laser.js";
import "./spring.js";
import "./soap.js";

// Skannern (algot:scanner) har en ägare: den som la ut den.
// Högerklick av ägaren skannar och öppnar/stänger alla jorddörrar (algot:dirt_door) inom RADIUS block.
// Andra spelare får "Nekad". Smyg + högerklick fungerar som vanligt (så att man kan bygga mot skannern).

const SCANNER = "algot:scanner";
const DOOR = "algot:dirt_door";
const RADIUS = 5;
const SCAN_TICKS = 20; // 1 sekund "skannar"
const KEY = "scanner:owners";

const pending = new Set();

function spotKey(block) {
  const l = block.location;
  return `${block.dimension.id}|${l.x}|${l.y}|${l.z}`;
}

function loadOwners() {
  try {
    return JSON.parse(world.getDynamicProperty(KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveOwners(owners) {
  world.setDynamicProperty(KEY, JSON.stringify(owners));
}

// Ägaren sparas när skannern läggs ut.
world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId !== SCANNER) return;
  const owners = loadOwners();
  owners[spotKey(ev.block)] = { id: ev.player.id, name: ev.player.name };
  saveOwners(owners);
});

// ...och glöms när skannern tas bort.
world.afterEvents.playerBreakBlock.subscribe((ev) => {
  if (ev.brokenBlockPermutation.type.id !== SCANNER) return;
  const owners = loadOwners();
  delete owners[spotKey(ev.block)];
  saveOwners(owners);
});

function findDoors(scanner) {
  const doors = [];
  const c = scanner.location;
  for (let dx = -RADIUS; dx <= RADIUS; dx++) {
    for (let dy = -RADIUS; dy <= RADIUS; dy++) {
      for (let dz = -RADIUS; dz <= RADIUS; dz++) {
        const b = scanner.dimension.getBlock({ x: c.x + dx, y: c.y + dy, z: c.z + dz });
        if (b?.typeId === DOOR) doors.push(b);
      }
    }
  }
  return doors;
}

function say(player, key) {
  player.onScreenDisplay.setActionBar({ translate: key });
}

function useScanner(player, scanner) {
  const key = spotKey(scanner);
  const owner = loadOwners()[key];
  if (!owner || owner.id !== player.id) {
    say(player, "algot.scanner.denied");
    player.playSound("note.bass");
    return;
  }
  if (pending.has(key)) return;
  pending.add(key);
  say(player, "algot.scanner.scanning");
  player.playSound("random.click");

  const dim = scanner.dimension;
  const loc = scanner.location;
  system.runTimeout(() => {
    pending.delete(key);
    try {
      const block = dim.getBlock(loc);
      if (block?.typeId !== SCANNER) return;
      const doors = findDoors(block);
      if (doors.length === 0) {
        say(player, "algot.scanner.no_door");
        return;
      }
      // Alla dörrar får samma läge: öppna om första är stängd, annars stäng.
      const open = !doors[0].permutation.getState("algot:open");
      for (const d of doors) {
        d.setPermutation(d.permutation.withState("algot:open", open));
      }
      dim.playSound(open ? "random.door_open" : "random.door_close", loc);
      say(player, open ? "algot.scanner.opened" : "algot.scanner.closed");
    } catch (e) {
      console.warn(`scanner: fel ${e}`);
    }
  }, SCAN_TICKS);
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block.typeId !== SCANNER) return;
  if (ev.player.isSneaking) return;
  ev.cancel = true; // hindra att man råkar placera block mot skannern
  if (!ev.isFirstEvent) return;
  const player = ev.player;
  const block = ev.block;
  system.run(() => useScanner(player, block));
});

world.afterEvents.worldLoad.subscribe(() => {
  console.warn("scanner: addon laddat");
});
