# Algots skanner-addon

Startpunkt för ett nytt Bedrock-addon: verktyg för att bygga, testa på en lokal server och dela, plus dokumentation över allt vi lärt oss om att skapa block, föremål, djur, projektiler och mer.

Ett Minecraft Bedrock-addon: lägg ut en skanner, högerklicka på den (bara du som la ut den) så öppnas en dörr som ser ut som ett jordblock. Bygger på mallrepot `new-addon`.

## Snabbstart (Windows, PowerShell)

```powershell
.\tools\validate.ps1                   # kolla att all JSON är giltig
.\tools\build.ps1                     # bygger dist\scanner.mcaddon
.\tools\get-server.ps1 -AcceptEula    # en gång: hämtar Mojangs Bedrock-server till server\ (~80 MB)
.\tools\server.ps1 restart            # deploya addons + starta servern dold (datorn somnar inte medan den kör)
```
Anslut i Minecraft på `127.0.0.1:19132`. Göra dig själv operatör (behövs för `/give`, `/summon`): se [docs/01-arbetsflode.md](docs/01-arbetsflode.md).

## Mappar

| Mapp | Innehåll |
|---|---|
| `addons/<namn>/BP` | Behavior pack: vad saker *gör* (block, föremål, djur, recept, loot, spawn, script) |
| `addons/<namn>/RP` | Resource pack: hur saker *ser ut* (modeller, texturer, animationer, namn) |
| `dev/dev-tools` | Endast för labbservern: alltid dag, spawn-loggar. Delas aldrig |
| `blockbench/` | Dina `.bbmodel`-källfiler från Blockbench |
| `templates/` | Färdiga mallar att kopiera in i ett addon |
| `docs/` | Guider (läs i ordning första gången) |
| `tools/` | PowerShell-verktyg |

## Dokumentation

1. [Arbetsflöde och server](docs/01-arbetsflode.md)
2. [Block](docs/02-block.md)
3. [Föremål och recept](docs/03-foremal-och-recept.md)
4. [Djur och mobs (entiteter, spawn, loot)](docs/04-djur-och-mobs.md)
5. [Script API](docs/05-script-api.md)
6. [Föremål i handen (sköld, vapen) och attachables](docs/06-hallna-foremal.md)
7. [Översättningar](docs/07-oversattning.md)
8. [Blockbench](docs/08-blockbench.md)
9. [Paketera och dela (GitHub, Android)](docs/09-paketera-och-dela.md)
10. [Felsökning och fällor](docs/10-felsokning.md)

## Byta namn
1. Byt namn på mappen `addons/example` och ändra `example` i texturnamn (`example_example_block`), identifierare (`example:`), `resource_pack_name` i `terrain_texture.json` och språkfilerna. Sök efter `example` i hela repot.
2. Ändra `NAMESPACE` i `dev/dev-tools/BP/scripts/main.js`.
3. Byt **aldrig** UUID:erna i manifesten efter att du delat addonet. Då tror Minecraft att det är ett nytt paket.
4. Nytt addon helt från början: kopiera `addons/example`, generera nya UUID:er (`[guid]::NewGuid()`) i båda manifesten.

## Licens
MIT, se `LICENSE`.