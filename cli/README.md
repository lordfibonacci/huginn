# huginn skipanalínutól

Lætur Claude Code lesa og skrifa vinnuborð Huginn (huginn.pro) beint. Tólið skráir sig inn sem venjulegur Huginn notandi með anon lykli, svo RLS ræður hvað það sér. Það notar aldrei service role lykil.

Plain Node ESM, Node 20 eða nýrra. Eina dependency er `@supabase/supabase-js` úr Huginn repoinu, svo keyrðu `npm install` í rót repoins fyrst.

## Uppsetning

1. Búðu til `~/.huginn/credentials.json` (á Windows `C:\Users\<notandi>\.huginn\credentials.json`):

   ```json
   {
     "url": "https://<verkefni>.supabase.co",
     "anonKey": "<anon lykill>",
     "email": "<netfang Huginn notanda>",
     "password": "<lykilorð>"
   }
   ```

   `url` og `anonKey` eru sömu gildi og `VITE_SUPABASE_URL` og `VITE_SUPABASE_ANON_KEY` í `.env`. Hjá Heimi er notandinn Claude þjónustunotandinn (`claude@huginn.pro`). Skráin fer aldrei í repo.

2. Prófaðu: `node cli/huginn.mjs login`.

3. Í repoi sem á að tengjast verkefni: skrá `.huginn-project` í rót með línunni `slug=<verkefni>`, til dæmis `slug=metta`. Annars þarf `--project <slug>` í hverri skipun.

Tólið geymir innskráningu í `~/.huginn/session.json` svo flestar keyrslur sleppa lykilorðinu. Óhætt er að eyða þeirri skrá, þá skráir tólið sig inn aftur.

Mappan `~/.huginn/` geymir lifandi lykilorð (`credentials.json`) og innskráningartóka (`session.json`). Tólið skrifar þær með `mode 0o600`, en það gerir ekkert á Windows, svo á sameiginlegri tölvu þarf að læsa möppunni handvirkt (Eiginleikar, Öryggi: aðeins þinn notandi).

Með `npm link` í rót repoins verður til skipunin `huginn`. Annars `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" <skipun>`.

## Skipanir

| Skipun | Hvað hún gerir |
|---|---|
| `huginn login` | Skráir sig inn með lykilorði og prófar credentials |
| `huginn whoami` | Notandi, verkefni og þátttakandi |
| `huginn pull` | Sækir borðið og prentar stöðuna sem markdown |
| `huginn pull --json` | Allt borðið sem JSON (sama lögun og `BoardData` í vefnum, kassar borðsins eru í `zones`) |
| `huginn pull --since <ISO>` | Aðeins verk sem breyttust frá þeim tíma, með því sem þeim fylgir. Sían nær líka til "Svarað síðan síðast": þar standa aðeins svör á verkum sem breyttust frá þeim tíma |
| `huginn pull --all` | Allt opið á borðinu, líka frestað, með fullan texta handtaka (það sem `STATUS.md` geymir) |
| `huginn pull --for H` | "Hjá Heimi núna (n)": það sem er hjá viðkomandi núna, eftir sömu reglu og vefurinn (`mineNow`), án þess sem er frestað. Skammstöfun þátttakanda, há- og lágstafir skipta ekki máli. Handtak sem bíður svars Claude er ekki í lista eigandans heldur neðst undir "Spurt, bíður Claude (n)"; hjá þjónustunotandanum er það línan "Spurt í handtaki" með spurningunum, líka þegar handtakið er frestað eða spjaldið í bið. Handtak sem Claude hefur svarað ber línuna "Claude svaraði". |
| `huginn pull --brief` | Ein lína, t.d. `Huginn: 5 bíða Claude (óunnin svör: 1, spurt: 2, ósvarað spjall: 1), 1 bíða Árna, 0 bíða Heimis`; sviginn ber allt að þrennt, hvert aðeins þegar talan er yfir núll: óunnin svör, spurt (handtök sem bíða svars Claude, þau eru talin í tölunni fyrir framan) og ósvarað spjall á spjöldum. Telur eftir sömu reglu og vefurinn (`mineNow`: eitt fyrir hvert opið handtak og hverja opna spurningu til hans, og eitt fyrir spjald sem bíður hans án handtaks eða spurningar til hans; frestað er ekki talið). Með `--json` listi af `{ short, display_name, count }`, og færsla þjónustunotandans hefur líka `answers`, fjölda óunninna svara, `asks` og `chat`. Fer ekki saman við `--since` |
| `huginn pull --unanswered` | Aðeins það sem bíður svars Claude: spurningar í handtökum (handtak með ósvaraða spurningu í þræðinum) og opin spjöld þar sem nýjustu skilaboðin í spjallinu eru frá manneskju. Prentar `Ósvarað: ekkert.` þegar ekkert bíður. Með `--json`: `{ asks: [{ item_id, item_title, action_id, action_title, questions }], chat: [{ item_id, item_title, comment }] }`, og hver skilaboð bera `pictures: [{ id, name }]`. Fer ekki með `--brief`, `--since`, `--for` eða `--all` |
| `huginn sync` | Speglar verkin í `docs/huginn/` og skrifar `docs/huginn/STATUS.md` (sjá Spegill) |
| `huginn sync --dry-run` | Sýnir hvað yrði skrifað, skrifar ekkert |
| `huginn sync --out <mappa>` | Speglar í aðra möppu |
| `huginn tag list` | Taggalisti verkefnisins með fjölda verka á hverju taggi, raðað eftir fjölda. `--json` gefur `[{ id, name, count }]` |

