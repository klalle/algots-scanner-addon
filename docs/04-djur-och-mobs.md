# 4. Djur och mobs

Ett djur består av fem filer:

| Fil | Vad |
|---|---|
| `BP/entities/<namn>.json` | Beteende, liv, rörelse, AI |
| `BP/spawn_rules/<namn>.json` | Var och hur ofta den spawnar vilt |
| `BP/loot_tables/entities/<namn>.json` | Vad den droppar |
| `RP/entity/<namn>.entity.json` | Klientdefinition: modell, textur, animationer, spawn-ägg |
| `RP/models/entity/<namn>.geo.json` + `RP/textures/entity/<namn>.png` + `RP/animations/<namn>.animation.json` | Utseende och rörelse (görs i Blockbench, se [08](08-blockbench.md)) |

Namn i `.lang`: `entity.<ns>:<namn>.name` och `item.spawn_egg.entity.<ns>:<namn>.name`.

## BP: entiteten (neutralt djur som slår tillbaka)
```json
{
  "format_version": "1.21.0",
  "minecraft:entity": {
    "description": {
      "identifier": "example:hedgehog",
      "is_spawnable": true,
      "is_summonable": true,
      "is_experimental": false
    },
    "components": {
      "minecraft:type_family": { "family": ["hedgehog", "mob"] },
      "minecraft:collision_box": { "width": 0.5, "height": 0.4 },
      "minecraft:health": { "value": 4, "max": 4 },
      "minecraft:movement": { "value": 0.18 },
      "minecraft:movement.basic": {},
      "minecraft:navigation.walk": { "can_path_over_water": false, "avoid_water": true, "can_pass_doors": true },
      "minecraft:jump.static": {},
      "minecraft:physics": {},
      "minecraft:pushable": { "is_pushable": true, "is_pushable_by_piston": true },
      "minecraft:breathable": { "total_supply": 15, "suffocate_time": 0 },
      "minecraft:nameable": {},
      "minecraft:attack": { "damage": 2 },
      "minecraft:loot": { "table": "loot_tables/entities/hedgehog.json" },
      "minecraft:despawn": { "despawn_from_distance": {} },
      "minecraft:behavior.float": { "priority": 0 },
      "minecraft:behavior.hurt_by_target": { "priority": 1 },
      "minecraft:behavior.melee_attack": { "priority": 2, "speed_multiplier": 1.2, "track_target": true },
      "minecraft:behavior.random_stroll": { "priority": 6, "speed_multiplier": 0.8 },
      "minecraft:behavior.look_at_player": { "priority": 7, "look_distance": 6 },
      "minecraft:behavior.random_look_around": { "priority": 8 }
    }
  }
}
```
- Lägre `priority` = viktigare beteende. Neutral = `hurt_by_target` + `melee_attack` (slår bara tillbaka).
- Hostil mob: lägg till `minecraft:behavior.nearest_attackable_target` (inte provat här).
- Att hålla ett djur fredligt men tamt/ridbart är separata komponenter (`tameable`, `rideable`), inte provat här.
- `type_family` ska **inte** innehålla `monster` om den inte ska räknas som hostil.

## RP: klientdefinitionen
```json
{
  "format_version": "1.10.0",
  "minecraft:client_entity": {
    "description": {
      "identifier": "example:hedgehog",
      "materials": { "default": "entity_alphatest" },
      "textures": { "default": "textures/entity/hedgehog" },
      "geometry": { "default": "geometry.example.hedgehog" },
      "animations": { "walk": "animation.example.hedgehog.walk" },
      "scripts": { "animate": [{ "walk": "query.modified_move_speed" }] },
      "render_controllers": ["controller.render.default"],
      "spawn_egg": { "base_color": "#5b4636", "overlay_color": "#d9c7a3" }
    }
  }
}
```
`spawn_egg` i klientdefinitionen ger dig ett spawn-ägg i kreativmenyn, med namn från `item.spawn_egg.entity.<id>.name`.

## Modell (`.geo.json`)
Format `1.12.0`. `texture_width/height` ska matcha PNG:n. Benen (bones) bildar ett träd via `parent`. **Pivot** är den punkt ett ben roterar kring.
```json
{ "name": "leg_fl", "parent": "root", "pivot": [-2.5, 2, -3.5],
  "cubes": [{ "origin": [-3.5, 0, -4.5], "size": [2, 2, 2], "uv": [52, 0] }] }
```
- 16 enheter = 1 block. `origin` är kubens hörn med lägst värden. Entiteter tittar mot **−Z** (framsidan är norr-sidan).
- **Box-UV** (`"uv": [u, v]`): kuben tar upp ett kors av storlek `2*(d+w)` x `(d+h)` i texturen. Fraktioner trunkeras, så använd heltalsstorlekar om du ritar texturen själv.
- En kub kan roteras: `"pivot": [...], "rotation": [x, y, z]` (graders). Så gjordes sneda taggar.
- Blockbench gör allt detta åt dig, och UV-ritningen blir visuell.

