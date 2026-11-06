# 9. Paketera och dela

## Bygga
```powershell
.\tools\validate.ps1
.\tools\bump-version.ps1 1.2.0      # höj ALLTID versionen först
.\tools\build.ps1                   # skapar dist\<addon>.mcaddon
```
En `.mcaddon` är en **zip med två `.mcpack`** (BP och RP), och varje `.mcpack` är en zip med `manifest.json` direkt i roten. `build.ps1` skriver zip-posterna med `/` (snedstreck). Windows PowerShell 5.1:s `Compress-Archive` skriver `\`, vilket kan göra att Android inte kan importera filen.

Versionen i paketnamnet (`Example BP 1.2.0`) gör att man ser vilken som är vilken i Minecraft. Utan versionsnummer i namnet ser alla versioner likadana ut och staplas på varandra (varje ny version sparas bredvid de gamla).

## Importera
- **Windows:** dubbelklicka på filen.
- **Android:** tryck på filen och välj Minecraft. Funkar det inte (bara Google/Wallet erbjuds): installera **Cx File Explorer** (Google Play), öppna filen därifrån och välj Minecraft. Meddelande-appar (t.ex. Messenger) som skickar filen vidare med riktigt filnamn funkar också. Orsaken (troligen): Chrome ger Android en intern adress utan filändelse, så ingen app matchar `.mcaddon`.
- Skapa en ny värld, aktivera **både** BP och RP.
- **Uppdatera:** se till att versionen är högre. Ta bort gamla paket: *Inställningar > Lagring > Resurspaket* (och *Beteendepaket*) > **Hantera** > ta bort. I en befintlig värld måste paketen tas bort ur världens lista och läggas till igen (eller skapa en ny värld).
- Från en server får spelare resurspaketet automatiskt vid anslutning, beteendet körs på servern.

## GitHub-repo och release
Installera GitHub CLI: `winget install --id GitHub.cli -e --source winget` (UAC-fråga som du måste godkänna; om det hänger, titta efter administratörsrutan). Logga in själv: `& 'C:\Program Files\GitHub CLI\gh.exe' auth login --hostname github.com --git-protocol https --web` (menyfritt; menyn i `gh auth login` strulade i panelen).
```powershell
gh repo create <namn> --public --source . --remote origin --description "..." --push
git push origin <tagg>
gh release create v1.2.0 dist/<addon>.mcaddon --title "..." --notes-file RELEASE_NOTES.md --latest
gh release edit v1.2.0 --notes-file RELEASE_NOTES.md    # ändra texten efteråt
```
Ta en tagg (`git tag -a v1.2.0 -m "..."`) vid varje release. Kontrollera efteråt att filen går att ladda ner utan inloggning och har rätt version.

**Innan du gör ett repo publikt:** kolla att `server/` och `dist/` inte är med (`git ls-files`), och sök efter hemligheter, XUID, personnamn och e-post (`git grep -n -i -E "xuid|password|token|@"`). Din e-post i commits blir synlig; vill du dölja den, sätt GitHubs noreply-adress (`<id>+<login>@users.noreply.github.com`) i `git config user.email` **innan** du committar (att skriva om historik efteråt kan blockeras av säkerhetsspärren).

Releasetext: se `RELEASE_NOTES.md` (på engelska är bäst om kompisar är internationella), med installation, Android-tipset, vad som finns i paketet och hur man uppdaterar.

## Minecraft Marketplace
Det går inte att bara ladda upp. Marketplace är ett ansökningsprogram (Minecraft Partner Program), Mojang granskar både skaparen och innehållet, och kvalitet och originalitet krävs. Platshållartexturer och genererade modeller räcker inte. Räkna med att göra egna modeller i Blockbench. Kolla programmets aktuella krav på minecraft.net innan du lovar något.

## Alternativ till GitHub
Skicka filen direkt (Drive, mejl, Messenger), eller lägg addonet på din server så får alla som ansluter det automatiskt.