### Skrifskipanir

| Skipun | Dæmi |
|---|---|
| `item create` | `huginn item create --title "Nýtt verk" --summary "Ein lína um stöðuna" --body-file lysing.md --module efnaskra --tags a,b --keywords "social media,efni,instagram" --source-ref docs/skjal.md --zone "Óraðað" --file mynd.png --file skjal.pdf` |
| `item set <id>` | `huginn item set 1a2b3c4d --status waiting --waiting-on H --summary "Bíður svars" --title "Nýr titill" --zone "Tilboð"` |
| `item close <id>` | `huginn item close 1a2b3c4d` (staðan Lokið), `--dropped` fyrir Hætt við |
| `question ask <item>` | `huginn question ask 1a2b3c4d --to Á --body "Hvaða litur?"` |
| `question answer <qid>` | `huginn question answer 9f8e7d6c --body "Blár"` |
| `action add <item>` | `huginn action add 1a2b3c4d --owner H --kind yesno --title "Má þetta standa?" --body "Tvær til fjórar setningar." --advice "Já, og þá gefur Claude þetta út."` (rofar: `--owner --body --payload-file --kind check\|yesno\|text --title --advice --snooze YYYY-MM-DD --snooze-reason`) |
| `action done <aid>` | `huginn action done 5e6f7a8b --answer yes --text "með fyrirvara"` (`--answer yes\|no` fyrir `yesno`, `--text` fyrir `text`; `check` tekur hvorugt) |
| `action set <aid>` | `huginn action set 5e6f7a8b --body "Nýr texti" --owner Á --payload-file 0012.sql` (aðeins opið handtak, stofndagur helst, breytingin er merkt; tekur líka `--title --kind --advice --snooze --snooze-reason`; með `--owner` fylgir spjaldið handtakinu ef fyrri eigandi á ekkert annað opið á því og spjaldið er ekki sjálft frestað) |
| `action snooze <aid>` | `huginn action snooze 5e6f7a8b --until 2026-12-20 --reason "Bíð eftir tilboði"` |
| `action wake <aid>` | `huginn action wake 5e6f7a8b` (tekur frestunina af) |
| `action ack <aid>` | `huginn action ack 5e6f7a8b` (merkir svar unnið, það hverfur úr "Svarað síðan síðast") |
| `item snooze <id>` | `huginn item snooze 1a2b3c4d --until 2026-12-21 --waits-for "Karen hjá Brynju" --reason "Tilboð sent 27. nóv."` (--waits-for gerir frestunina að bið eftir utanaðkomandi: spjaldið er áfram litað á borðinu og talið upp í pull undir Bíður utanaðkomandi; án hans er þetta venjuleg frestun) |
| `item wake <id>` | `huginn item wake 1a2b3c4d` |
| `action cancel <aid>` | `huginn action cancel 5e6f7a8b --reason "Planið breyttist"` (lokar handtaki sem á ekki lengur við án þess að það teljist gert) |
| `plan add <item>` | `huginn plan add 1a2b3c4d --name "Plan A: efni" --path docs/plan.md --status todo --prompt-file plan-a.txt --needs 0c1d2e3f` (`--prompt-file` er byggingarprompt plansins, `--needs` eru plön á sama spjaldi sem verða að vera lokin áður en þetta byrjar, `--hold "ástæða"` stöðvar planið; `--hold` með ástæðu er hafnað með `--status building` eða `--status done`) |
| `plan set <pid>` | `huginn plan set 0c1d2e3f --status building` (tekur líka `--name`, `--path`, `--prompt-file`, `--needs pid,pid` eða `--needs none`, og `--hold "ástæða"` eða `--hold none`; minnst einn rofi; tóm promptskrá hreinsar promptið; `--needs` er hafnað ef það nefnir plan á öðru spjaldi, planið sjálft eða fer í hring; `--hold` með ástæðu er hafnað á plani sem er byrjað; `--status building` er hafnað á plani sem bíður annars plans eða er stöðvað, nema með `--force`, og villan segir lotunni að stöðva) |
| `plan prompt <pid>` | `huginn plan prompt 0c1d2e3f` (prentar prompt plansins og ekkert annað; villa ef planið ber ekkert) |
| `ruling add <plan>` | `huginn ruling add 0c1d2e3f --code R1 --body "Engin ný tafla" --cost "Lítill"` |
| `file add <item> <path>` | `huginn file add 1a2b3c4d skyrsla.pdf --repo-path docs/skyrsla.pdf --note "Skýrsla um stöðuna, fyrir Árna"` (sama --repo-path á sama verki uppfærir skjalið í stað þess að bæta við eintaki; óbreytt skjal skrifar ekkert; --note er ein setning, hvað skjalið er og fyrir hvern (mest 200 stafir), og án --note helst lýsingin sem var) |
| `file set <fileid>` | `huginn file set 7a8b9c0d --note "Hönnunarskjal lesarans, fyrir Heimi"` |
| `file get <fileid>` | `huginn file get 7a8b9c0d --out ./skyrsla.pdf` (`--force` skrifar yfir). `file get` neitar röð þar sem storage slóðin er ekki í möppu verkefnisins og spjaldsins, sömu reglu og spegillinn notar. |
| `comment add <item>` | `huginn comment add 1a2b3c4d --body "Lítur vel út"` |
| `comment reply <aid>` | `huginn comment reply 5e6f7a8b --to 9f8e7d6c --body "Úr hallo@, því ..."` (skilaboð í þráð handtaks; `--to` er auðkenni yngstu spurningarinnar sem lotan las og er skylda á meðan handtakið bíður svars; án spurningar er þetta venjuleg lína í þræðinum; --to sem nefnir annað en ósvaraða spurningu er hafnað) |
| `tag add <nafn>` | `huginn tag add "edge function"` (lágstafir, mest 40 stafir, engin komma; tvítak er villa) |
| `bundle push` | `huginn bundle push --file bundle.md` (setur samhengi verkefnisins) |

