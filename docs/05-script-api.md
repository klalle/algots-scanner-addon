# 5. Script API

Skript körs av servern/spelet och används där JSON inte räcker: skada vid träff, skjuta projektiler, fällor, dela ut föremål, menyer.

## Uppsättning
BP-manifestet har en skriptmodul och beroenden. **Versionerna ska matcha den Minecraft-version du kör**:
```json
"modules": [
  { "type": "script", "language": "javascript", "uuid": "<nytt uuid>", "version": [0,1,0], "entry": "scripts/main.js" }
],
"dependencies": [
  { "module_name": "@minecraft/server", "version": "2.4.0" },
  { "module_name": "@minecraft/server-ui", "version": "2.0.0" }
]
```
- Stabila versioner vi använt: `@minecraft/server` 2.4.0, `@minecraft/server-ui` 2.0.0 (Minecraft 1.26.x). Nyast på npm just då: server 2.10.0, server-ui 2.2.0. Beta-API:er (t.ex. `findClosestBiome`) kräver experiment och används inte.
- Ren JavaScript (ingen build). Filen är `BP/scripts/main.js`; andra filer importeras med `import "./guide.js"` eller `import { X } from "./guide.js"`.
- Lägg `@minecraft/server-ui` i beroendena bara om du använder menyer.

## Mönster vi använt (kopiera från `templates/script/`)

**Reagera när spelaren använder ett föremål** (högerklick):
```js
world.afterEvents.itemUse.subscribe((ev) => {
  if (ev.itemStack?.typeId !== "example:slingshot") return;
  const player = ev.source;
  // ...
});
```

**Skjuta en projektil** (en entitet med `minecraft:projectile`, se `templates/entity/projectile.json`):
```js
const dir = player.getViewDirection();
const head = player.getHeadLocation();
const ball = player.dimension.spawnEntity("example:ball", { x: head.x + dir.x, y: head.y + dir.y - 0.1, z: head.z + dir.z });
const p = ball.getComponent("minecraft:projectile");
p.owner = player;
p.shoot({ x: dir.x * 2.2, y: dir.y * 2.2, z: dir.z * 2.2 });
```

**Skada angriparen (taggar)**:
```js
world.afterEvents.entityHurt.subscribe((ev) => {
  const attacker = ev.damageSource.damagingEntity;
  if (!attacker || ev.damageSource.cause !== EntityDamageCause.entityAttack) return;
  const shield = ev.hurtEntity.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Offhand);
  if (shield?.typeId !== "example:thorn_shield") return;
  attacker.applyDamage(3, { cause: EntityDamageCause.thorns, damagingEntity: ev.hurtEntity });
}, { entityTypes: ["minecraft:player"] });
```
Orsaken `thorns` (inte `entityAttack`) hindrar oändlig loop.

**Slitage på föremål**:
```js
const d = item.getComponent("minecraft:durability");
if (d.damage + 1 >= d.maxDurability) equip.setEquipment(slot, undefined);
else { d.damage += 1; equip.setEquipment(slot, item); }   // måste sättas tillbaka
```

**Ta ammunition ur inventariet**: gå igenom `player.getComponent("minecraft:inventory").container`, `getItem(i)`, minska `amount` och `setItem(i, item)` (eller `undefined`).

**Skapa/ge föremål**: `new ItemStack("example:book", 1)`, `container.addItem(stack)` (returnerar det som inte fick plats; släpp det med `dimension.spawnItem(left, player.location)`).

**Dela ut något en gång per spelare och värld** (handbok vid första inloggning):
```js
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || player.hasTag("got_handbook")) return;
  player.addTag("got_handbook");
  // ge boken...
});
```
Taggen sparas i världen, så en ny värld ger en ny bok.

**Fällor/tick**: `system.runInterval(fn, 10)` var 10:e tick; hämta `dimension.getEntities({location, maxDistance: 24})` runt spelare, hoppa över icke-levande (`getComponent("minecraft:health")`), kolla `entity.isOnGround`, block under fötterna via `dimension.getBlock({x: floor, y: floor, z: floor})`. Gift: `entity.addEffect("poison", ticks, { amplifier: 0 })`.

**Menyer (bok)** med `@minecraft/server-ui`:
```js
import { ActionFormData } from "@minecraft/server-ui";
new ActionFormData().title({ translate: "my.title" }).body({ translate: "my.body" }).button({ translate: "my.back" }).show(player);
```
Skicka **översättningsnycklar** i stället för text, så följer menyn spelarens språk (se [07](07-oversattning.md)). Texten i `.lang` kan innehålla `§l` (fet) och `\n` (radbrytning).

**Meddelande utan chat**: `player.onScreenDisplay.setActionBar({ translate: "my.key" })`.

## Logga och felsöka
- `console.warn("...")` skriver till serverloggen (`[Scripting]`).
- Skriptfel loggas som `[Scripting] ... Error`. Ett fel i en händelsehanterare stoppar bara den körningen.
- **Watchdog:** en lång blockerande loop eller att datorn somnar ger `[Watchdog] ... Hang` och servern stängs. Gör inget tungt per tick.
- `player.getGameMode()` jämfördes mot strängen `"Creative"` för att slippa ammunition/slitage i kreativt läge (ej testat i alla lägen).
- `dimension.getBlock(...)` kan returnera `undefined` på olästa chunkar. Skydda med `?.`.

## Vad Script API *inte* gör åt dig
- Tilldela en blockerande sköld (se [06](06-hallna-foremal.md)).
- Läsa biom utan beta (loggfunktionen i dev-tools gissar biom från ytblock i stället).
- Lyfta spelarens arm (styrs av spelaranimation, ej tillägg).