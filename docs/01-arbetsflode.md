# 1. Arbetsflöde och server

## Så hänger ett addon ihop
Ett addon är två paket som hör ihop:

- **BP (behavior pack)**: beteende och data. `blocks/`, `items/`, `entities/`, `recipes/`, `loot_tables/`, `spawn_rules/`, `scripts/`.
- **RP (resource pack)**: utseende. `entity/` (klientdefinition), `models/`, `animations/`, `animation_controllers/`, `attachables/`, `textures/`, `texts/`.

BP:ns manifest har ett *beroende* på RP:s UUID och version, så att Minecraft aktiverar båda tillsammans. `tools/validate.ps1` kontrollerar att de matchar.

Alla saker har en identifierare `namnrymd:namn` (t.ex. `example:example_block`). Välj en egen, unik namnrymd.

## Verktyg (`tools/`)
| Kommando | Gör |
|---|---|
| `.\tools\validate.ps1` | Kontrollerar att all JSON är giltig och att manifesten hänger ihop. **Kör efter varje redigering** (ett enda fel i en fil gör att Minecraft tyst hoppar över den) |
| `.\tools\build.ps1 [addon]` | Bygger `dist\<addon>.mcaddon` (två `.mcpack` i en zip, snedstreck i zip-sökvägar) |
| `.\tools\bump-version.ps1 1.2.0` | Sätter version i båda manifesten och lägger den i paketnamnet |
| `.\tools\get-server.ps1 -AcceptEula` | Hämtar Mojangs Bedrock-server till `server\` (en gång) |
| `.\tools\server.ps1 setup` | Skriver labb-inställningar i `server.properties` (kreativt, cheats, ingen allowlist, innehållslogg i konsolen) |
| `.\tools\server.ps1 deploy` | Kopierar alla addons och `dev/dev-tools` till servern och aktiverar dem i världen |
| `.\tools\server.ps1 restart` | `stop` + `deploy` + `bg` |
| `.\tools\server.ps1 bg` / `stop` | Starta dold i bakgrunden (logg i `server\server.log`) / stoppa |
| `.\tools\server.ps1 start` | Starta i förgrunden |
| `.\tools\dev-link.ps1 <addon>` | Kopierar packen till Minecraft-klientens dev-mappar på din PC (testa utan server) |

## Utvecklingsloop
1. Ändra filer → `.\tools\validate.ps1`.
2. `.\tools\bump-version.ps1 x.y.z` (**höj versionen**: klienten cachar resurspaket per version, och gamla versioner visas annars).
3. `.\tools\server.ps1 restart`, vänta ~45 s, kolla loggen (se nedan), anslut igen.
4. Bygg + dela när det funkar (se [09](09-paketera-och-dela.md)).

## Loggen
```powershell
Select-String server\server.log -Pattern 'ERROR|WARN|Server started|Pack Stack'
```
- Fel i recept, block och entiteter syns som `ERROR` direkt vid start (innehållsloggen är på).
- Skript skriver till loggen med `console.warn("...")`; det syns som `[Scripting]`.
- Fel i **resurspaket** (modeller, animationer, Molang) syns mest i klienten: Inställningar > Skapare > *Aktivera innehållslogg (GUI)*.

## Första gången: bli operatör och kunna ansluta
- Hämta servern: `.\tools\get-server.ps1 -AcceptEula`, sedan `.\tools\server.ps1 restart`.
- Anslut: Spela > Servrar > Lägg till server > `127.0.0.1`, port `19132`.
- Kan du inte ansluta från Minecraft för Windows (Microsoft Store) till `localhost`? Kör en gång i ett **administratörs**-PowerShell:
  `CheckNetIsolation LoopbackExempt -a -n="Microsoft.MinecraftUWP_8wekyb3d8bbwe"`
- `/give`, `/summon` m.fl. kräver operatörsrättigheter. `op <namn>` i spelchatten fungerar **inte** (du är inte operatör än). Lägg dig i `server\permissions.json` med ditt XUID (står i loggen vid anslutning: `Player connected: <namn>, xuid: ...`):
  ```json
  [{"permission":"operator","xuid":"DITT_XUID"}]
  ```
  Starta om servern. (`server.ps1 setup` sätter `default-player-permission-level=operator`, men det gäller bara spelare som ansluter första gången.)

## Server-fällor vi stött på
- **Datorn somnar → servern dör.** När Windows vaknar har klockan hoppat, Minecrafts skriptvakt (watchdog) ser en "hang" på ~30 min och stänger servern (`Watchdog ... Hang ... Starter BP`). `server.ps1 bg/restart` startar därför `tools/keep-awake.ps1`, som hindrar sömn medan servern kör (ändrar inga Windows-inställningar). Manuell vila/locket stänger servern ändå.
- **Ny värld:** flytta `server\worlds\<namn>` till en backup-mapp (radera inte) och kör `server.ps1 restart`. Operatörsrättigheter ligger kvar. Ny slumpad seed.
- **Seed:** står i `level.dat` (nyckeln `RandomSeed`). Användbart i en seedkarta (t.ex. Chunkbase, välj Bedrock) för att hitta biom. `/locate biome` fungerar **inte** i Bedrock, och Script API:ts `findClosestBiome` är bara beta.
- **Tid/väder:** `dev/dev-tools` låser dag och klart väder och slår på `doMobSpawning`.
- Alla hanterar samma Minecraft-version: servern hämtas som senaste, så klienten måste vara samma version eller nyare. `min_engine_version` är `[1, 21, 0]` i manifesten.