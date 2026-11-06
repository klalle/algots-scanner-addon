# 3. Föremål och recept

Fil: `BP/items/<namn>.json`. Ikon: `RP/textures/items/<namn>.png` (16x16) + registrering i `RP/textures/item_texture.json`. Namn: `item.<namnrymd>:<namn>.name` i `.lang`.

## Enkelt föremål
```json
{
  "format_version": "1.21.0",
  "minecraft:item": {
    "description": {
      "identifier": "example:hedgehog_spine",
      "menu_category": { "category": "items" }
    },
    "components": {
      "minecraft:icon": { "textures": { "default": "example_hedgehog_spine" } },
      "minecraft:max_stack_size": 64
    }
  }
}
```
`item_texture.json`:
```json
{
  "resource_pack_name": "example",
  "texture_name": "atlas.items",
  "texture_data": {
    "example_hedgehog_spine": { "textures": "textures/items/hedgehog_spine" }
  }
}
```
Ikonen anges som **objekt** (`{"textures": {"default": "..."}}`) i våra föremål med formatversion 1.21. Äldre format använde en ren sträng (det provade vi inte här).

## Vanliga komponenter
| Komponent | Exempel | Betyder |
|---|---|---|
| `minecraft:max_stack_size` | `1` | Hur många per stack |
| `minecraft:hand_equipped` | `true` | Hålls som ett verktyg (vinklad 2D-ikon i handen). Ändrar hur ikonen visas i handen, inte bara en flagga |
| `minecraft:durability` | `{ "max_durability": 250 }` | Hållbarhet. Själva slitaget (`damage += 1`) måste du göra i skript |
| `minecraft:cooldown` | `{ "category": "x", "duration": 0.6 }` | Väntetid mellan användningar (sekunder) |
| `minecraft:wearable` | `{ "slot": "slot.weapon.offhand" }` | Kan sitta i en utrustningsplats (här vänsterhanden) |
| `minecraft:repairable` | `{ "repair_items": [{ "items": ["ns:spine"], "repair_amount": 60 }] }` | Vad som lagar i städ |
| `minecraft:block_placer` | `{ "block": "ns:camo_trap_block" }` | Föremålet placerar ett block |

`menu_category`: `{ "category": "equipment", "group": "itemGroup.name.sword" }` placerar det bland vapen.

Det finns **ingen** JSON-komponent som gör ett eget föremål till en blockerande sköld. Taggsköldens "blockering" gjordes i skript (se [06](06-hallna-foremal.md)).

## Recept
Filer i `BP/recipes/`. **Alla recept i formatversion 1.20+ kräver `unlock`**, annars: `ERROR [Recipes] ... 1.20+ Recipes require unlock data`.

Formligt (3x3-rutnät, mellanslag = tom ruta):
```json
{
  "format_version": "1.20.10",
  "minecraft:recipe_shaped": {
    "description": { "identifier": "example:thorn_shield" },
    "tags": ["crafting_table"],
    "pattern": ["SPS", "PIP", " P "],
    "key": {
      "S": { "item": "example:hedgehog_spine" },
      "P": { "item": "minecraft:planks" },
      "I": { "item": "minecraft:iron_ingot" }
    },
    "unlock": [{ "item": "example:hedgehog_spine" }],
    "result": { "item": "example:thorn_shield" }
  }
}
```
- Flera: `"result": {"item": "...", "count": 2}`.
- 2x2: `"pattern": ["SS", "SS"]`.
- Formlöst: `minecraft:recipe_shapeless` med `"ingredients": [{"item": "minecraft:book"}, {"item": "ns:x"}]`.
- `unlock` = vad spelaren ska ha hittat för att receptet visas i receptboken. Ange råvaran, eller `[{"context": "AlwaysUnlocked"}]`.

Ingrediensnamn vi använt: `minecraft:planks`, `minecraft:stick`, `minecraft:string`, `minecraft:iron_ingot`, `minecraft:spider_eye`, `minecraft:oak_leaves`, `minecraft:pointed_dripstone`, `minecraft:book`. (`minecraft:leaves` utan sort vet vi inte säkert gäller alla lövsorter. Vi använde bara `oak_leaves`.)

## Loot tables
`BP/loot_tables/entities/<namn>.json` (djur) eller `blocks/<namn>.json`:
```json
{
  "pools": [{
    "rolls": 1,
    "entries": [{
      "type": "item",
      "name": "example:hedgehog_spine",
      "weight": 1,
      "functions": [
        { "function": "set_count", "count": { "min": 1, "max": 3 } },
        { "function": "looting_enchant", "count": { "min": 0, "max": 1 } }
      ]
    }]
  }]
}
```
Koppla till djuret med `"minecraft:loot": { "table": "loot_tables/entities/<namn>.json" }`, till blocket med `"minecraft:loot": "loot_tables/blocks/<namn>.json"`.