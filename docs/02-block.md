# 2. Block

Fil: `BP/blocks/<namn>.json`. Textur: `RP/textures/blocks/<namn>.png` (16x16) + registrering i `RP/textures/terrain_texture.json`. Namn: `RP/texts/*.lang` med nyckeln `tile.<namnrymd>:<namn>.name`.

## Enkelt block
```json
{
  "format_version": "1.21.0",
  "minecraft:block": {
    "description": {
      "identifier": "example:ruby_block",
      "menu_category": { "category": "construction" }
    },
    "components": {
      "minecraft:destructible_by_mining": { "seconds_to_destroy": 3 },
      "minecraft:destructible_by_explosion": { "explosion_resistance": 30 },
      "minecraft:light_emission": 6,
      "minecraft:friction": 0.6,
      "minecraft:map_color": "#B3122F",
      "minecraft:material_instances": {
        "*": { "texture": "example_ruby_block", "render_method": "opaque" }
      }
    }
  }
}
```
`terrain_texture.json`:
```json
{
  "resource_pack_name": "example",
  "texture_name": "atlas.terrain",
  "padding": 8,
  "num_mip_levels": 4,
  "texture_data": {
    "example_ruby_block": { "textures": "textures/blocks/ruby_block" }
  }
}
```
Nyckeln i `material_instances.texture` (`example_ruby_block`) är *snabbnamnet* i `texture_data`, inte filnamnet. Samma `terrain_texture.json` rymmer alla blockens texturer.

`light_emission` 0–15. `menu_category.category`: `construction`, `nature`, `equipment`, `items`, `none` (göm i kreativmenyn).

## Block med egen modell (tunn platta, taggar, mm.)
Lägg `"minecraft:geometry": "geometry.<namnrymd>.<namn>"` och en modellfil `RP/models/blocks/<namn>.geo.json` (format `1.21.0`, identifier måste matcha). Blockets modellkoordinater: ett block spänner `x -8..8`, `y 0..16`, `z -8..8`, och `origin` är hörnet med lägst värden.

Texturen på en modell: skriv UV **per sida** (`"uv": {"north": {"uv": [0,0], "uv_size": [16,16]}, ...}`) i stället för box-UV, eftersom block-texturen bara är 16x16 och box-UV för stora kuber (t.ex. 16 breda) överskrider den. Låt små detaljer (taggar) peka på en enda pixel `uv_size: [1, 1]`, så får de en enhetlig färg.

Egen form kräver också egna lådor, annars är hela blocket träffbart:
```json
"minecraft:collision_box": { "origin": [-8, 0, -8], "size": [16, 1, 16] },
"minecraft:selection_box": { "origin": [-8, 0, -8], "size": [16, 7, 16] }
```
(En tunn matta som du ska kunna klicka på: tunn kollision, högre markeringsruta.)

## Osynligt block
Geometri med en ben utan kuber (`{"name":"none","pivot":[0,0,0]}`), `render_method: alpha_test`, och samma tunna kollision. Problem: blockets *föremål* i inventariet blir också osynligt. Lösning: gör ett separat föremål med en ikon och `minecraft:block_placer` som placerar blocket (se [03](03-foremal-och-recept.md)), göm blocket med `"menu_category": {"category": "none"}` och ge blocket en loot table som droppar föremålet:
```json
"minecraft:loot": "loot_tables/blocks/<namn>.json"
```
Blockets identifier och föremålets får **inte** vara samma (t.ex. `x:camo_trap_block` och `x:camo_trap`).

## Göra något när någon står på blocket (fällor)
Utan experimentella funktioner: gör det i ett skript. Samla var 10:e tick alla levande varelser nära spelare, titta på blocket under fötterna (`Math.floor` på `location`) och skada/förgifta. Se [05](05-script-api.md) och `templates/script/trap-tick.js`. (`onStepOn` i custom components provades inte.)

## Fällor vi undvek / lärde oss
- `minecraft:item_visual` (annan modell för blockföremålet i inventariet) provades inte; sökningar tyder på att den kräver en nyare formatversion. Vi använde `block_placer`-föremål i stället.
- Fällor skadar via `applyDamage` i skript; Creative-spelare påverkas troligen inte (ej särskilt testat).