# CLAUDE.md

## Projekt: Algots skanner-addon
Ett Bedrock-addon i `addons/scanner`, namnrymd `algot:`. Innehåll:
- `algot:scanner`: ett block. Den som lägger ut det blir ägare (sparas som dynamisk egenskap `scanner:owners` i världen). Ägarens högerklick skannar i 1 s och öppnar/stänger alla `algot:dirt_door` inom 5 block. Andra spelare får "Nekad". Smyg + högerklick går igenom (för att kunna bygga mot den).
- `algot:dirt_door`: ett block som ser ut som jord (vanillans `textures/blocks/dirt`). Läget `algot:open` styr: stängd = hel kub med kollision, öppen = tunn panel (3/16) längs sidan av rutan, med kollision, så att man kan gå in bakom den (som en riktig dörr som svängts upp). Panelens sida följer `minecraft:cardinal_direction` (placeringsriktning); vilken kant som blir gångar är inte provat i spelet. Bygg dörren två block hög.
- `algot:security_camera`, `algot:tv`, `algot:keycard` (`BP/scripts/cameras.js`): **koppla** genom att klicka på en kamera med nyckelkortet och sedan på TV:n med kortet (obegränsat avstånd, även mellan dimensioner; en TV kan ha flera kameror; smyg + kort på TV:n tar bort alla kopplingar). Kopplingarna ligger i världens dynamiska egenskap `scanner:links` (TV-plats -> kameror med plats och riktning). **Titta:** klick på TV:n med kort tänder den (animerad skärm, `algot:on`) och spelaren ser världen från den kopplade kameran via `player.camera.setCamera("minecraft:free", ...)` i 20 s (rörelse låses med `inputPermissions`; smyg avbryter). W (framåt/styrspaken framåt, `player.inputInfo.getMovementVector()`) byter kamera, A/D vrider upp till 90° (`aimCamera`). Mörkersyn + `conduit_power` medan man tittar. Ligger kameran >48 block bort eller i en annan dimension flyttas spelaren dit (osynlig, `resistance` 255) och tillbaka efteråt; hemplatsen sparas i spelarens dynamiska egenskap `scanner:home` och återställs vid spawn om spelaren försvann mitt i. Bilden visas i spelarens vy, inte på TV-ytan (live-video på ett block går inte i Bedrock). **Ej provat i spelet:** flytten till avlägsna kameror, vilket håll A/D vrider åt, och att inmatning syns medan rörelsen är låst (loggas som `rörelseinmatning syns`).
- `algot:laser` (`BP/scripts/laser.js`): sändare som skickar en röd stråle (partiklar, 0,5 block över blockets fot) upp till 24 block rakt fram åt blockets `cardinal_direction` tills ett fast block. Den som korsar strålen (alla levande utom ägaren) börjar brinna i 5 s (omtändning tidigast efter 2 s). Hoppar man över strålen räknas det inte. Sändare sparas i världens dynamiska egenskap `scanner:lasers`. Partikeln `minecraft:redstone_wire_dust_particle` provas först, reserv `basic_flame_particle` (loggas som `laser: partikel ...`). Recept: järn, redstone, diamant.
- `algot:spring` (`BP/scripts/spring.js`): fjäderblock. En vanilla-matta (vilken färg som helst) ovanpå fjädern: den som står på mattan skjuts ~70 block upp med effekten `levitation` (amplitud 19, 78 ticks) och faller sedan ner med vanlig fallskada (ingen resistans). Servern loggar `spring: toppen N block över starten` efter varje flygning: justera `LEVITATION_AMP`/`LIFT_TICKS` tills det blir ~70. Recept: 6 järn + 2 slembollar. **Ej provat i spelet** (höjden är oprövad).
- `algot:soap` (Diskmedel, `BP/scripts/soap.js`): tunn pöl (1/16 hög, genomskinlig grön, friktion 0,9). Den som står på den (på marken) halkar: knuff framåt, `slowness` 2 s, 3 s mellan halkningar och förlorar `HEARTS_LOST` = 6 hjärtan (12 hälsopoäng) via `applyDamage` (orsak `fall`). Tolkade \"6 liv\" som 6 hjärtan: ändra konstanten om 6 poäng avsågs. Recept: glasflaska + slembolle + limegrön färg -> 4 st. **Ej provat i spelet.**
- **Kodlås** (`BP/scripts/codelock.js`, kräver `@minecraft/server-ui`): `algot:code_door` (blir två hög), `algot:code_hatch` och Kodkista (`algot:code_chest_item` ställer ut en vanlig `minecraft:chest` med lås). Den som sätter ut väljer kod; alla måste skriva den. Dörr/lucka stängs efter 5 s, kistan kan öppnas i 15 s efter rätt kod. Ägaren byter kod med smyg + högerklick och är den enda som kan slå sönder; explosioner biter inte. Lås i världens egenskap `scanner:locks`. Trattar under kistan är inte spärrade.
- **Vapen** (`BP/scripts/weapons.js`, `gunblock.js`): Kanon är sedan 0.12.0 ett **block** `algot:turret` (skjuter med stråle på monster och andra spelare inom 16 block, vänder sig åt fyra håll via `algot:aim`; slå sönder för att plocka upp; `scanner:turrets`) och Mina (block `algot:landmine`, smäller under andra än ägaren, förstör inga block; `scanner:mines`). Användaren vill att placerbara saker är block, inte entiteter (vaktkycklingen och hjälpspelaren är varelser).
- **Toalett** (`algot:toilet`) och **Avloppsrör** (`algot:sewer_pipe`, `BP/scripts/toilet.js`): högerklick spolar spelaren genom de ihopkopplade rören till röret längst bort (max 300), ut bredvid sista röret. Rören saknar kollision.
- **Hjälpspelare** (`algot:helper_item` -> `algot:helper`, `BP/scripts/helper.js`): tämjs av den som sätter ut den, följer, slåss mot monster; högerklick ger meny (följ, stanna, läk, mat, gå hem).
- Raka skott (kanon, vaktkyckling): `has_gravity: false` + `keepStraight` i `BP/scripts/util.js`.
- **Servertestat utan spelare (0.8.0):** toalettens färd, minan, kanonens och äggets träffar, hjälparens strid mot husk, att blocken går att sätta ut. **Ej provat i spelet:** menyerna (koder, hjälparen), tämjning/följ ägare, kodkistans öppning, att sätta ut saker med föremål, utseenden.
- **Överlevnadsläget** (`BP/scripts/apocalypse.js`, `film.js`, 0.9.0): startar av sig själv. Dag räknas från första laddningen (`apoc:start`, `world.getDay()`). Dag 10 "film" (kameraåkning med statister + textrutor, riktig video går inte i Bedrock), dag 15 mutantvågor runt spelarna (tätast på natten), starkare varje dag (health_boost/strength/speed), löpare dag 17, bjässe dag 20 (slår sönder trä/glas/jord), jätte dag 30. Dag 25 giftig rök, **bara på natten** (`isNight`: tid 12500-23500; dimma `algot:toxic_fog`, skada; dagsljuset tar bort den; ej provat med spelare) utom nära `algot:fan` (radie 7) eller `algot:ventilation` (16, förlängs med `algot:air_duct`, 5 per rör). Fusk-kommandon: `/scriptevent algot:day N`, `algot:film`, `algot:wave`, `algot:apocalypse off|on|reset`. Kräver svårighet minst Lätt och att tiden går (labbservern: svårighet Lätt och dygnet går sedan 2026-12-05; dag 10 nås efter ca 3 h speltid, kommandona hoppar dit direkt).
- **Köttätande träd** (`BP/scripts/meat_trees.js`, omgjort 0.12.0): vanliga träd av vanliga block; `trees:meat` håller reda på vilka stammar som attackerar (3 block). Vilda: vanliga skogsträd förvandlas (`findTrunk`). Nedersta stocken bort = trädet dött. `algot:magnifying_glass` (kikare + 2 pinnar under): klicka på en stam 3-9 block bort -> fri kamera nära stammen och partikeln `algot:lens` (träring med glas) i 4 s, ansikte på köttträd. `algot:meat_sapling` (sapling + ruttet kött) växer på 2 min, benmjöl direkt.
- **Servertestat (0.9.0):** mutanter/statister går att skapa, fläkt-/rörräckvidd, bjässen slår sönder vägg, våg dag 32. **(0.12.0):** plantan blir ett träd direkt, stammen hittas av `findTrunk`, trädet och kanon- och kulspruteblocken skadar husk. **Ej provat i spelet:** kikarvyn (förstoringsglaset), att sätta ut kanon/kulspruta för hand (riktningen), vilda träd, balans.
- **Kulspruta** (block `algot:machinegun`, `BP/scripts/machinegun.js`, block sedan 0.12.0): bemannad. Ägaren står bakom och håller smyg, den skjuter dit man tittar (stråle). Slå sönder för att plocka upp. Recept: järnblock + armborst + redstone. **Ej provat i spelet:** smyg-styrningen med blocket.
- **Pistol och gevär** (`algot:pistol`, `algot:rifle`, ammunition `algot:bullet`, `BP/scripts/guns.js`, 0.11.0; modeller och texturer kopierade från `algots-pistol-addon` men med egna identifierare): pistol 4 i skada (0,4 s), gevär 9 (1 s). Recept: pistol `II/S ` (järn, pinne), gevär `III/IS `, 8 skott = järntacka + krut. Servertestat: träffar husk på 2-24 block. **Ej provat i spelet:** att skjuta som spelare, ammunitionen, hur de ser ut i handen.
- **Provat i spel 2026-12-05 (loggen):** fjädern (topp 71,5 block), toaletten, minan, filmen och vilda köttätande träd. Kanonens träffkod gav då `InvalidEntityError` (rättat i 0.11.0, liksom att minan utlöstes av förbiflygande skott; rättningarna är inte omprovade).
- Recept: skanner (järn, glasruta, redstone), jorddörr (2 jord + trädörr). Kod: `BP/scripts/main.js`.
- Texturerna `scanner_front.png`/`scanner_side.png` är kodgenererade platshållare; Algot kan rita om dem eller göra en modell i Blockbench.
- Labbservern kör på standardporten **19132** (v6: 19133), så att den dyker upp under Servrar/LAN i Minecraft. Pistol- och igelkottsservrarna använder samma port: kör bara en server åt gången (`server.ps1 stop` i den andra repot först).
- Status: laddat och validerat, **inte** provat i spelet än.

