# Sdílený deník: více klientských rozhraní

Klient v `clients/olda` zachovává vlastní renderer, styl a navigaci. Jeho formuláře používají `app.js`, datový model `domain.mjs` a `personal.mjs`, úložiště `storage.mjs` a pravidla slučování `sync-rules.mjs`. Serverová implementace je společná v `worker/index.mjs`.

## Nasazení a identita

Oba projekty Pages používají jediný binding D1. Každý hostitel má vlastní Secure HttpOnly SameSite=Strict cookie; cookie se nerozšiřuje na celou rodičovskou doménu. Identita je interní ID, nikoliv název hostitele. Volitelná delegace v `diary_links` vyžaduje konkrétní uloženou vazbu; obecná role správce přístup k deníkům neuděluje.

Osobní prezentace se dodává z konfigurace nasazení `OLDA_PRESENTATION` přes `/api/presentation`. Vrací pouze zobrazované texty; datum narození, účet, kontakty ani záznamy nevrací. Veřejný zdroj `clients/olda/src/data.json` obsahuje neutrální šablonu a prázdná data. Přihlášený deník se načítá samostatně z ověřeného API.

`scripts/build_olda.mjs` sestaví další klientské rozhraní a přibalí společný Worker. `scripts/cloudflare_build.mjs` aktualizuje existující projekty; před změnou bindingu ověřuje existenci cílového projektu a připravené databázové vazby. DNS a nameservery nemění. Běžný zápis aktualizuje D1 bez nového nasazení.

## Knihovna cviků

Oldův zápis používá místní kopii 137 aktivních cviků ze Síly (prosinec 2026). Základní katalog doplňují varianty strojů a úchopů. Při aktualizaci zachovej veřejné identifikátory a zkontroluj české názvy a synonyma v `exercise-index.mjs`. Vyhledávání funguje i offline. Záložka „Moje“ přidává oblíbené a dříve zapsané cviky včetně vlastních názvů.

Síla má vlastní úložiště `/api/strength`. Přihlášení ITFIT a shodné identifikátory cviků samy o sobě nepřenášejí tréninky mezi Sílou a deníkem `/api/diary`. Výběr cviku žádné údaje do Síly neposílá.

Pro porovnání výkonů se používá `exerciseId` nebo přesná shoda názvu či známého synonyma. Částečné shody slouží jen k hledání. Pole `reps` vždy udává celkový počet opakování v sérii. Volitelné `repsPerSide` označuje stejný počet opakování na každou stranu a jeho dvojnásobek se musí rovnat `reps`. Do objemu se započítá jen celkový počet.

## Legend Gym v obou denících

V Oldově aplikaci otevře majitel **Více → ITFIT Síla**. Vybere **Legend Gym**, **S Michalem** nebo obě možnosti a potvrdí **Propojit se Sílou**. Při prvním otevření Síly se přihlásí stejným účtem ITFIT. Každý web má vlastní přihlášení na 14 dní. Vypnutí zachová obě kopie už přenesených tréninků. Propojení je ve výchozím stavu vypnuté. Trenér je nemůže zapnout ani přes import zálohy nebo změnu sdíleného deníku. Oprávnění platí pouze pro aktuální dvojici účtů v `diary_links`.

Volba **Legend Gym** přenáší oběma směry samostatné dokončené silové tréninky od data zapnutí podle pražského času. V Síle vyplň místo **Legend** nebo **Legend Gym**. V Oldově deníku stačí u příslušného dne v plánu potvrdit účast nebo v samostatném tréninku označit **Legend Gym**. Volba **S Michalem** přidá do Síly kopie datovaných společných silových tréninků s cviky včetně těch dřívějších. Zachovává skutečné pořadí podle kotvy deníku. Ze samotného historického počtu chybějící tréninky nevytváří. Úprava v Síle nepřepisuje společný deník. Tuto volbu musí majitel zapnout i v případě, že už dříve propojil Legend. V tabulce propojení označuje hodnota 1 Legend, 2 společné tréninky a 3 oba výběry.

Koncepty, programy, fotky, volný text poznámek, souřadnice a pracovní agenda se nekopírují. Přenáší se datum, délka, názvy cviků, pracovní série, počty opakování nebo sekund, zátěž, mobilita a YTWL. Síla má u jednostranných cviků počet za jednu stranu, Olda součet za obě. Pro rovnoměrné rozdělení musí být součet sudý.