Með `--json` skilar hver skrifskipun `{ "ok": true, "id": "<uuid>" }`. `comment reply` skilar líka `pending`, auðkennum spurninga sem standa enn ósvaraðar, og textinn segir þá "Enn ósvarað í þræðinum: #...".

- **Auðkenni.** `<id>` er heilt uuid eða að minnsta kosti 8 fyrstu stafir þess, eins og `#1a2b3c4d` aftast í línum `pull`. Ef forskeytið passar við fleiri en eina línu þarf lengra auðkenni.
- **Fólk.** `--waiting-on`, `--to` og `--owner` taka skammstöfun þátttakanda (H, Á, C), óháð stórum og litlum stöfum. `none` þýðir enginn (ekki fyrir `--owner`). Á `comment reply` er `--to` auðkenni skilaboða, ekki manneskja.
- **Staða.** Önnur staða en `waiting` hreinsar `waiting_on`. `--waiting-on H` án `--status` setur verkið í bið eftir H. `--status waiting` án manns er leyft.
- **Lokun.** `item close` og `item set --status done|dropped` neita ef verkið á ósvaraða spurningu eða opið handtak. `--force` lokar samt.
- **Handtök.** Handtak sem varð rangt er lagað með `action set`, aldrei hakað sem gert. Handtak sem á ekki lengur við er fellt niður með `action cancel`; það telst lokað (stöðvar hvorki `item close` né plan sem fer í done) en ekki gert.
- **Frestun.** `action snooze` og `item snooze` taka dag seinna en í dag. Frestað handtak og frestað spjald detta úr `pull`, úr upphafslínu lotunnar og úr "Hjá þér núna" og koma sjálf aftur þann dag. Spjald þar sem öll opin handtök eru frestuð telst sjálft frestað. Nýtt ófrestað handtak, ný spurning eða plan sem hreyfist vekur frestað spjald.
- **Svör.** `yesno` handtaki er lokað með `--answer yes|no`, `text` handtaki með `--text`. Handtök sem manneskja lokaði birtast efst í `pull` undir "Svarað síðan síðast" þar til lota merkir þau unnin með `action ack`.
- **Dagurinn.** Skipanirnar lesa daginn einu sinni (UTC, sem er íslenskur tími) og úttakið ræðst af gögnunum og deginum.
- **Hreinsun.** `--module none` tekur verkið úr módúl, `--tags ""` tæmir merki, `--keywords ""` tæmir leitarorð, tómt gildi á textareit tæmir hann, nema `--title`, sem má ekki vera tómt.
- **Tögg og leitarorð.** `--tags` tekur aðeins tögg af listanum (`tag list`); gagnagrunnurinn skrifar stafsetningu listans á verkið og hafnar öðru. `--keywords a,b` eru falin leitarorð (lágstafir, komma á milli), 10 til 15 á verk, íslensk og ensk; `item set --keywords` skiptir listanum út, `--keywords ""` tæmir. Þau standa í `item.md` sem `Leitarorð:`.
- **Skrár.** Sömu reglur og vefurinn: hámark 50 MB, nafn að hámarki 180 stafir, geymt í `hg-files`. `--file` má endurtaka. Skrá með --repo-path er eitt skjal á hverja slóð á hverju verki: sama slóð aftur uppfærir röðina og eintakið, sömu bæti gera ekkert, og slóðin er stöðluð (bakstrik, ./, bil).
- **Staðsetning.** Nýtt spjald lendir við hlið módúlsins eins og í vefnum, annars efst til vinstri við það sem er á borðinu, aldrei ofan á spjaldi eða pakka. Módúllaust spjald án --zone lendir heldur aldrei inni í kassa.
- **Kassar.** `--zone <nafn>` setur spjaldið á lausan stað í kassanum með því nafni (há- og lágstafir skipta ekki máli). Á `item create` ræður kassinn staðnum í stað módúlsins. Á `item set` færir það spjaldið, nema það liggi þegar í kassanum. Fullur kassi stækkar niður á við. Aðeins aðalborðið: staðsetning í vistaðri sýn er hvorki lesin né skrifuð. Tilfærsla hreyfir engan stimpil og ekkert verður ólesið. Nafn sem enginn kassi ber, eða fleiri en einn, er villa og ekkert er skrifað.
- **Rofar.** Óþekktur rofi er villa. Gildi sem byrjar á `--` þarf að gefa sem `--body=--gildi`.

