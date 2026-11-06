# 7. Översättningar

Namn och texter ligger i `RP/texts/<språk>.lang`, ett värde per rad, och språken listas i `RP/texts/languages.json`:
```json
["en_US", "sv_SE"]
```
`en_US.lang`:
```
tile.example:ruby_block.name=Ruby Block
item.example:slingshot.name=Slingshot
entity.example:hedgehog.name=Hedgehog
item.spawn_egg.entity.example:hedgehog.name=Hedgehog Spawn Egg
```
`sv_SE.lang`: samma nycklar, svenska värden.

| Sak | Nyckel |
|---|---|
| Block | `tile.<id>.name` |
| Föremål | `item.<id>.name` |
| Entitet | `entity.<id>.name` |
| Spawn-ägg | `item.spawn_egg.entity.<id>.name` |
| Egna texter (menyer m.m.) | valfri, t.ex. `my.guide.title` |

- Spelare med engelskt språk ser `en_US`, svenskt `sv_SE`. Har du bara engelska i båda filerna (som vi hade en period) blir allt engelskt för alla.
- Radbrytning i ett värde: `\n`. Fet text: `§l ... §r`. Färg: `§c` (röd) osv.
- Undvik tabbar och `#` i värden (`#` kan tolkas som kommentar).
- **I skript:** skicka översättningsnycklar i stället för text:
  `player.onScreenDisplay.setActionBar({ translate: "my.no_ammo" })`
  `new ActionFormData().title({ translate: "my.guide.title" })`
  Då följer menyer och meddelanden spelarens språk.
- Efter byte av språk i spelet kan det krävas att man startar om Minecraft innan texterna uppdateras.
- Fler språk: lägg till `<språk>.lang` (t.ex. `de_DE`) och namnet i `languages.json`.

## Handbok i spelet
Vi gjorde en bok som öppnar en meny (`ActionFormData`) med en sida per sak, byggd på översättningsnycklar `my.guide.<id>.title` / `.body`. Mallen finns i `templates/script/guide-book.js`. Boken delas ut första gången en spelare går in i en värld (`playerSpawn` + tagg). Den visas som en meny, inte som en riktig bok, för tillägg kan inte skriva text i vanilla-böcker.