Brána Síly zpracuje uložené změny během načtení deníku, návratu do aplikace a po úspěšném zápisu. Vlastní služba Síly stále ověřuje přístup i revizi. Šifrovaná spojení obou aplikací nepřenášejí přihlašovací údaje mezi weby. Služba používá jen svou dosavadní vazbu `SILA_SERVICE`. Staré přihlášení, neshoda vlastníka, nepovolený účet nebo změna trenéra přenos zastaví.

Tabulka `legend_links` drží stav propojení, přiřazení ID a otisky naposledy sjednocených údajů. Jednoznačnou účast lze doplnit o cviky i později. Při rozdílných souběžných změnách se zachovají obě verze. Majitel uvidí upozornění ve Více. Smazání se na druhý web nepřenáší. Změny sdíleného deníku se zálohují v `diary_history`. Testy `tests/legend-sync.test.mjs` používají jen dočasná data.

Pro společné vydání přidej do stejného bloku na konci zprávy commitu `ITFIT-Gateway: legend` a `ITFIT-Deploy: olda`. Cloudflare nejdřív ověří stávající službu a databázi, potom nasadí bránu a klienta. Samotné `ITFIT-Deploy: olda` dál aktualizuje jen osobní web.

## Model a převod

Volitelná pole zahrnují série, opakování, zátěž, společný trénink, příznak neznámého času, energii, vlastní definice návyků, vlastní údaje a osobní plán. Sdílejí se také fotografie, místa, pohybové vzory, split, týdenní plán, cíle, moduly a období klidu. Validace i JSON zálohy zachovávají tato pole.

`legacy-olda.mjs` převádí starší formát bez vymýšlení minut, sérií nebo pohybových vzorů. Stabilní ID brání duplikaci položek. Provozní převod používá importní ledger a soukromý archiv úplného původního exportu; exporty, přístupové údaje a skutečné záznamy nepatří do repozitáře. Předchozí revize sdíleného deníku uchovává `diary_history`.

## Kontroly

`tests/olda-integration.test.mjs` používá výhradně syntetické fixture nad izolovanou SQLite: dva hostitelé, společná identita, delegace, zamítnutí cizího účtu, obousměrná úprava bez duplikace, fotografie po bajtech, archiv revizí a offline sloučení. `tests/olda-build.test.mjs` kontroluje původní renderer, šablonu bez osobních dat, společný server a PWA balíček. Běžný testovací běh se nepřipojuje k produkčním účtům.

## Středa jako střed (klient Olda, 2026-12)

Oldův klient má vlastní obrazovky **Středa** (`overview`), **Týdny** (`stats`) a **Cviky** (`lifts`) v `clients/olda/src/shared.mjs`. Logika je bez DOM v `week-log.mjs` a sestavení ji kopíruje do `olda-dist` i do seznamu shellu service workeru.

`app.js` k tomu má jen úzké háčky aktivní pouze při `window.ITFIT_ORIGINAL`:

- `views` a `render[view]`: klient vykreslí vlastní obrazovku. Kontext obsahuje `today`, `signedIn`, `canWrite`, `icon`, `summary` (průměry) a `history` (celá historie spolupráce).
- `actions[name]`: Oldovy akce se obslouží dřív než obecné.
- `connect(api)`: klient dostane `persist`, `render`, `notify`, `getState`, `getAccount`, `openEntry` a `canWrite`. Všechny zápisy jdou přes `persist`, takže platí běžná synchronizace a slučování.

Nová volitelná pole nastavení validuje `personal.mjs` na klientu i serveru:

- `weekReports[]`: `{id:'week-YYYY-MM-DD', week (pondělí), solo 0–14|null, cardio 0–14|null, approx, status ''|'sick'|'rest', said ≤500}`. V `sync-rules.mjs` se slučuje jako kolekce podle `id`, takže dvě zařízení odpovídající na různé týdny se nepřepíšou.
- `weekGoal {since (pondělí), target 1–14}`. Bez něj se použije pondělí nejstaršího slotu `trainingRoutine` a cíl 3.
- `coachNote {text ≤500, date}`.

Pravidla počítání:

