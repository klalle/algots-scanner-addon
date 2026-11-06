# 8. Blockbench

> **Obs:** exakta menynamn i Blockbench nedan är skrivna från minnet och är **inte testade** i det här projektet (all modellering hittills gjordes som handskriven JSON). Kolla Blockbenchs egna menyer och dokumentation om något avviker.

Blockbench (gratis, blockbench.net, finns som Windows-program och i webbläsaren) är verktyget för att göra modeller, texturer och animationer för Bedrock. Allt vi handskrev i JSON (modeller, UV, animationer) görs i stället visuellt.

## Installera och starta ett Bedrock-projekt
1. Ladda ner Blockbench från blockbench.net.
2. *File > New > **Bedrock Entity*** för djur och andra mobs, *Bedrock Block* för block med egen modell, och *Generic Model* eller Bedrock Entity för attachables (sköld/vapen). Välj `Bedrock Entity` om du är osäker.
3. Sätt **Model Identifier** (t.ex. `geometry.example.hedgehog`) och **textur-storlek** (t.ex. 64x32). Texturstorleken i projektet måste vara samma som i `texture_width/height` i exporten.
4. Spara källfilen som `.bbmodel` i `blockbench/` i det här repot (den tas med i git, till skillnad från exporter).

## Rita modellen
- Skapa **Groups** (ben/bones) för delar som ska röra sig separat: `root`, `body`, `head`, `leg_fl`, `leg_fr`, `leg_bl`, `leg_br`. Gruppens **pivot** är rotationspunkten (ställ den vid leden: benets topp, huvudets bas).
- Lägg **kuber** i grupperna. 16 enheter = 1 block. Framsidan är mot **−Z** (norr).
- **Box UV** (standard) ordnar texturen automatiskt som ett kors. Du kan rita direkt i Blockbench (*Paint*-läget) eller exportera texturen och rita i ett annat program.
- Små detaljer (taggar, öron) kan roteras individuellt. Rotationen sparas på kuben med egen pivot.
- Håll nere antal kuber: några tiotal räcker för ett djur.

## Animationer
- Växla till *Animate*-läget, skapa en ny animation med namnet `animation.example.hedgehog.walk`, välj `loop`, och nyckelbilda benens rotation.
- Alternativ: kopiera vår Molang-gång (`Math.cos(query.modified_distance_moved * 38.17) * 40`, se [04](04-djur-och-mobs.md)) för enkla benrörelser.
- Spara/exportera animationer till en `.animation.json`.

## Exportera in i addonet
| Från Blockbench | Till |
|---|---|
| *File > Export > Export Bedrock Geometry* | `addons/<namn>/RP/models/entity/<namn>.geo.json` |
| Texturen (PNG, högerklicka > *Save*) | `addons/<namn>/RP/textures/entity/<namn>.png` |
| *Animation > Export Animations* (eller i *Animate*-läget) | `addons/<namn>/RP/animations/<namn>.animation.json` |
| Block-modell | `RP/models/blocks/<namn>.geo.json` |
| Attachable-modell | `RP/models/entity/<namn>.geo.json` (+ textur i `RP/textures/attachables/`) |

(Menynamn varierar lite mellan Blockbench-versioner. Leta efter *Export Bedrock Geometry* i *File > Export*. Blockbench kan också skriva ut hela *Entity*-definitioner om du vill.)

Efter exporten:
1. Kontrollera att **identifier** i `.geo.json` matchar det klientdefinitionen (`RP/entity/<namn>.entity.json`) pekar på (`"geometry": {"default": "geometry.example.hedgehog"}`).
2. Kontrollera att texturvägen i klientdefinitionen är utan `.png`: `textures/entity/hedgehog`.
3. Kontrollera att animationsnamnen i klientdefinitionen matchar de i `.animation.json`.
4. `.\tools\validate.ps1`, `.\tools\bump-version.ps1 x.y.z`, `.\tools\server.ps1 restart`, och `/summon example:<namn>` i spelet.

## Format att välja i exporten
- Bedrock Entity-geometri: formatversion `1.12.0` fungerar (vår igelkott). Attachables kopierade från vanilla använder `1.16.0` (har `binding`).
- Har du en nyare Blockbench som exporterar högre `format_version` (t.ex. `1.21.0`)? Det är också giltigt för moderna Minecraft. Blockbench-exporten brukar redan vara korrekt, så ändra bara om Minecraft klagar.

## Blockbench-fällor
- **Texturstorlek** som inte matchar `texture_width/height` ger förvrängda texturer.
- **Pivot** i fel punkt gör att ben "flyger" när de animeras (benet roterar kring sin pivot).
- **Dubbla namn** på grupper/animationer ger oförklarliga resultat. Namnge unikt.
- Modellen syns inte? Kolla `visible_bounds_*` i `description` (Blockbench sätter oftast bra värden). För små gränser får modellen att försvinna när kameran vrids.
- För hand-hållna föremål: gör modellen i samma koordinater som vanilla-modellen du kopierar (se [06](06-hallna-foremal.md)), annars blir poserna fel.

## Förslag på arbetsflöde (du i Blockbench, Claude/skript i resten)
1. Du gör modell + textur + animation i Blockbench och exporterar in i `RP/`.
2. Claude skriver BP-sidan (entitet, spawn, loot) och klientdefinitionen, validerar och startar om servern.
3. Du testar i spelet och rapporterar vad som ser fel ut; justeringar görs i Blockbench eller i animationsvärden.