Minecraft **Bedrock** addon-projekt (Windows, PowerShell 5.1). Användaren är heltidsutvecklare; sonen är nybörjare och ska kunna följa med. Svara på **svenska**. Kod och identifierare på engelska. Spelets namn och texter på både engelska och svenska (se `docs/07-oversattning.md`).

## Gemensam skill (läs först)
Lärdomar som gäller alla addon-repon ligger i den personliga skillen `bedrock-addons` (källa:
`C:\Users\karld\OneDrive\Documents\Emil\bedrock-addon-skill`, eget git-repo, länkat till `~\.claude\skills\bedrock-addons`).
Den är nyare än `docs/` här (bl.a. projektiler, raka skott, granater, servertester, XP-justering med lägen).
- Läs skillens `SKILL.md` och rätt fil under `reference/` innan du bygger något nytt.
- Nya verifierade lärdomar som gäller fler addons läggs in i skillen och committas i skill-repot, inte bara här.
- Repo-specifika saker (namnrymd, vad addonet innehåller) hör hemma i repots egen `CLAUDE.md`.
- Nytt addon från den här mallen: behåll det här avsnittet i det nya repots `CLAUDE.md`.

## Layout
- `addons/<namn>/BP` (behavior pack) och `addons/<namn>/RP` (resource pack). Manifest i båda; BP har beroende på RP:s UUID/version.
- `dev/dev-tools`: endast labbserver (klart väder, spawn-loggar). Aldrig i `addons/`, aldrig i `.mcaddon`.
- `templates/`: kopierbara mallar. `docs/`: guider 01-10. `blockbench/`: `.bbmodel`-källor. `tools/`: skript.
- `server/` och `dist/` är ignorerade av git.

