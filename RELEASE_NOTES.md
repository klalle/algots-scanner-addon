# Scanner addon v0.13.0

**New since v0.10.0**
- Pistol, Rifle and Bullets
- Turret and Machine Gun are now blocks: break them to pick them up
- Meat-eating trees look like ordinary trees. Click a trunk with the Magnifying Glass from a few blocks away to look for eyes and a mouth. Bone meal grows a Meat Tree Sapling at once
- Toxic smoke only comes at night
- Fixes for the Turret and the Landmine

**Heads up:** Turrets, Machine Guns and Meat Trees placed with an older version disappear. Place new ones.

**Note:** survival mode starts by itself in every world with this addon (needs difficulty Easy or higher). Turn it off with cheats: `/scriptevent algot:apocalypse off`.

This is an early version: some features have only been tested on a server without players, not played in game yet.

**Svenska:** nytt sedan 0.10.0: pistol, gevär och skott, kanon och kulspruta som block, köttträd som ser ut som vanliga träd (kolla med förstoringsglaset), giftig rök bara på natten. Kanoner, kulsprutor och köttträd från äldre versioner försvinner: sätt ut nya.

## Install
- **Windows / Android / iOS:** download `scanner.mcaddon` from [Releases](https://github.com/klalle/algots-scanner-addon/releases/latest) and open it with Minecraft.
- Create a new world, and enable both **Scanner BP** (behavior pack) and **Scanner RP** (resource pack). No experiments are needed.
- Requires an up-to-date Minecraft Bedrock (1.26 or newer).

**Svenska:** ladda ner `scanner.mcaddon`, öppna den med Minecraft, skapa en ny värld och aktivera både beteendepaketet och resurspaketet.

### Android tip
On some Android devices (for example Samsung tablets), tapping the downloaded file does not offer Minecraft, only Google apps. If that happens:
1. Install [Cx File Explorer](https://play.google.com/store/apps/details?id=com.cxinventor.file.explorer) from Google Play.
2. Open the Downloads folder in Cx File Explorer and tap `scanner.mcaddon`.
3. Choose **Minecraft** when asked which app to open it with.

## What is in it
| Name (EN / SV) | ID | What it does |
|---|---|---|
| Scanner / Skanner | `algot:scanner` | Right-click it (only the player who placed it) to open or close all Dirt Doors within 5 blocks |
| Dirt Door / Jorddörr | `algot:dirt_door` | Looks like a dirt block, swings open when scanned. Build it two blocks high |
| Security Camera, TV, Keycard / Övervakningskamera, TV, Nyckelkort | `algot:security_camera`, `algot:tv`, `algot:keycard` | Click a camera with the keycard, then the TV, to link them. Click the TV with the keycard to watch. W = next camera, A/D = turn, sneak = stop |
| Guard Chicken / Vaktkyckling | `algot:guard_chicken_item` | Stands still and shoots eggs at every player except the one who placed it |
| Laser | `algot:laser` | Sets anyone crossing the red beam on fire (not the owner) |
| Spring / Fjäder | `algot:spring` | Put any carpet on top. Step on the carpet to fly high up. Careful: you take fall damage |
| Dish Soap / Diskmedel | `algot:soap` | Step on it and you slip and lose 6 hearts |
| Code Door, Code Hatch, Code Chest / Koddörr, Kodlucka, Kodkista | `algot:code_door`, `algot:code_hatch`, `algot:code_chest_item` | Choose a code when you place it. Everyone must type it to open. Owner: sneak + right-click to change the code |
| Turret / Kanon | `algot:turret` | A block that shoots monsters and other players. Break it to pick it up |
| Landmine / Mina | `algot:landmine` | Explodes under anyone but the owner. Breaks no blocks |
| Machine Gun / Kulspruta | `algot:machinegun` | A block. Stand behind it, aim and hold sneak to fire. Break it to pick it up |
| Pistol, Rifle, Bullet / Pistol, Gevär, Skott | `algot:pistol`, `algot:rifle`, `algot:bullet` | Right-click to shoot. The rifle is slower but hits harder. Both use the same bullets |
| Toilet, Sewer Pipe / Toalett, Avloppsrör | `algot:toilet`, `algot:sewer_pipe` | Connect pipes to the toilet and right-click it to flush yourself to the far end |
| Helper Player / Hjälpspelare | `algot:helper_item` | A computer friend that follows you and fights monsters. Right-click for a menu |

## Crafting
| Item | Ingredients |
|---|---|
| Scanner | Top and bottom rows: iron ingots. Middle row: glass pane, redstone, glass pane |
| Dirt Door | 2 dirt + 1 oak door (any layout) |
| Security Camera | Rows: iron, glass pane, iron / iron, redstone, iron / iron, iron, iron |
| TV | Rows: iron, iron, iron / 3 glass panes / iron, redstone, iron |
| Keycard | Iron ingot + redstone + paper |
| Guard Chicken | Egg + gunpowder + iron ingot |
| Laser | Rows: iron, redstone, iron / redstone, diamond, redstone / iron, iron, iron |
| Spring | Rows: 3 iron / slime ball, empty, slime ball / 3 iron |
| Dish Soap (4) | Glass bottle + slime ball + lime dye |
| Code Door | Iron door + redstone + paper |
| Code Hatch | Oak trapdoor + redstone + paper |
| Code Chest | Chest + redstone + paper |
| Turret | Iron block + dispenser + redstone |
| Landmine (2) | Gunpowder + iron ingot + stone pressure plate |
| Toilet | 2 quartz + water bucket |
| Sewer Pipe (8) | Iron ingot + green dye |
| Helper Player | Bread + iron ingot + diamond |
| Machine Gun | Iron block + crossbow + redstone |
| Pistol | Rows: iron, iron / stick, empty |
| Rifle | Rows: iron, iron, iron / iron, stick |
| Bullet (8) | Iron ingot + gunpowder |
| Fan | 3 iron ingots + redstone |
| Ventilation Unit | Iron block + 2 redstone + diamond |
| Air Duct (6) | Iron ingot + glass pane |
| Magnifying Glass | Spyglass on top of 2 sticks (one column) |
| Meat Tree Sapling | Any common sapling + rotten flesh |

## Survival mode (starts by itself)
| Day | What happens |
|---|---|
| 10 | A short "film" on your screen: mutated monsters are coming. You have 5 days to secure your house |
| 15 | Mutant waves, stronger every day. Runners from day 17, wall-smashing Brutes from day 20, Giants from day 30 |
| 25 | Toxic smoke, but only at night. Stay near a **Fan** or a **Ventilation Unit** (extend it with Air Ducts) |

Needs difficulty Easy or higher. With cheats: `/scriptevent algot:day 15`, `/scriptevent algot:apocalypse off`.

**Meat trees** look exactly like ordinary trees in forests and attack if you get too close. Click a trunk with a Magnifying Glass from a few blocks away to look for eyes and a mouth. Bone meal makes a Meat Tree Sapling grow at once.

In creative mode everything is in the inventory. Names are available in English and Swedish.