## Animation
`RP/animations/<namn>.animation.json`, format `1.8.0`/`1.10.0`:
```json
"animation.example.hedgehog.walk": {
  "loop": true,
  "bones": {
    "leg_fl": { "rotation": ["Math.cos(query.modified_distance_moved * 38.17) * 40", 0, 0] },
    "leg_fr": { "rotation": ["Math.cos(query.modified_distance_moved * 38.17 + 180) * 40", 0, 0] }
  }
}
```
Koppla den i klientdefinitionen: `"scripts": {"animate": [{"walk": "query.modified_move_speed"}]}` (spelas när djuret rör sig).

## Spawn-regler (`BP/spawn_rules/<namn>.json`)
```json
{
  "format_version": "1.8.0",
  "minecraft:spawn_rules": {
    "description": { "identifier": "example:hedgehog", "population_control": "animal" },
    "conditions": [{
      "minecraft:spawns_on_surface": {},
      "minecraft:difficulty_filter": { "min": "peaceful", "max": "hard" },
      "minecraft:brightness_filter": { "min": 7, "max": 15, "adjust_for_weather": false },
      "minecraft:weight": { "default": 10 },
      "minecraft:herd": { "min_size": 2, "max_size": 4 },
      "minecraft:density_limit": { "surface": 6 },
      "minecraft:biome_filter": {
        "any_of": [
          { "test": "has_biome_tag", "value": "forest" },
          { "test": "has_biome_tag", "value": "taiga" },
          { "test": "has_biome_tag", "value": "savanna" },
          { "test": "has_biome_tag", "value": "plains" }
        ]
      }
    }]
  }
}
```
**Hur ofta:** `weight` är relativt andra mobs i samma biom (Mojangs kyckling: vikt 10, flock 2–4; ko 8; får 12; kanin 4). Vikt 50 + flock 3–5 + `density_limit` 12 blev "supervanligt".

**Fällor att veta (viktigt, de kostade oss en dag):**
1. **Djur spawnar bara när ny terräng skapas** (och i begränsad takt därefter). I redan utforskade områden dyker inga nya upp. Teleportera långt bort (`/tp @s 3000 100 3000`) för att testa.
2. **Du måste vara i rätt biom.** I vårt fall stod vi i gräsmark/djungelkant medan regeln bara gällde skog, taiga och savann. Använd `dev/dev-tools`: den loggar ytblock och djur runt dig var 30:e sekund, och loggar varje igelkott som uppstår (`<id> spawned cause=Spawned at x,y,z`). Lägg till `plains` tillfälligt för att bevisa att mekanismen fungerar.
3. Reglerna jämfördes med Mojangs egna (kanin/räv/kyckling i `Mojang/bedrock-samples`, mappen `behavior_pack/spawn_rules`). Vår första version hade en blockfilter `["minecraft:grass_block","minecraft:dirt"]` och aldrig några spawns. Om det var filtret eller bara fel biom vet vi inte säkert (kycklingens regel använder `"minecraft:grass_block"` i Mojangs egen fil). Efter att vi tog bort filtret (som räven) och bytte biom fungerade det. Börja utan blockfilter.
4. Biomtaggar vi använt: `forest`, `dappled_forest` (nytt, används av räv/kanin), `taiga`, `savanna`, `plains`. Kycklingen använder taggen `animal` (nästan alla biom med djur). Biomtaggen `forest` etc. finns i vanilla-reglerna; hitta fler genom att läsa Mojangs filer.
5. `difficulty_filter` nämns i dokumentationen som vanlig orsak till att mobs inte spawnar. Vi lade till den och släppte alla nivåer.
6. `doMobSpawning` måste vara `true` (dev-tools sätter det).
7. Servern kör fredligt läge i labbet; djur påverkas inte.

## Testa
- `/summon example:hedgehog` (alltid, oavsett spawn-regler) eller spawn-ägget.
- `/kill @e[type=example:hedgehog]` rensar och ger dig en ny modell att titta på efter ändringar.