## Kommandon
```powershell
.\tools\validate.ps1                  # JSON + manifest-koll (kör efter VARJE redigering)
.\tools\bump-version.ps1 x.y.z        # version i båda manifest + paketnamn (höj alltid innan test/delning)
.\tools\build.ps1                     # dist\<addon>.mcaddon
.\tools\get-server.ps1 -AcceptEula    # hämta Bedrock-server (en gång; kräver användarens EULA-godkännande)
.\tools\server.ps1 restart            # stop + deploy + start dold (keep-awake)
Select-String server\server.log -Pattern 'ERROR|WARN|Server started'
```
Vänta ~45 s efter `restart` innan du läser loggen.

## Regler jag (Claude) ska följa här
1. **Läs skillen `bedrock-addons` och `docs/` innan du bygger något nytt** (skillen vinner om de säger olika), särskilt 04 (djur), 05 (script), 06 (hållna föremål), 10 (fällor). Kopiera från `templates/` och från Mojangs `bedrock-samples` (`github.com/Mojang/bedrock-samples`) i stället för att gissa format.
2. Redigera JSON genom att **skriva hela filen**, aldrig splitta/klippa strängar. Kör `validate.ps1` efteråt.
3. Använd `bump-version.ps1` för versioner (ett vanligt strängbyte av `[1, 21, 0]` träffade `min_engine_version`).
4. Alla recept i 1.20+ måste ha `unlock`.
5. Verifiera mot spelet/loggen, rapportera ärligt vad som är testat och inte. Jag kan inte se spelet: be användaren beskriva eller skicka skärmdump. Använd XP-tricket (docs/06) för att justera poser live.
6. Kör inga destruktiva git-kommandon (historikomskrivning blockeras). Sätt `user.email` innan första committen om e-post ska döljas.
7. Fråga innan: nedladdningar (nämn fil/källa/storlek), publicering (GitHub, releaser), ändring av Windows-inställningar. Användaren loggar själv in på GitHub.
8. Servern ska aldrig lämnas kvar i konstigt tillstånd: flytta världar till `server/worlds_backup/` i stället för att radera.
9. Commit-meddelanden slutar med `Co-Authored-By: Claude ...`-raden när sessionen kräver det. Små, tydliga commits.

