# 10. Felsökning och fällor (samlat)

Allt här har hänt oss. Börja med `tools\validate.ps1` och loggen: `Select-String server\server.log -Pattern 'ERROR|WARN'`.

## Inget syns / något saknas i spelet
| Symptom | Trolig orsak |
|---|---|
| Ett recept, block eller entitet finns inte | JSON-fel (saknad klammer) eller felaktig struktur: servern loggar `ERROR` vid start. Kör `validate.ps1` |
| `ERROR [Recipes] ... 1.20+ Recipes require unlock data` | Receptet saknar `"unlock": [...]` |
| Texturen är svart/lila | Fel textur-nyckel (snabbnamn i `terrain_texture.json`/`item_texture.json`) eller fel sökväg (utan `.png`) |
| Namnet visas som `tile.ns:x.name` | Saknad rad i `.lang`, eller `languages.json` saknar språket |
| Ändringar syns inte | Cachad version. Höj versionen (`bump-version.ps1`), starta om servern, **anslut om** |
| Gamla paket ligger kvar efter import | Varje version sparas separat. Ta bort i *Inställningar > Lagring > Hantera* |
| Efter importen visas ingenting på Android | Se [09](09-paketera-och-dela.md): Cx File Explorer |
| Servern stängde av sig själv (`Watchdog ... Hang`) | Datorn somnade. Använd `server.ps1 bg/restart` (keep-awake) |
| `/give` ger "fel tillståndsnivå" | Du är inte operatör. `op` i chatten funkar inte; skriv in dig i `permissions.json` med XUID (se [01](01-arbetsflode.md)) |
| Kan inte ansluta till `127.0.0.1` från Windows-appen | `CheckNetIsolation LoopbackExempt -a -n="Microsoft.MinecraftUWP_8wekyb3d8bbwe"` (admin) |
| "Du har inte blivit inbjuden" | `allow-list=true` med tom lista. `server.ps1 setup` stänger av den för labbet |
| Djuret spawnar aldrig vilt | Se [04](04-djur-och-mobs.md): rätt biom, ny terräng, difficulty-filter, `doMobSpawning`, börja utan blockfilter |

## Fällor i verktyg och skript
- **Bumpa version med strängbyte** (`.Replace('[1, 21, 0]', ...)`) träffade även `min_engine_version`. Använd `bump-version.ps1`, som rör bara `"version": [...]`.
- **Delvis textbyte i en JSON-fil** (klippa en bit med `IndexOf`) kan förstöra filen. Skriv hela filen och kör `validate.ps1`.
- **PowerShell 5.1:** saknar `[math]::Clamp` (använd Min/Max), `Compress-Archive` skriver `\` i zip-sökvägar, `Set-Content -Encoding UTF8` lägger BOM (Minecraft klarade det, men `[IO.File]::WriteAllText` med `UTF8Encoding($false)` är renare). Tilläggskodning i konsolen kan visa `Ã¤` för `ä` utan att filen är fel.
- **Sammanfogade here-strings:** en `@' ... '@` utan avslutande radbrytning limmas ihop med nästa rad om du konkatenerar. Lägg `"`n"` emellan.
- **Windows tar bort filer?** Raderar inte: flytta världar till en backup-mapp (`server\worlds_backup`).
- **XP-kommandot:** `/xp 5555L @s` *lägger till* nivåer, och maxnivån är ca 24 000.
- **`/locate biome`** finns inte i Bedrock. Använd en seedkarta (seed ur `level.dat`).
- **Git:** en omskrivning av historik (`filter-branch`) blockerades av säkerhetsspärren. Gör rätt från början: sätt `user.email` innan första committen.

## Det vi inte lyckades med / bör göras annorlunda
- **Sköldens blockering** i JSON: finns inte. Gjordes med skript (taggar, 40 % tillbaka vid sneak) och en attachable som lyfts vid sneak.
- **Spelarens arm i blockerande pose** går inte att styra från ett tillägg.
- **Handposer** (slangbälla/sköld) tog över tio varv utan XP-tricket. Börja med att kopiera Mojangs trident/shield-attachable och använd tuning via `query.player_level` ([06](06-hallna-foremal.md)).
- **Texturer och modeller** vi genererade i kod var platshållare. Gör dem i Blockbench.
- **Marketplace** kräver partneransökan.

## Efter ändring: checklista
1. `.\tools\validate.ps1`
2. `.\tools\bump-version.ps1 x.y.z`
3. `.\tools\server.ps1 restart`, titta på loggen efter `ERROR`
4. Anslut, testa, rapportera vad som ser fel ut
5. `git add -A; git commit; git tag; git push` och `gh release create`