Höfundar, tímar, saga (`hg_events`) og `closed_at` koma frá gagnagrunninum. Þegar síðustu spurningu er svarað fer verkið sjálfkrafa í bið eftir Claude.

Almennir rofar: `--project <slug>`, `--json`, `--debug` (stack við villu), `--help`.

Villur eru ein lína á íslensku á stderr og exit kóði 1. Lykilorðið birtist aldrei í úttaki eða villum.

## Staðan sem markdown

`pull` sýnir aðeins það sem er virkt í dag. Efst kemur "Svarað síðan síðast" (handtök sem manneskja lokaði og lota hefur ekki merkt unnin). Þar á eftir kemur "Spurt í handtökum" þegar handtak bíður svars Claude. Handtak sem bíður svars ber merkið spurt, handtak sem Claude hefur svarað ber Claude svaraði, og spjald þar sem allt sem eigandinn getur gert bíður svars er talið undir Bíður Claude með merkinu spurt í handtaki. Svo koma opin verk í hópum í fastri röð: Nýtt, Bíður ákvörðunar, Bíður Claude, Bíður <þátttakanda>, Bíður utanaðkomandi, Tilbúið til byggingar, Í byggingu. Tómir hópar sleppa. Innan hóps nýjast fyrst. Undir hverju verki koma ósvaraðar spurningar og opin handtök, hvert á einni stuttri línu; frestuð handtök spjalds eru ein talningarlína. "Frestað (n)" og "Í bið (n)" eru talningarhópar neðst, án verka. `pull --all` telur allt upp með fullum texta handtaka, og `pull --for <skammstöfun>` prentar "Hjá <X> núna (n)". Lokað handtak í "Svarað síðan síðast" með ósvaraða spurningu í þræðinum ber merkið "ósvöruð spurning í þræði" og spurningarnar standa undir línunni. Dagsetningar eru ISO, svo sama gögn gefa sama texta.