## Viktigaste lärdomarna (detaljer i docs/)
- Djur spawnar bara i **ny terräng** och i **rätt biom**; börja spawn-regeln utan blockfilter; jämför med Mojangs (kyckling = vikt 10, flock 2-4). Logga med dev-tools.
- Servern dör om datorn somnar (watchdog) → `server.ps1 bg/restart` använder `keep-awake.ps1`.
- Klienten cachar paket per version → höj versionen vid varje test/delning; ha versionen i paketnamnet.
- `.mcaddon` = zip av två `.mcpack` med `/` i sökvägarna (inte `Compress-Archive`). Android: Cx File Explorer.
- Egen sköld "blockering" finns inte i JSON; gör det i skript. Hållna föremål: kopiera trident/shield-attachable och tuna poser med `query.player_level` (max ~24 000, `/xp` lägger till).
- `/locate biome` finns inte i Bedrock. Seed ur `level.dat`.
- Marketplace kräver partneransökan; genererade texturer är platshållare → gör figurer i Blockbench.

## Blockbench
Användaren gör modeller/texturer/animationer själv i Blockbench (Bedrock Entity-format) och exporterar in i `addons/<namn>/RP/...` (se docs/08). Jag skriver BP-sidan och klientdefinitionen och kontrollerar att identifier, texturväg och animationsnamn matchar. Be om en `.bbmodel` eller exporterade filer, och verifiera i spelet.