# 6. Föremål i handen: attachables, sköldar och vapen

Ett föremål med 2D-ikon i handen styrs av `hand_equipped`. Vill du ha en **egen 3D-modell i handen** (sköld, slangbälla, svärd) behövs en **attachable** (`RP/attachables/<namn>.attachable.json`), med modell, textur, animationer och en animation-controller. Det här var det jobbigaste vi gjorde: räkna med flera varv av justering, eftersom vinklar inte går att räkna ut i huvudet.

## Bästa genvägen: kopiera Mojangs egna
Alla vanilla-attachables ligger öppet i `github.com/Mojang/bedrock-samples` under `resource_pack/` (`attachables/`, `models/entity/`, `animations/`, `animation_controllers/`). Kopiera ett som liknar det du vill göra, byt identifierare/namn och forma din modell i **samma koordinater**, så fungerar redan beprövade handpositioner:

| Du vill ha | Kopiera från | Anteckning |
|---|---|---|
| Sköld | `shield` | Har färdiga positioner för förstaperson/tredje person, vänster/höger hand |
| Skaft + gaffel, spjut, slangbälla | `trident` | Håller föremålet riktat framåt i handen |
| Blockerande pose | `shield` (`query.blocking`) | Gäller bara vanilla-skölden |

## Attachable (skelett)
```json
{
  "format_version": "1.10.0",
  "minecraft:attachable": {
    "description": {
      "identifier": "example:slingshot",
      "materials": { "default": "entity_alphatest", "enchanted": "entity_alphatest_glint" },
      "textures": { "default": "textures/attachables/slingshot", "enchanted": "textures/misc/enchanted_item_glint" },
      "geometry": { "default": "geometry.example.slingshot" },
      "animations": {
        "wield": "controller.animation.example.slingshot.wield",
        "first_person": "animation.example.slingshot.first_person",
        "third_person": "animation.example.slingshot.third_person"
      },
      "scripts": { "animate": ["wield"] },
      "render_controllers": ["controller.render.item_default"]
    }
  }
}
```
Identifiern är samma som föremålets. Modellens första ben ska ha:
`"binding": "q.item_slot_to_bone_name(c.item_slot)"` (fäster modellen vid handen i rätt hand).

Animation-controller som väljer förstaperson/tredje person:
```json
"states": { "default": { "animations": [
  { "first_person": "c.is_first_person" },
  { "third_person": "!c.is_first_person" }
] } }
```
(För en sköld som visas olika i vänster/höger hand: `c.item_slot == 'main_hand'`.)

## Poser vi slutade med
**Slangbälla** (skaft + gaffel, byggd i tridentens koordinater: benet `pole` med `pivot [0,24,0]`, skaftet runt y 7–17 och gaffeln ovanför):
```
förstaperson:  position [-7, -5, -2]   rotation [152, -9, 25]   + modellens "tilt"-ben rotation [0, -45, 0]
tredje person: position [1.5, -4.5, -10.5]  rotation [97, -1.5, -49]  + "tilt" rotation [-45, 60, 0]
```
(`tilt` är ett barnben med pivot vid greppet, y=12, som låter dig vrida modellen runt handen utan att flytta den.)

**Sköld som lyfts när man ducka** (kopia av vanilla-skölden men `query.blocking` ersatt med `query.is_sneaking && query.is_item_name_any('slot.weapon.offhand', 'ns:thorn_shield')`). Vanilla-animationen flyttar skölden bara några pixlar eftersom spelarens arm gör resten, och det gör den inte för ett eget föremål. I **tredje person** fungerade det att ha en andra sköld-modell fäst vid **kroppen** (`"binding": "'body'"`, citattecken inuti strängen) som visas när man ducka, medan handmodellen göms (`scale 0.001`).

## Trick: justera poser live med XP-nivån
Att starta om servern för varje vinkelgissning är för långsamt. Använd i stället `query.player_level` i attachable-skriptet som en "ratt" (`pre_animation`): läs siffror ur nivån och mata in dem som offset i animationen.
```json
"pre_animation": [
  "variable.on = query.player_level >= 1000 && query.player_level < 10000;",
  "variable.d0 = math.mod(query.player_level, 10);",
  "variable.d1 = math.mod(math.floor(query.player_level / 10), 10);",
  "variable.tune_rz = variable.on ? (variable.d0 - 5) * 15 : 0;",
  "variable.tune_ry = variable.on ? (variable.d1 - 5) * 15 : 0;"
]
```
Och i animationen: `"rotation": ["variable.tune_rx", "variable.tune_ry", "variable.tune_rz"]` på `tilt`-benet.
Ställ in i spelet:
```
/xp -9999L @s      (nolla: /xp LÄGGER TILL nivåer, sätter inte)
/xp 5555L @s       (5 = nollläge för varje siffra; 6 = ett steg åt ett håll, 4 åt andra)
```
**Maxnivån är ca 24 000**: större tal ignoreras (en sjusiffrig kod fungerade inte). Håll dig till fyra siffror: t.ex. PY RX RY RZ med 2 enheter respektive 15° per steg. När det ser rätt ut: skriv ner koden för förstaperson och tredje person, räkna om till värden och **baka in dem** i animationerna, ta sedan bort tuning-koden. Detta funkade bra: 4525 (förstaperson) och 4295 (tredje person) gav rätt slangbälla.

## Vanliga misstag
- `hand_equipped: true` utan attachable roterar 2D-ikonen ~45°. Rita ikonen diagonalt (handtag nere till vänster) för tool-liknande föremål.
- Ändrar du en `.geo.json` eller animation: **höj versionen** (`bump-version.ps1`) och anslut om, annars ser du cachad gammal modell.
- Fel pivot gör att modellen "flyger bredvid handen". Handen ligger ungefär vid modellens y≈12 med tridentens poser.
- Ett textbyte med strängsplitsning i en JSON-fil kan förstöra filen. Skriv hela filen och kör `tools/validate.ps1`.
- Spelarens arm kan inte lyftas från ett tillägg (kräver att man ersätter spelarens klientdefinition, vilket vi inte gjorde).