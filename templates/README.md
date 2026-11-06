# Mallar

Kopiera en fil in i `addons/<namn>/BP` eller `RP` (samma undermapp som i mallens sökväg), byt `ns` mot din namnrymd och `NAME` mot sakens namn, och kör `.\tools\validate.ps1`. Mallarna ligger utanför `addons/`, så de byggs aldrig med i en `.mcaddon`.

| Mall | Hör hemma i | Se |
|---|---|---|
| `block/simple_block.json` | `BP/blocks/` | [02](../docs/02-block.md) |
| `block/thin_custom_block.json` | `BP/blocks/` (+ modell i `RP/models/blocks/`) | [02](../docs/02-block.md) |
| `item/basic_item.json` | `BP/items/` | [03](../docs/03-foremal-och-recept.md) |
| `item/held_tool.json` | `BP/items/` | [03](../docs/03-foremal-och-recept.md), [06](../docs/06-hallna-foremal.md) |
| `recipe/shaped.json`, `recipe/shapeless.json` | `BP/recipes/` | [03](../docs/03-foremal-och-recept.md) |
| `entity/animal.json` | `BP/entities/` | [04](../docs/04-djur-och-mobs.md) |
| `entity/animal.entity.json` | `RP/entity/` | [04](../docs/04-djur-och-mobs.md) |
| `entity/spawn_rules.json` | `BP/spawn_rules/` | [04](../docs/04-djur-och-mobs.md) |
| `entity/loot_table.json` | `BP/loot_tables/entities/` | [03](../docs/03-foremal-och-recept.md) |
| `entity/projectile.json` | `BP/entities/` | [05](../docs/05-script-api.md) |
| `attachable/held_item.attachable.json` + `animations.json` + `controller.json` | `RP/...` | [06](../docs/06-hallna-foremal.md) |
| `script/*.js` | klistra in i `BP/scripts/main.js` | [05](../docs/05-script-api.md) |