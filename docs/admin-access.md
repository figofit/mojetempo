# Správce Moje tempo

Přihlášení a deník fungují pod stejným účtem na mobilu i PC. Každý nový účet má
roli `user` a vzniká po ověření e-mailu a nastavení vlastního hesla.

Správce se určuje přesným ID existujícího účtu. ID účtu se zobrazuje po
přihlášení v aplikaci v části **Cíle a nastavení → Můj přístup → ID mého účtu**. Jde o
identifikátor, nikoli heslo nebo obnovovací klíč. Nikdy se neposílá heslo,
obnovovací klíč ani Cloudflare API token.

Po vytvoření svého účtu uživatel pošle jeho ID vlastníkovi nasazení. Ten po
ověření, komu účet patří, nastaví `accountId` v souboru `admin.config.json`
a odešle změnu do repozitáře. Automatické nasazení práva aktivuje. Výchozí
hodnota `null` neuděluje práva nikomu. Soubor neobsahuje tajemství a není
součástí veřejného balíčku aplikace; server jej načítá při sestavení.

Volitelná serverová proměnná `ADMIN_ACCOUNT_ID` má vždy přednost před souborem.
Je-li přítomná, ale prázdná nebo neplatná, přístup správce se zakáže i při
vyplněném souboru. Pro ruční konfiguraci Pages slouží projekt
**figofit-mojetempo → Settings → Variables and Secrets → Production**; po
změně je potřeba nové nasazení. Automatické nasazení musí zachovat stejnou
serverovou vazbu. Samotná změna lokálního úložiště nebo hodnoty `role` v
prohlížeči žádná oprávnění neuděluje. Nasazení změněného nebo odebraného ID
odebere práva při následujícím požadavku i již přihlášenému účtu.

V Silovém deníku otevři **Účet a zálohy → Uživatelé**. Přehled ukazuje e-mail,
datum založení a stav ověření stávajících účtů. Pozvánky čekající na přijetí
mají vlastní seznam. Server přehledu čte metadata účtů, souhrnné počty a stav
pozvánek. K obsahu deníku má přístup jeho vlastník.

API vždy vyžaduje platnou přihlašovací relaci a odpovídající hlavičku
`X-Tempo-Account`. Server rozhoduje o oprávnění sám. Odpovědi se neukládají do
cache. Bez správně nakonfigurovaného ID není žádný účet správcem.

## Pozvání a veřejná registrace

Správce zadá e-mail a zvolí **Vytvořit pozvánku**. Odkaz zkopíruje a pošle
pozvanému přímo. Po zapojení pošty se zobrazí **Poslat pozvánku** a odkaz
doručí aplikace. Odkaz platí 48 hodin. Příjemce nastaví heslo a dostane svůj
obnovovací klíč. Další pozvánku pro stejnou adresu lze vytvořit po minutě.
Úspěšná aktivace ukončí platnost zbývajících odkazů pro danou adresu.
Stav ověření e-mailu se nastavuje u odkazů doručených aplikací.

Výchozí režim je **Jen na pozvánku**. Tlačítko **Otevřít veřejnou registraci**
povolí žádosti o ověřovací e-mail s odkazem platným 30 minut. Přepnutí zpět
ukončí platnost rozeslaných odkazů z veřejné registrace. Pozvánky od správce
platí podle svého data vypršení.

### Nastavení nasazení

- Sdílená služba účtů při prvním spuštění vytvoří tabulky pro pozvánky a
  databázovou kontrolu z `migrations/0003_guard_account_creation.sql`.
  Založení účtu projde jen po zpracování platného odkazu. Tato podmínka platí
  i pro starší náhledy připojené ke stejné databázi.
- Pro pozvánky nastav na serveru `RESEND_API_KEY` a `ITFIT_ACCOUNT_FROM`.
  Adresa odesílatele musí patřit do ověřené domény v Resendu. Pro ověřovací
  odkazy používej doménu s vypnutým měřením kliknutí.
  [Nastavení odkazů v Resendu](https://resend.com/blog/introducing-custom-tracking-domain)
- Pro veřejnou registraci nastav také `TURNSTILE_SITE_KEY` a
  `TURNSTILE_SECRET_KEY`. Ve widgetu povol hosty, na kterých se bude formulář
  používat. Server ověřuje výsledek pro hosta a akci `itfit-registration`.
  [Dokumentace Cloudflare](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- Výchozí adresa pro odkazy je `https://sila.itfit.cz`. Náhled může určit
  vlastní adresu proměnnou `ITFIT_ACCOUNT_SETUP_ORIGIN`. Aplikace na této
  adrese musí obsluhovat `/sila/ucet/` a používat stejnou databázi účtů.
- Před veřejným oznámením vyzkoušej doručení do vlastní schránky, aktivaci z
  odkazu a otevření deníku na telefonu. Místní testy používají zkušební poštu
  a odezvu Turnstile.
