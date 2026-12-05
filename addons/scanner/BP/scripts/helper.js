import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { say, give, onPlaceItem } from "./util.js";

// Hjälpspelare (algot:helper): en datorstyrd kompis. Den följer sin ägare, slåss mot monster och mot det
// som slår ägaren (AI i entities/helper.json). Högerklick öppnar en meny: följ, stanna, läk, mat, gå hem.

const HELPER = "algot:helper";
const ITEM = "algot:helper_item";
const HEAL_COOLDOWN = 20 * 60;
const FOOD_COOLDOWN = 20 * 120;
const NAMES = ["Robin", "Kim", "Alex", "Sam", "Charlie"];

const cooldowns = new Map(); // "heal|spelare" -> tick då det går igen

onPlaceItem(ITEM, (player, target) => {
  const l = target.location;
  const h = target.dimension.spawnEntity(HELPER, { x: l.x + 0.5, y: l.y, z: l.z + 0.5 });
  h.setDynamicProperty("owner", player.id);
  h.nameTag = NAMES[Math.floor(Math.random() * NAMES.length)];
  // Tämj efter en tick, så att entiteten hinner skapas färdigt.
  system.run(() => {
    try {
      h.getComponent("minecraft:tameable")?.tame(player);
    } catch (e) {
      console.warn(`helper: kunde inte tämja ${e}`);
    }
  });
  return true;
});

function ready(kind, player, ticks) {
  const key = `${kind}|${player.id}`;
  if (system.currentTick < (cooldowns.get(key) ?? 0)) {
    say(player, "algot.helper.wait");
    return false;
  }
  cooldowns.set(key, system.currentTick + ticks);
  return true;
}

async function menu(player, helper) {
  const form = new ActionFormData()
    .title({ translate: "algot.helper.title" })
    .body({ translate: "algot.helper.body" });
  for (const k of ["follow", "stay", "heal", "food", "dismiss"]) form.button({ translate: `algot.helper.${k}` });
  const res = await form.show(player);
  if (res.canceled || !helper.isValid) return;
  switch (res.selection) {
    case 0:
      helper.triggerEvent("algot:follow");
      break;
    case 1:
      helper.triggerEvent("algot:stay");
      break;
    case 2:
      if (!ready("heal", player, HEAL_COOLDOWN)) return;
      player.addEffect("regeneration", 20 * 10, { amplifier: 1 });
      break;
    case 3:
      if (!ready("food", player, FOOD_COOLDOWN)) return;
      give(player, "minecraft:cooked_beef", 3);
      break;
    case 4:
      helper.remove();
      give(player, ITEM);
      break;
  }
  say(player, "algot.helper.ok");
  player.playSound("random.orb");
}

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const { target, player } = ev;
  if (target.typeId !== HELPER) return;
  ev.cancel = true;
  system.run(() => {
    if (target.getDynamicProperty("owner") !== player.id) return say(player, "algot.helper.not_yours");
    menu(player, target).catch((e) => console.warn(`helper: ${e}`));
  });
});