- Společné tréninky (`isJointTraining`) se počítají jen ze zápisů.
- Samostatné tréninky a kardio jsou `max(datované zápisy, odpověď)`. Odpověď proto nikdy nesníží skutečné záznamy.
- Průměry a historie spolupráce dál vycházejí jen z datovaných zápisů.
- Poměr týdnů 3× hodnotí jen známé týdny bez nemoci či pauzy. Běžící týden se započítá, jen když je splněný.

Zápis tréninku (`saveSession`) ukládá běžné `workout.exercises` řádky `{pattern,name,sets,reps,weight}`, tedy stejný formát jako silový deník:

- Více vah u jednoho cviku jsou samostatné řádky.
- Prostý trénink téhož dne a druhu bez cviků se doplní, druhý se nevytvoří.
- Kotvě `jointTrainingAnchor` (#131) nejde změnit datum ani příznak `together`.
- Rekordy počítá `exerciseTimeline` z nejtěžší série tréninku: `first`, `weight`, `reps` při stejné váze.

**Nasazení:** starší klient nebo Worker nová pole při validaci zahodí. Proto se `olda.itfit.cz` a `moje.itfit.cz` běžně nasazují spolu.

Výjimka z 5. 12. 2026: nasadila se jen `olda.itfit.cz` (projekt `olda-itfit`) skriptem mimo repozitář. `moje.itfit.cz` zůstalo na původním nasazení, což skript ověřil podle ID nasazení. Dokud nová verze nedorazí i na `moje.itfit.cz`, upravuje se Oldův deník jen na `olda.itfit.cz`.

Push do `main` spustí `scripts/cloudflare_build.mjs`. Běžný commit nasadí obě aplikace. Poslední samostatný odstavec zprávy `ITFIT-Deploy: olda` vybere pouze stávající projekt Oldy. Trailer `ITFIT-Deploy: strength-gateway` vybírá druhý projekt.

### Soukromý deník a zápis

Bez účtu s přístupem je vidět jen uvítání. Fotografie, věnování i záznamy se načítají po ověření vlastníka nebo propojeného trenéra. Při aktualizaci klient vyřadí starou veřejnou kopii v tomto prohlížeči a zachová offline data účtů.

- Cviky lze přesouvat za úchyt, šipkami nebo z klávesnice. Přesun zachová všechny série. Volitelné příznaky `didMobility` a `didYtwl` platí pro celý trénink.
- Účast „Byl jsem“ je hotový samostatný zápis. Doplnění cviků upraví stejný záznam. Pokud chybí vlastní sestava, lze převzít jen názvy ze společného tréninku.
- Přehled srovná nejtěžší sérii s posledním měřením daného cviku. Historické záznamy bez údajů a první změřený výkon nezakládají rekord.
- Po pauze aspoň 21 dní je návrat vidět sedm dní od společného tréninku. Každý desátý společný trénink má v Kronice vlastní kartu s volitelnou fotkou a vzkazem z poznámky tréninku. Číslo vychází ze společného pořadí včetně historické kotvy. Číslo 150 zůstává i v záložce Spolu s rekapitulací prvního Divu světa.
- Pro ukázku lze spustit místní náhled s proměnnou `OLDA_PREVIEW` nastavenou na `return`, `photo` (další společný trénink má číslo 140) nebo `wonder`. Oslava se zobrazí po uložení společného tréninku v ukázkovém deníku.

**Kontroly:** `tests/week-log.test.mjs` ověřuje validaci a slučování, počítání týdnů, výchozí cíl, navázání pořadí na #131, rekordy a zápis bez zdvojení.

**Náhled:** `node scripts/olda_preview.mjs` (v `.claude/launch.json` jako `olda-dev`, port 8894) sestaví `olda-dist`, zabalí společný Worker a spustí ho nad SQLite v paměti. Má jen fixture účty `@example.test` a ukázková data s pořadím od 131; produkce se nedotýká. Po novém sestavení je v prohlížeči potřeba odregistrovat service worker, nebo načíst adresu s novým parametrem dotazu.

## Spolu: společné věci Oldy a Michala (klient Olda, 2026-12)

Záložka **Spolu** (`together`, trasy `#spolu`, `#questy`, `#rok`) je v `clients/olda/src/shared.mjs`. Logika bez DOM je v `collab.mjs`; sestavení ji přibalí do `olda-dist` i do shellu service workeru. `app.js` se kvůli tomu neměnil, záložka používá stávající háčky `views`, `render`, `actions` a `connect`.

Nová volitelná pole nastavení validuje `personal.mjs` (`COLLAB_AREAS`, `COLLAB_OWNERS`):

- `quests[]`: `{id:'quest-…', title ≤140, owner olda|michal|spolu, area trenink|web|site|google|prezentace|jine, kind ''|away|idea|deck, status open|done|dropped, agenda, due, note ≤500, createdAt, doneAt}`. Uzavřený quest není na agendě.
- `workLog[]`: deník údržby `{id:'log-…', date, area, text ≤200}`, nejvýše 2000 položek.
- `collabLinks[]`: nejvýše 12 odkazů `{id:'link-…', label ≤60, area, url '' nebo https, note ≤140}`. Mezery, uvozovky a znaky `<>` jsou zakázané.
- `greeting {text ≤1500, from, until}`.

`sync-rules.mjs` slučuje `quests`, `workLog` a `collabLinks` po položkách podle `id`. `greeting` se slučuje jako hodnota.

Pravidla:

- `agenda()` vrací otevřené questy s `agenda` nebo s termínem do dne příštího setkání, plus poslední proběhlý týden bez odpovědi.
- `quickRequest()` vytvoří Michalův quest na příští setkání. Dovolená má termín v první den.
- `yearReview()` počítá společné tréninky roku z historické rekonstrukce plus nových datovaných zápisů (`historicalTotals`). K tomu přidá rekordy roku, nejlepší posun nejtěžší série, splněné týdny, questy a údržbu po oblastech.
- Prosinec ukazuje aktuální rok, leden ještě ten minulý.

Soukromí: veřejný zdroj neobsahuje žádné Oldovy adresy ani značky. Odkazy a přání existují jen v soukromém deníku a náhled používá `example.com`.

**Kontroly:** `tests/collab.test.mjs` ověřuje validaci a slučování, stavy questů, rychlé požadavky, složení agendy, deník údržby a odkazy, okno přání a čísla ročního přehledu.

## Odškrtni týden: Olda zapisuje sám (klient Olda, 2026-12)

Karta **Odškrtni týden** na Středě (`pingCard` v `clients/olda/src/shared.mjs`) se ukáže každému přihlášenému účtu s přístupem k deníku, ne jen v režimu **Zapisujeme spolu**. Ukládá přes `persist(update,{quick:true})` v `app.js`. Volba `quick` přeskočí kontrolu přepínače psaní, ale účet jen ke čtení dál zápis odmítne.

- Dny týdenního plánu (`trainingRoutine`) jsou dlaždice z `trainingRoutineWeek()`. **Byl jsem** volá `ping()` z `week-log.mjs` s názvem slotu. **Nebyl** a **Zpět** volají `answerTraining(…,'no'|'reset')`, tedy stávající `trainingSkips`.
- Společný den odškrtává jen Michal (`diary.mode==='coach'`). Olda u něj vidí „odškrtne Michal“.
- Pod dlaždicemi je výběr dne (posledních 7 dní). Pro vybraný den jde zapsat trénink navíc, kardio (`PING_CARDIO`) a návyky (`toggleHabit`). Přepínač **Minulý týden** je vidět, jen dokud do okna 7 dní patří aspoň jeden jeho den.
- `ping()` nikdy nezdvojí zápis stejného dne a druhu. Vrátit jde jen prostý zápis bez cviků a poznámky (`unping()`). Kotvu společného pořadí vrátit nejde.
- `weekSummary()` bere týden s vynechaným dnem plánu jako zodpovězený (`skipped`), takže se na něj „Co říkal Olda“ už neptá.

Nová volitelná data:

- Záznam aktivity má volitelné `by: 'owner'|'coach'` (`personalEntry` v `personal.mjs`). Zapisuje ho jen karta, podle `account.diary.mode`. Starší klient pole při úpravě zápisu zahodí, nic dalšího se nemění.
- Slot `trainingRoutine[]` má volitelné `time` ve tvaru `HH:MM`. `setMeetingTime()` ho nastaví společnému slotu. `meeting()` vrací `time`. Klient Olda bez uloženého času ukazuje 08:00.

**Michalův přehled:** karta **Olda si odškrtl sám** (`ownFeed`) je vidět jen účtu trenéra. Ukazuje zápisy s `by:'owner'` za 14 dní (`recordsBy()`), čas zápisu a odškrtnuté návyky v tomto týdnu. „Nové“ jsou zápisy po posledním otevření na tomto zařízení (`localStorage` `olda-own-seen`). Nic se neodesílá a nesynchronizuje.

**Kalendář:** **Do kalendáře** stáhne soubor `trenink-olda-michal.ics` z `meetingCalendar()`. Obsahuje týdně se opakující událost v `Europe/Prague` (60 minut, stálé UID), takže opakovaný import událost jen aktualizuje.

Poznámka: `clients/olda/src/shared.css` v režimu jen ke čtení skrývá prvky s `[data-habit]`. Čipy návyků na kartě proto používají `data-habit-id`.

**Kontroly:** `tests/week-log.test.mjs` ověřuje:

- autora zápisu a vyplnění slotu plánu,
- „tentokrát ne“ jako odpověď týdne bez tréninku,
- čas setkání, jeho validaci a výstup iCalendar.

Náhled (`scripts/olda_preview.mjs`) má dva ukázkové zápisy s `by:'owner'`.

## Středověk: výchozí vzhled (klient Olda, 2026-12)

Od 5. 12. 2026 je středověk výchozí vzhled. Zapne se vždy, kromě případu, kdy je v `localStorage` `olda-skin` uložené `classic`. Klasický vzhled se volí ve **Více → Vzhled** a volba platí jen pro dané zařízení. Do deníku, zálohy ani na server se nic neukládá. moje.itfit.cz se nemění.

Styly jsou vložené přímo v `index.html` a modul `olda-shared.mjs` běží až po nich. Mapa barev proto zachytí všechna pravidla už při prvním načtení. Ověřeno v náhledu v čistém prohlížeči bez uložené volby: středověk se zapnul. Volba klasického vzhledu vydržela i po obnovení stránky a mapa barev se pak vůbec nesestavila.

- **Barvy:** `realm.mjs` (`medievalValue`, `medievalColor`) přepočítá barvy běžné palety:
  - mech a limetka se mění na dřevo, pergamen a zlato pochodně,
  - zlatá na rumělkovou,
  - modrá na lazurovou.
- Jak se vzhled zapne: `applySkin()` v `clients/olda/src/shared.mjs` jednou projde všechna pravidla stylů a vloží jeden `<style id="olda-skin-map">`. Ten se vypíná atributem `media`.
  - Opakuje každou barevnou deklaraci, i bez barvy (`var()`, `inherit`), aby pozdější pravidla dál přebíjela dřívější.
  - Vynechává pravidla se `skin-medieval`.
- **Písmo a ozdoby:** jsou v `flow.css`, každé pravidlo začíná `body.skin-medieval`. Patří sem patkové písmo ze systému (Palatino a Georgia, nic se nestahuje), rámy, hrad v pozadí odpočtu (vlastní SVG) a karta Říše.
- **Éry podle společných tréninků (`realm()`):**
  - Osada 0–49, Tvrz 50–99, Hrad 100–149, Království od 150.
  - První Div světa stojí u 150. tréninku, další každých 50 (`raisesWonder()`).
- **Suroviny:** jen existující součty.
  - Sláva = společné tréninky.
  - Síla = rekordy z `exerciseTimeline`.
  - Výdrž = kardio v mapě týdnů.
  - Kázeň = týdny splněné 3×.
- **Texty:** helper `say(plain, old)` přepíná vybrané hlášky:
  - pozdrav, odpočet, název karty týdne a výpravu týdne,
  - „Hlášení od Oldy“,
  - „Hlášení přijato“, „Vyzkoumáno“ a „Div světa postaven“.
- **„Vesničan zahálí“:** upozornění na den plánu v okně 7 dní, který proběhl bez odpovědi.

Žádná grafika, logo, písmo, zvuk ani názvy nejsou převzaté z existujících her.

**Oprava ve stejném kole:** dlaždice karty Odškrtni týden používaly třídy `.olda-tile(s)`, které už měly dlaždice v Týdnech a ročním přehledu. Na mobilu by je natáhly do jednoho řádku. Karta proto teď používá `.olda-plan-row`, `.olda-plan-tile`, `.olda-plan-day` a `.olda-plan-state`.

**Kontroly:** `tests/realm.test.mjs` ověřuje:
- hranice ér a Divů světa,
- římská čísla,
- převod barev (jednou, zachovaný kontrast, gradienty).
