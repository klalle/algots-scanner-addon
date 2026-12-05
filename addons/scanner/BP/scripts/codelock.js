import { world, system, BlockPermutation } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { STEP, add, posKey, table, say, onPlaceItem } from "./util.js";

// Koddörr, kodlucka och kodkista. Den som sätter ut saken väljer en kod. Alla (även ägaren) måste skriva
// koden för att öppna. Ägaren byter kod med smyg + högerklick, och är den enda som kan slå sönder saken.

const DOOR = "algot:code_door";
const HATCH = "algot:code_hatch";
const CHEST = "minecraft:chest";
const CHEST_ITEM = "algot:code_chest_item";
const OPEN_TICKS = 20 * 5; // dörr och lucka stängs av sig själva
const CHEST_TICKS = 20 * 15; // så länge får man öppna kistan efter rätt kod

const locks = table("scanner:locks"); // plats -> { owner, code, group: [platser] }
const unlocked = new Map(); // spelare|plats -> tick då upplåsningen tar slut
const busy = new Set(); // spelare med en meny öppen

function lockAt(block) {
  const l = locks.load()[posKey(block.dimension.id, block.location)];
  if (!l) return undefined;
  // En kista som inte längre är en kista har inget lås.
  if (l.type !== block.typeId) return undefined;
  return l;
}

function register(blocks, owner) {
  const all = locks.load();
  const group = blocks.map((b) => ({ x: b.location.x, y: b.location.y, z: b.location.z }));
  for (const b of blocks) all[posKey(b.dimension.id, b.location)] = { owner, code: "", type: b.typeId, group };
  locks.save(all);
}

function setCode(dimId, lock, code) {
  const all = locks.load();
  for (const p of lock.group) {
    const e = all[posKey(dimId, p)];
    if (e) e.code = code;
  }
  locks.save(all);
}

function forget(dimId, lock) {
  const all = locks.load();
  for (const p of lock.group) delete all[posKey(dimId, p)];
  locks.save(all);
}

async function askCode(player, titleKey) {
  if (busy.has(player.id)) return undefined;
  busy.add(player.id);
  try {
    const form = new ModalFormData().title({ translate: titleKey });
    form.textField({ translate: "algot.lock.label" }, { translate: "algot.lock.hint" });
    const res = await form.show(player);
    if (res.canceled) return undefined;
    return String(res.formValues?.[0] ?? "").trim();
  } catch (e) {
    console.warn(`codelock: meny ${e}`);
    return undefined;
  } finally {
    busy.delete(player.id);
  }
}

async function chooseCode(player, dimId, lock) {
  const code = await askCode(player, "algot.lock.set_title");
  if (!code) return;
  setCode(dimId, lock, code);
  say(player, "algot.lock.saved");
  player.playSound("random.orb");
}

function setOpen(dim, lock, open) {
  for (const p of lock.group) {
    const b = dim.getBlock(p);
    if (b?.typeId === DOOR || b?.typeId === HATCH) b.setPermutation(b.permutation.withState("algot:open", open));
  }
  dim.playSound(open ? "random.door_open" : "random.door_close", lock.group[0]);
}

async function use(player, block, sneaking) {
  const lock = lockAt(block);
  if (!lock) return;
  const dim = block.dimension;
  const loc = { ...block.location };
  const isOwner = lock.owner === player.id;
  if (isOwner && (sneaking || !lock.code)) return chooseCode(player, dim.id, lock);
  if (!lock.code) return say(player, "algot.lock.none");
  const code = await askCode(player, "algot.lock.enter_title");
  if (code === undefined) return;
  if (code !== lock.code) {
    say(player, "algot.lock.wrong");
    player.playSound("note.bass");
    return;
  }
  if (lock.type === CHEST) {
    unlocked.set(`${player.id}|${posKey(dim.id, loc)}`, system.currentTick + CHEST_TICKS);
    say(player, "algot.lock.chest_open");
    player.playSound("random.orb");
    return;
  }
  setOpen(dim, lock, true);
  system.runTimeout(() => {
    try {
      setOpen(dim, lock, false);
    } catch (e) {
      console.warn(`codelock: stäng ${e}`);
    }
  }, OPEN_TICKS);
}

// Dörr och lucka registreras när de sätts ut. Dörren blir automatiskt två block hög.
world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  const { block, player } = ev;
  if (block.typeId !== DOOR && block.typeId !== HATCH) return;
  const blocks = [block];
  if (block.typeId === DOOR) {
    const up = block.above();
    if (up?.isAir) {
      up.setPermutation(
        BlockPermutation.resolve(DOOR, {
          "minecraft:cardinal_direction": block.permutation.getState("minecraft:cardinal_direction"),
        }),
      );
      blocks.push(up);
    }
  }
  register(blocks, player.id);
  const lock = lockAt(block);
  system.runTimeout(() => chooseCode(player, block.dimension.id, lock), 5);
});

// Kodkistan är ett föremål som ställer ut en vanlig kista med lås.
onPlaceItem(CHEST_ITEM, (player, target) => {
  const sides = [STEP.North, STEP.South, STEP.East, STEP.West];
  if (sides.some((s) => target.dimension.getBlock(add(target.location, s))?.typeId === CHEST)) {
    say(player, "algot.lock.no_room");
    return false;
  }
  const yaw = ((player.getRotation().y % 360) + 360) % 360;
  const facing = yaw >= 315 || yaw < 45 ? "north" : yaw < 135 ? "east" : yaw < 225 ? "south" : "west";
  target.setPermutation(BlockPermutation.resolve(CHEST, { "minecraft:cardinal_direction": facing }));
  register([target], player.id);
  const lock = lockAt(target);
  system.runTimeout(() => chooseCode(player, target.dimension.id, lock), 5);
  return true;
});

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const { block, player } = ev;
  const type = block.typeId;
  if (type !== DOOR && type !== HATCH && type !== CHEST) return;
  const lock = lockAt(block);
  if (!lock) return;
  const sneaking = player.isSneaking;
  // Smyg + högerklick med något i handen mot dörren: bygg som vanligt (men aldrig förbi kistans lås).
  if (sneaking && ev.itemStack && type !== CHEST && lock.owner !== player.id) return;
  if (type === CHEST) {
    const until = unlocked.get(`${player.id}|${posKey(block.dimension.id, block.location)}`) ?? 0;
    if (!sneaking && system.currentTick < until) return; // upplåst: låt kistan öppnas
  }
  ev.cancel = true;
  if (!ev.isFirstEvent) return;
  system.run(() => use(player, block, sneaking));
});

world.beforeEvents.playerBreakBlock.subscribe((ev) => {
  const lock = lockAt(ev.block);
  if (!lock) return;
  const { player, block } = ev;
  const dim = block.dimension;
  if (lock.owner !== player.id) {
    ev.cancel = true;
    system.run(() => say(player, "algot.lock.not_owner"));
    return;
  }
  const here = posKey(dim.id, block.location);
  system.run(() => {
    forget(dim.id, lock);
    // Ta bort dörrens andra halva också.
    for (const p of lock.group) {
      if (posKey(dim.id, p) === here) continue;
      const b = dim.getBlock(p);
      if (b?.typeId === DOOR) b.setType("minecraft:air");
    }
  });
});

// Explosioner kan inte spränga låsta saker.
world.beforeEvents.explosion.subscribe((ev) => {
  const all = locks.load();
  const blocks = ev.getImpactedBlocks();
  const keep = blocks.filter((b) => !all[posKey(b.dimension.id, b.location)]);
  if (keep.length !== blocks.length) ev.setImpactedBlocks(keep);
});