## Spegill

`huginn sync` skrifar afrit af borðinu í repoið svo git eigi lesanlegt afrit og söguna. Sjálfgefin mappa er `docs/huginn` í möppunni sem geymir `.huginn-project`, eða í núverandi möppu ef `--project` er gefið og engin `.huginn-project` finnst. Ef `--project` nefnir annað verkefni en `.huginn-project` þarf `--out`.

- **Hvaða verk.** Öll opin verk á borðinu og verk með stöðuna Lokið sem lokuðust síðustu 30 daga. Verk sem hætt var við speglast ekki.
- **Mappa á verk.** `docs/huginn/<slug>/`, þar sem slug er titillinn í lágstöfum með íslenskum stöfum vörpuðum (á í a, þ í th, æ í ae, ö í o og svo framvegis), öðrum táknum breytt í `-`, að hámarki 60 stafir, og síðast fyrstu 6 stafir auðkennisins. Ef mappa sem endar á sömu `-<6 stafir>` er þegar til (titillinn breyttist) er hún notuð áfram. Mappa með núverandi slug gengur fyrir, annars sú fyrsta í stafrófsröð.
- **Verk sem fara af speglinum.** Verk sem hætt var við, eða lokuðust fyrir meira en 30 dögum, fá item.md og saga.md skrifaðar einu sinni enn í möppuna sína ef mappan er til og verkið er enn í gögnunum (90 dagar), án þess að skrár séu sóttar. Annars gerist ekkert.
- **item.md.** Það sem er opið á verkinu: titill, staða, hver bíður, módúll, merki, leitarorð, dagsetningar, Hvar erum við, lýsing, næsta skref, prompt fyrir næsta skref, plön sem eru ekki lokin með úrskurðum, opin handtök, spurningar og svör, spjall (skilaboð í tímaröð) og skráalisti. Opið handtak ber eiganda, Gerð (nema Gera), Fyrirsögn, Frestað til, texta, Ráðleggingu og kóða. Lokið plan er ein lína (heiti, slóð, fjöldi úrskurða) og lokið eða niðurfellt handtak ein lína: auðkenni, staða, dagur, hver lokaði, `svar: ...` á já eða nei handtaki og svarhandtaki, `óunnið` ef manneskja lokaði því og lota hefur ekki merkt það unnið (og þá líka "ósvöruð spurning í þræði" ef spurning í þræðinum er ósvöruð), og fyrirsögnin, mest 140 stafir. Frestað til, á spjaldinu og á opnu handtaki, stendur aðeins meðan frestunin varir, miðað við daginn sem `sync` keyrir: þann dag sem frestunin rennur út hverfur línan. Spjald sem bíður utanaðkomandi ber línuna `Bíður utanaðkomandi: <nafn>, gá aftur <dagur>[, <ástæða>]` í stað `Frestað til:`, jafnlengi. Opið handtak sem bíður svars ber línuna Spurt, og þráður handtaksins fylgir undir "Spjall í handtakinu" (spurning er merkt og ber auðkenni sitt). Spjall spjaldsins sleppir skilaboðum í handtökum. Sömu gögn og sami dagur gefa sömu skrá bæti fyrir bæti, eins og í `STATUS.md`. Hvert plan sem er ekki lokið ber `- Auðkenni:`. Á spjaldi þar sem plan ber prompt, `--needs` eða `--hold` stendur ein lína undir `## Plön` um hvaða plön má byggja núna (samhliða ef þau eru fleiri en eitt), plan sem er ekki byrjað ber `- Röð: má byggja núna`, `- Röð: bíður <plön>` eða `- Stöðvað: <ástæða>`, plan með prompt ber `- Prompt: skráð, huginn plan prompt <auðkenni>` og plan sem má byggja en ber ekkert ber `- Prompt: vantar`. Textinn í promptinu er aldrei í speglinum. `sync` varar við plani sem má byggja en ber ekkert prompt.
- **saga.md.** Það sem er lokið á verkinu: lokin plön með úrskurðum og lokin og niðurfelld handtök með texta (Gerð, Fyrirsögn, texti, Ráðlegging, og `- Svar:` á eftir línunni Lokið á já eða nei handtaki og svarhandtaki). Kóði lokins handtaks er aldrei speglaður, aðeins lengd hans, hann er í `pull --json`. Þráður lokins handtaks fylgir því. Skráin er aðeins skrifuð þegar eitthvað er lokið. Ef ekkert er lengur lokið (plan opnað aftur) stendur gamla skráin óhreyfð, því tólið eyðir engu: item.md ræður.
- **Skrár.** Skrá undir 10 MB er afrituð í möppu verksins, hvaða tegund sem hún er. 10 MB og stærri fær `<nafn>.pointer.json` með name, size, mime, storage_path og sha256 og býr áfram í Storage. Skrá sem hefur `repo_path` er þegar í repoinu og er bara talin upp í item.md. Ef tvær skrár verksins heita það sama (óháð stórum stöfum, eða `item.md` eða `saga.md`) fær sú seinni `-<6 fyrstu stafir auðkennis>` á undan endingunni. Nöfn eru hreinsuð: engin skástrik, engin Windows bönnuð tákn eða tækjanöfn, enginn punktur fremst. Skrá er aðeins sótt ef Storage slóðin er nákvæmlega `<verkefni>/<verk>/<uuid>_<nafn>` eins og upphleðsla býr hana til (nafnið aðeins A til Z, a til z, 0 til 9, punktur, undirstrik og bandstrik); annars fer hún á listann yfir það sem mistókst. Ef sótt skrá reynist 10 MB eða stærri þótt gagnagrunnurinn segi annað fær hún bendiskrá og viðvörun. Mynd sem var límd eða valin í spjall (röð með `comment_id`) er ekki skjal, hún er hvorki talin upp í item.md né afrituð. Mynd í skilaboðum stendur sem ein lína undir þeim, bæði í `## Spjall` og í spjalli handtaks: `Mynd: skjaskot-2026-12-08-1432.png #1a2b3c4d`. Auðkennið er það sem `huginn file get 1a2b3c4d --out <skrá>` tekur. Sama lína stendur undir spurningu í `pull --unanswered`, og `--json` þar ber `pictures` á hverjum skilaboðum.
- **Bara breytingar.** item.md, saga.md og STATUS.md eru bornar saman með sha256, afrit með stærð (skrár í Storage breytast aldrei) og bendiskrá með storage_path. Það sem er eins er ekki snert, svo git sér enga breytingu.
- **Öruggt.** Hver skrá er skrifuð í bráðabirgðaskrá og svo endurnefnd, svo hálfskrifuð skrá verður aldrei til. Tólið eyðir aldrei neinu og skrifar aldrei utan möppunnar.

- **Villur.** Ef ein skrá mistekst (niðurhal, skrif eða ógild Storage slóð) heldur keyrslan áfram, STATUS.md er alltaf skrifuð, og tólið hættir með exit kóða 1 í lokin.

Úttakið telur upp skrifað, óbreytt og bendiskrár, og viðvaranir og það sem mistókst ef eitthvað er. Með `--json`: `{ ok, out, dry_run, written, skipped, pointers, failed: [{ path, reason }], warnings }`. Viðvaranir breyta ekki exit kóðanum. Þær eru ferns konar: opið verk með lengri lýsingu en 15000 stafi; spjald sem þjónustunotandinn stofnaði og bíður manneskju sem á hvorki opið handtak né ósvaraða spurningu á því, nema spjaldið sé frestað; spjald í bið sem ber opið handtak eða ósvaraða spurningu; og opið spjald sem er ekki í bið, notar röðina og ber plan sem má byggja en ber ekkert prompt.

## Próf

`npm run test` keyrir líka `cli/**/*.test.mjs`. `cli/lib/parity.test.mjs` passar að afrit tólsins haldist eins og vefurinn: föll úr `src/vinnubord/lib/status.ts`, upload reglur úr `upload.ts`, `placeNewCard` úr `placement.ts` og stærðir úr `--hg-*` tókunum í `vinnubord.css`. Hrein föll skrifskipana eru prófuð í `cli/lib/write.test.mjs`, gagnagrunnsköllin eru í `cli/lib/ops.mjs`. Spegillinn er hrein föll í `cli/lib/mirror.mjs` og skráavinnsla í `cli/lib/sync.mjs`, bæði prófuð í `cli/lib/mirror.test.mjs` (líka skrif í bráðabirgðamöppu og að seinni keyrsla skrifi ekkert).
