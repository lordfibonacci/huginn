# Huginn: aðeins það sem er núna, og handtök sem hægt er að svara (hönnunarskjal)

Dagsetning: 2026-12-07
Staða: samþykkt af Heimi 2026-12-07. Drög Claude (Fable) úr samtali við hann sama dag, rýnd af Opus á móti kóðanum.
Spjald í Huginn: Huginn: aðeins það sem er núna (03a9bf9a), verkefnið metta.
Stærð: verkefni. Fimm plön, fjögur í Huginn repoinu og eitt í metta2_new (kafli 12).
Frumgerð sem Heimir samþykkti: `D:/Claude Code/metta2/metta2_new/.superpowers/brainstorm/5504-1796644821/content/handtok-lesari.html` (hent eftir byggingu, útlitið er lýst í kafla 8).

## 1. Tilgangur

Heimir, 6. desember 2026: tilgangurinn með Huginn er að tæma borðið hægt og rólega, ekki að safna spjöldum. Hann vill sjá aðeins það sem er unnið í núna og næstu daga. Lotustart sagði þann dag "38 bíða Heimis".

Staðan 7. desember, talin úr gögnunum:

- 33 spjöld eru merkt "Bíður Heimis". 21 þeirra ber hvorki handtak né spurningu til hans. Þau eru smávillur sem lotur fundu, hugmyndir til seinni tíma og afgangar eftir byggingu. Þau lentu þar vegna reglu í `/huginn` skillinu um að nýtt spjald lotu fari í bið eftir Heimi.
- Heimir á 35 opin handtök. Um 9 eru í raun bið eftir öðrum eða eftir atburði (svar Supabase, undirritun RV, ráðuneytið, prentari, PITR). Um 26 getur hann gert hvaða dag sem er.
- Handtak er í dag einn langur texti með einum möguleika, haki. Sum handtök eru spurning sem á að svara já eða nei, sum biðja um texta. Svarið fer þá í spjall eða í munnlega lotu og næsta lota sér það ekki í gögnunum.
- Hver lota les allt yfirlitið (`huginn pull`, um 31 KB), þar með öll handtök Heimis, þótt hún snerti eitt spjald.

Þrennt þarf að laga saman: hvað telst "hjá Heimi", hvernig hlutum er ýtt burt til dags, og hvernig handtak er lesið og því svarað.

## 2. Það sem Heimir ákvað í samtalinu

1. **Ýta burt, ekki draga inn.** Allt er sýnilegt þar til því er frestað. Ekkert er falið af kerfinu að eigin frumkvæði.
2. **"Bíður Heimis" þýðir aðeins það sem hann einn getur gert eða svarað.**
3. **Smávillur sem þurfa enga ákvörðun fara í "Bíður Claude".** Claude lagar þær þegar hann vinnur í sama módúl eða þegar Heimir segir "taktu tiltekt". **Hugmyndir fara í Í bið.** Heimir sér hvorugt nema hann leiti. Þetta breytir reglu hans frá 28. nóvember um að lota setji aldrei spjald í Í bið.
4. **Handtak fær þrjár gerðir svars:** já eða nei, texti, eða bara hak. Svarið geymist svo næsta lota sjái það.
5. **Línan er stutt og opnast í lesara**, eins og MD skjölin, þar sem handtakið er lesið og því svarað.
6. **Listinn "Hjá þér núna"** yfir handtök þvert á spjöld, og "Næsta handtak" í lesaranum. Tillaga Claude sem Heimir samþykkti í frumgerðinni.
7. **Textinn á að vera auðskilinn og hægt að fara eftir honum.** Ekki of mikið tæknimál. Ráðlegging Claude fylgir þegar hún á við, ekki alltaf.

Allt annað í þessu skjali er útfærsla Claude á þessum sjö atriðum og er merkt sem slík í kafla 13.

## 3. Markmið, ekki-markmið, and-markmið

**Markmið**

- Talan í lotustarti og á vefnum segir hvað einhver getur gert í dag. Frestað og Í bið telja ekki.
- Frestun til dags á handtaki og á spjaldi, með stuttri ástæðu. Það sem er frestað kemur sjálft aftur þann dag.
- Handtak ber fyrirsögn, útskýringu, valfrjálsa ráðleggingu og gerð svars. Svar lokar handtakinu og geymist.
- Næsta lota Claude sér ný svör efst í yfirlitinu og merkir þau unnin.
- Lota sem er ræst af einu spjaldi les aðeins það spjald.
- Verklag lotanna (skillið) heldur borðinu hreinu eftir tiltektina.

**Ekki-markmið**

- Handtök og spurningar eru ekki sameinuð í eina töflu. Spurningar haldast eins og þær eru, en opin spurning til þín birtist í sama lista og sama lesara.
- Spurningu er ekki hægt að fresta í þessari umferð.
- Engar tilkynningar (póstur, sími). Það sem kemur aftur birtist bara aftur.
- Skyndigreiningin (`hg-analyse`) breytist ekki.
- Vistaðar sýnir fá enga nýja síu. Frestað spjald fær steintón eins og Í bið, svo sýn Heimis, "Í bið falin", felur það án breytinga.
- Verkefnið fastaust fær sömu virkni af sjálfu sér en engin sérstök vinna fer í það.

**And-markmið**

- Ekkert má týnast. Frestun ber alltaf dag. Eini staðurinn án dags er Í bið, og þangað fer aðeins það sem reglan í kafla 10 leyfir.
- Frestun má ekki verða ný ruslakista lotanna. Lota frestar aðeins við stofnun, aðeins bið eftir öðrum eða atburði, og segir frá því í lotulokum. Lota frestar aldrei handtaki sem Heimir hefur þegar séð nema hann biðji um það.
- Vefurinn og CLI mega aldrei vera ósammála um hvað er "núna". Reglan er reiknuð í einu hreinu falli á hvorri hlið og jafnræðisprófið (`parity.test.mjs`) heldur þeim eins.
- Gömul handtök mega ekki brotna. Handtak án fyrirsagnar og gerðar birtist rétt (kafli 6).

## 4. Leiðir

1. **Bæta við handtakið sem er til.** Valin. Ein viðbótar migration á `hg_actions` og `hg_items`. Svar setur `done_at` eins og hakið gerir í dag, svo talning, saga, `item close` og triggerinn á plönum halda áfram að virka óbreytt.
2. **Sameina handtök og spurningar í eina töflu.** Hafnað. Hreinna til lengdar en flytur yfir þúsund færslur og kallar á endurskrif á skyndigreiningu, spegli og CLI fyrir lítinn ávinning.
3. **Engin gagnabreyting, aðeins venjur í texta** (forskeyti í body, svör í spjalli, frestun sem tagg). Hafnað. Vefurinn gæti hvorki talið rétt né sýnt hnappa og lotur þyrftu að giska á svör úr texta.

## 5. Gögn (migration 0018, aðeins viðbætur)

`hg_actions` fær:

| Dálkur | Gerð | Merking |
|---|---|---|
| `title` | text, null | Fyrirsögn, mest 120 stafir. Null á eldri handtökum. |
| `advice` | text, null | Ráðlegging Claude. Null þegar engin er. |
| `kind` | text, not null, sjálfgefið `check` | `check`, `yesno` eða `text`. |
| `answer` | text, null | `yes` eða `no`. Aðeins á `yesno`. |
| `answer_text` | text, null | Svar á `text`, eða athugasemd með já eða nei. |
| `snoozed_until` | date, null | Frestað til og með deginum á undan. Handtakið er virkt aftur þennan dag. |
| `snooze_reason` | text, null | Mest 80 stafir, t.d. "Bíður RV". |
| `handled_at`, `handled_by` | timestamptz, uuid, null | Hvenær lota Claude vann úr lokuðu handtaki. |

`hg_items` fær `snoozed_until` (date, null) og `snooze_reason` (text, null).

Reglur í gagnagrunninum:

- Check constraint: lokað `yesno` handtak sem er ekki fellt niður ber `answer`. Lokað `text` handtak sem er ekki fellt niður ber `answer_text` sem er ekki tómt.
- Þegar handtak er opnað aftur (`done_at` verður null) hreinsar trigger `answer`, `answer_text`, `handled_at` og `handled_by`.
- Stimpillinn "breytt" á handtaki (`updated_at`, `updated_by`, úr 0012) nær líka yfir `title`, `advice` og `kind`. Frestun og `handled_at` hreyfa hann ekki.
- Frestun spjalds er þögul eins og leitarorð. `snoozed_until` og `snooze_reason` fara á undanþágulistann í `hg_touch_updated_at` og hreyfa hvorki `updated_at` né `updated_by` á spjaldinu. Pillan "nýlega breytt", listaröðin, `pull --since` og hliðið í `hg-analyse` sjá því ekki frestun.
- Atburðir: `action.done` ber `answer` og `answer_text` í `data`. Frestun skráir `action.snoozed` eða `item.snoozed` og vakning `action.woken` eða `item.woken`. Frestun og vakning sjást í sögu en gera ekkert ólesið: `hg_unread` er endurskilgreint í 0018 svo það sleppi þessum fjórum gerðum.
- Migrationin setur `handled_at = done_at` á öll handtök sem þegar eru lokuð, svo listinn yfir ný svör byrji tómur.
- **Nýr trigger, svar færir spjaldið.** Þegar manneskja (ekki þjónustunotandinn) lokar handtaki án þess að fella það niður, spjaldið er í `waiting` á eiganda handtaksins, og sá eigandi á hvorki annað opið handtak (frestað handtak telst opið) né ósvaraða spurningu á spjaldinu, fer spjaldið í bið eftir þjónustunotandanum. Þetta er sama hugsun og triggerinn á síðustu spurningu (0003) og lokar gatinu sem bjó til spjöld sem "bíða Heimis" án nokkurs handtaks. Ef hann á enn frestað handtak á spjaldinu stendur spjaldið hjá honum og telst frestað eftir reglunni í kafla 6, og svarið berst Claude í "Svarað síðan síðast".
- Triggerinn gildir aðeins í verkefni þar sem nýi dálkurinn `hg_projects.answer_moves_item` (boolean, sjálfgefið false) er true. Migrationin setur hann true á metta. Í fastaust ræður skriftan `sync-huginn.mjs` stöðu spjaldanna og myndi færa spjaldið til baka í næstu keyrslu.
- **Nýir triggerar, nýtt verk vekur frestað spjald.** `hg_items.snoozed_until` og `snooze_reason` eru hreinsuð þegar ófrestað handtak eða spurning bætist á spjaldið, þegar plan þess fer í building eða done, og þegar staða spjaldsins breytist í sömu uppfærslu og setur ekki frestun. Skilaboð í spjalli vekja ekki spjald, ólesið og skriftan um ósvarað spjall ná þeim.
- Triggerinn á plönum (0008 og 0009) stendur óbreyttur. Hann getur sett spjald í bið eftir eiganda handtaks sem er frestað, og reglan í kafla 6 sér þá um að spjaldið teljist frestað.

Dagar eru UTC, sem er íslenskur tími allt árið.

## 6. Reglurnar, eitt hreint fall á hvorri hlið

Nýtt `lib/snooze.ts` og `lib/mine.ts` á vefnum, afrit í `cli/lib/`, jafnræðispróf á milli.

- **Dagurinn í dag** er færibreyta í öllum föllunum, aldrei lesinn inni í þeim. Úttak CLI er þá áfram ákveðið af gögnum og degi, og prófin geta fest daginn.
- **Frestað handtak:** `snoozed_until` er ekki null og er seinna en dagurinn í dag.
- **Frestað spjald,** til dagsins D, þegar annað af tvennu á við. (a) `snoozed_until` spjaldsins er seinna en í dag, þá er D sá dagur. (b) Spjaldið er í `waiting` á þátttakanda sem á opið handtak á því, hvert einasta opið handtak á spjaldinu er frestað, og engin spurning á því er ósvöruð. Þá er D fyrsti dagurinn sem eitthvert þeirra vaknar og ástæðan er ástæða þess handtaks. Liður (b) er reiknaður, ekki skrifaður, svo engin leið (vefur, CLI, trigger) getur skilið spjald eftir sýnilegt með allt frestað.
- **Í bið** felur allt á spjaldinu eins og frestun án dags. Handtak eða spurning á spjaldi í stöðunni `parked` telst ekki virkt. `sync` varar við opnu handtaki eða ósvaraðri spurningu á slíku spjaldi.
- **Virkt handtak notanda:** opið, í eigu hans, ekki frestað, og spjaldið er opið, ekki í Í bið og ekki frestað eftir lið (a).
- **"Hjá þér núna"** (`mineNow`) er listi af þrennu: virk handtök notandans, ósvaraðar spurningar til hans á spjaldi sem er hvorki í Í bið né frestað eftir lið (a), og spjöld sem bíða hans (`waiting_on`), eru ekki frestuð, og bera hvorki opið handtak í eigu hans (frestað telst opið) né ósvaraða spurningu til hans. Síðasta gerðin er ein lína með gerðinni "Spjald". Listinn raðast eftir stofndegi, elsta efst.
- **Spjald bíður notanda** (`waitsFor`, kóraltónninn og pillan "hjá þér") þegar hann á að minnsta kosti eina línu í `mineNow` á því spjaldi. Engin önnur regla.
- **Tölurnar.** Hnappurinn "Hjá þér" á vefnum og `pull --brief` sýna fjölda lína í `mineNow`. Kóralpillan telur spjöld sem bera línu, því hún síar spjöld. Tölurnar geta því verið ólíkar og merkingin stendur við hvora.
- **Vakning.** "Taka upp núna" á handtaki hreinsar frestun þess. Ef spjaldið sjálft er frestað eftir lið (a) býður lesarinn "Taka spjaldið upp núna" í staðinn, sem hreinsar frestun spjaldsins. Hvort tveggja er ein uppfærsla á einni röð. Þegar dagurinn kemur þarf enga skrifun.
- **Komið aftur.** Handtak eða spjald þar sem `snoozed_until` er í dag eða allt að tveimur dögum liðinn fær merkið "Komið aftur".
- **Tónn og talning.** Frestað spjald fær steintón hjá öllum og telur í pillunni "í bið". Merkið á spjaldinu er "Frestað til 14. des." í stað stöðunnar.
- **Eldri handtök** (`actionParts`). Handtak án `title`: ef textinn er í fleiri en einni málsgrein og sú fyrsta er 120 stafir eða styttri er hún fyrirsögnin. Annars er fyrirsögnin fyrstu 90 stafirnir, klipptir á orðaskilum. Málsgrein sem byrjar á "Ráðlegging:" er ráðleggingin. Engin gögn eru flutt.

## 7. CLI

Nýir rofar og skipanir. Allt sem fyrir er virkar óbreytt.

- `action add <verk> --owner H --title "..." --kind check|yesno|text --body "..." [--advice "..."] [--snooze 2026-12-14 --snooze-reason "Bíður RV"] [--payload-file ...]`. `--kind` er sjálfgefið `check`. `--body` er útskýringin.
- `action set <aid>` tekur sömu rofa.
- `action done <aid> [--answer yes|no] [--text "..."]`. Neitar ef `yesno` vantar `--answer` eða `text` vantar `--text`.
- `action snooze <aid> --until <dagur> [--reason "..."]` og `action wake <aid>`. Dagurinn verður að vera seinna en í dag.
- `item snooze <id> --until <dagur> [--reason "..."]` og `item wake <id>`.
- `action ack <aid>` merkir lokað handtak unnið (`handled_at`), eitt auðkenni í hverri skipun.
- `pull` sjálfgefið: efst kaflinn "Svarað síðan síðast" með lokuðum handtökum sem manneskja lokaði og eru ómerkt (titill, svar, spjald, auðkenni). Kaflarnir "Frestað" og "Í bið" eru ein lína hvor með fjölda. Frestuð handtök undir virku spjaldi eru ein lína, "(2 frestuð handtök)". Opið handtak prentast sem fyrirsögn, gerð og auðkenni, ekki allur textinn.
- `pull --all` prentar allt eins og í dag, með frestun og svörum.
- `pull --for H` prentar lista þess þátttakanda, "Hjá þér núna", með fullum texta. Lota notar það þegar Heimir biður um yfirlit yfir sín handtök.
- `pull --brief`: `Huginn: 4 bíða Claude (óunnin svör: 2), 12 bíða Árna, 9 bíða Heimis`. Tölurnar eru `mineNow`. Svigi aðeins þegar svör eru óunnin.
- Skipanirnar lesa daginn einu sinni í `huginn.mjs` og senda hann inn í föllin í `cli/lib/`. Athugasemdin efst í `format.mjs` um að úttakið þekki ekki "í dag" er uppfærð: sama gögn og sami dagur gefa sama streng.
- `pull --json` ber nýju dálkana.
- Spegillinn: `item.md` sýnir opið handtak með fyrirsögn, gerð og frestun, og lokað handtak sem eina línu með svarinu, merkt `óunnið` þar til lota hefur unnið úr því. `saga.md` geymir svörin. `STATUS.md` er skrifað eins og `pull --all`.
- `sync` varar við spjaldi sem þjónustunotandinn stofnaði og bíður manneskju án þess að hún eigi handtak eða spurningu á því, og við spjaldi í Í bið með opið handtak eða ósvaraða spurningu, á sama hátt og það varar við langri lýsingu. Spjald sem Heimir eða Árni stofnaði á vefnum og skyndigreiningin setti í bið eftir Heimi er undanþegið: það er réttmæt lína af gerðinni Spjald þar til lota sækir það.

## 8. Vefurinn

**Handtakalínan** (flipinn Staða á spjaldi). Ein lína: eigandi, fyrirsögn, undir henni dagur, og hægra megin gerðin sem flís (Já eða nei, Svar, Gera). Gerðin `check` heldur hakinu fremst í línunni, svo eitt smell dugar eins og í dag. Smellur annars staðar í línunni opnar lesarann. Lokuð handtök eru brotin saman eins og í dag og línan sýnir svarið. Frestuð handtök eru brotin saman undir "Frestað (n)" með deginum og ástæðunni.

**Lesarinn** (`ActionReader`, sama mynstur og `FileReader`: tekur yfir spjaldið í hliðarspjaldinu, sem breikkar). Stika með Til baka og "Handtak 2 af 3". Meginmál: fyrirsögn, flís með gerð, nafn spjaldsins sem hlekkur, hver skrifaði og hvenær, útskýringin í málsgreinum, svo "Ráðlegging Claude" sem lítil fyrirsögn og textinn undir. Ráðleggingarkaflinn sést ekki þegar engin ráðlegging er. Kóði handtaks (SQL) er í afritanlegum reit eins og í dag. Neðst er svarið fast við botninn:

- `yesno`: hnapparnir Já og Nei, og hlekkurinn "Bæta athugasemd við svarið" sem opnar textareit.
- `text`: textareitur og Senda svar.
- `check`: hnappurinn Gert.
- Í öllum gerðum, hægra megin: "Fresta" með valmynd. Ástæða (valfrjáls), Á morgun, Eftir viku, Eftir mánuð, Velja dag.
- Eftir svar: svarið, hver og hvenær, "Breyta svari" (opnar handtakið aftur) og "Næsta handtak". Þegar Claude hefur unnið úr svarinu stendur "Claude hefur unnið úr þessu".
- Frestað handtak: "Kemur aftur 14. des.", ástæðan og "Taka upp núna".

Engar litaðar rendur vinstra megin og engir litaðir rammar. Lesmálið er 15,5 punkta með rúmri línuhæð, mest um 62 stafir á línu. Á síma (undir 768 px) er lesarinn botnblað eins og spjaldið.

**Frestun spjalds.** Á flipanum Staða, við stöðuvalið: "Fresta spjaldi" með sömu valmynd og einum kosti í viðbót, "Í bið, enginn dagur", sem setur stöðuna `parked`. Frestað spjald sýnir "Frestað til 14. des., Bíður RV" og "Taka upp núna".

**Hjá þér núna.** Nýr hnappur í toppstikunni með tölunni úr `mineNow`. Hann opnar lista í hliðarspjaldinu: fyrirsögnin "Hjá þér núna" og fjöldinn, línur eins og handtakalínan en með nafni spjaldsins undir fyrirsögninni, svo "Frestað (n)" og "Afgreitt síðustu 7 daga (n)" brotin saman. Smellur opnar sama lesara. Lesarinn ber hlekkinn "Opna spjaldið". Opin spurning til þín er lína með gerðinni Svar og svarið fer í `hg_questions` eins og í dag. Spjald sem bíður þín án handtaks er lína með gerðinni Spjald sem opnar spjaldið. Hvort listinn var opinn man vafrinn. Kóralpillan "hjá þér" síar borðið áfram eins og áður og telur spjöld eftir nýju reglunni, hnappurinn telur línur (kafli 6).

Allir strengir fara í `en.json` og `is.json`.

## 9. Lotustart og það sem lota les

- Hookið prentar nýju línuna úr `pull --brief`.
- **Lota ræst af spjaldi** (promptið byrjar á `Huginn verk #...`) les `item.md` spjaldsins, keyrir skriftuna um ósvarað spjall og les kaflann "Svarað síðan síðast" úr `pull`. Hún les ekki restina af yfirlitinu og þylur ekki talninguna fyrir Heimi.
- **Almenn lota** les `pull` eins og áður. Það er nú stutt: fyrirsagnir handtaka, ekkert frestað, ekkert úr Í bið.
- **Svör.** Lota sem sér svar í "Svarað síðan síðast" á spjaldi sem hún vinnur í vinnur úr því og keyrir `action ack`. Svör á öðrum spjöldum lætur hún vera nema Heimir biðji um annað. Almenn lota vinnur úr þeim öllum eða segir Heimi hver bíða.

## 10. Verklag lotanna (breytingar á `/huginn` skillinu í metta2_new)

**Hvar nýtt spjald lendir**

- Smávilla eða afgangur sem þarf enga ákvörðun: `--waiting-on C`. Fyrst er leitað að opnu spjaldi í sama módúl sem bíður Claude, og atriðið fer þangað sem nýr kafli (reglan Eitt spjald á hvert svið). Annars nýtt spjald með nafninu `<Módúll>: tiltekt`.
- Hugmynd til seinni tíma: `--status parked`. Lotan segir frá því í einni línu í lotulokum.
- Það sem Heimir eða Árni einn getur gert eða svarað: spjaldið bíður hans og ber handtak. Lota skilur aldrei spjald eftir í bið eftir manneskju án handtaks eða spurningar til hennar.
- Lota setur aldrei handtak á spjald í Í bið. Ef handtak þarf fer spjaldið fyrst úr Í bið.

**Hvenær eitthvað verður handtak á Heimi**

- Aðeins hann getur gert það, og hægt er að gera það núna. Þá er það virkt handtak.
- Það er bið eftir öðrum eða eftir atburði. Þá er það handtak sem er frestað við stofnun, með ástæðu og degi til að gá aftur.
- Aldrei handtak til að minna á dagsetningu, sölu eða viðskiptavin sem hann sér um sjálfur, og aldrei til upplýsingar.

**Hvernig handtak er skrifað** (kemur í stað kaflans frá 28. nóvember)

- `--title`: spurning eða verk á venjulegu máli, mest um 70 stafir. Fyrir `yesno` er hún spurning sem já eða nei svarar. Fyrir `check` byrjar hún á sögninni.
- `--kind`: `yesno` þegar svarið er já eða nei, `text` þegar beðið er um nafn, tölu eða texta, annars `check`.
- `--body`: tvær til fjórar setningar um hvað málið snýst og hvað á að gera, svo Heimir skilji það án þess að lesa neitt annað. Tæknimál aðeins þar sem það þarf, og þá sagt hvað það þýðir í raun.
- `--advice`: aðeins þegar Claude hefur mat sem bætir einhverju við, og þá hvað Claude gerir við svarið.
- Handtak á Árna er alveg á venjulegu máli.

**Þegar plan er skrifað í módúl** gáir Fable lotan að spjöldum sem bíða Claude í sama módúl og tekur þau inn í planið eða segir í einni línu af hverju ekki.

**"Taktu tiltekt"** frá Heimi: lotan telur upp spjöldin sem bíða Claude með smávillum og leggur til eitt lítið verk úr þeim.

## 11. Tiltektin

**Tiltekt 1, án kóða, strax eftir samþykki þessa skjals.** Claude flokkar spjöldin 33 sem bíða Heimis í fimm hópa: þitt núna (fær handtak ef það vantar), bið eftir öðrum, Bíður Claude, Í bið, loka. Heimir fær númeraðan lista og svarar með númerunum sem hann vill hafa öðruvísi. Bið eftir öðrum stendur óbreytt þar til frestun er til.

**Tiltekt 2, eftir að plön A til C eru í loftinu.** Claude leggur til frestunardag og ástæðu á handtökin sem eru bið, og gerð (`yesno` eða `text`) og fyrirsögn á opnu handtökin sem eru í raun spurning. Sami númeraði listi. Eldri handtök sem eru bara verk þurfa enga breytingu.

## 12. Plön og röð

| Plan | Repo | Efni | Stærð |
|---|---|---|---|
| A1 | Huginn | Migration 0018 (dálkar, constraint, svartrigger með verkefnisrofa, vakningartriggerar, `hg_touch_updated_at`, `hg_stamp_author` og `hg_unread` endurskilgreind), tegundir, `snooze.ts`, `mine.ts`, `actionParts`, `waitsFor` og `countBucket` á nýju reglunni, API föll, smoke atriði 16 | M |
| A2 | Huginn | CLI: nýir rofar og skipanir, `pull`, `--brief`, `--for`, `--all`, spegill, `sync` viðvörun, jafnræðispróf, README | M |
| B | Huginn | Handtakalínan, lesarinn, svar og frestun á spjaldi, frestun spjalds, tónn og talning | M |
| C | Huginn | Hjá þér núna: hnappur, listi, spurningar í listanum, Næsta handtak | M |
| D | metta2_new | `/huginn` skillið (kaflar 9 og 10), Tiltekt 2 | S |

Röðin er A1, A2, B, C, D. A1 og A2 breyta engu sem Heimir sér. D má ekki fara út fyrr en A2 er í loftinu, því skillið notar nýju rofana. Hvert plan er byggt í eigin Opus lotu og endar á Fable rýni.

## 13. Ákvarðanir Claude sem Heimir hefur ekki séð sérstaklega

Þessar eru mínar og má breyta:

1. Frestun ber alltaf dag. Bið eftir öðrum er frestun með ástæðu, ekki ný staða.
2. Svar við síðasta handtaki þínu á spjaldi færir spjaldið sjálft í bið eftir Claude.
3. Spjald þar sem öll opin handtök eru frestuð telst sjálft frestað til fyrsta dagsins, án þess að neinn þurfi að fresta því sérstaklega.
4. Frestað spjald telur í pillunni "í bið" og fær steintón, engin ný pilla.
5. Claude merkir svör unnin (`action ack`) og vefurinn sýnir "Claude hefur unnið úr þessu".
6. Talan í lotustarti telur línur í "Hjá þér núna" (handtök, spurningar, spjöld án handtaks), ekki spjöld eins og í dag.
7. Smávillur í sama módúl safnast á eitt spjald, `<Módúll>: tiltekt`, í stað eins spjalds á hverja villu.
8. Lota frestar aðeins við stofnun handtaks og aldrei handtaki sem Heimir hefur séð.
9. Spurningar haldast sér í gögnunum en birtast í sama lista. Lotur skrifa héðan í frá handtak með gerð þegar þær þurfa svar frá Heimi eða Árna, og `question ask` er áfram það sem skyndigreiningin notar.
10. Flýtivalið í Fresta er Á morgun, Eftir viku, Eftir mánuð og Velja dag.
11. Nýtt handtak, ný spurning eða hreyfing á plani vekur frestað spjald sjálfkrafa. Skilaboð í spjalli gera það ekki.
12. Spjald í Í bið felur handtökin á sér. Lota setur ekki handtak á slíkt spjald.
13. Hnappurinn "Hjá þér" telur handtök og spurningar, kóralpillan telur spjöld. Tölurnar geta verið ólíkar.
14. Svar færir spjaldið aðeins í verkefninu metta, ekki í fastaust, þar sem skrifta ræður stöðunni.

## 14. Það sem byggjandinn ræður

- Nöfn íhluta og CSS tákna, innan mynstursins sem `FileReader` og `ListDrawer` setja.
- Hvernig valmyndin Fresta er útfærð (eigin íhlutur eða sá sem `ViewMenu` notar), svo lengi sem hún virkar með lyklaborði og á snertiskjá.
- Nákvæmt orðalag enskra strengja. Íslensku strengirnir í kafla 8 standa.
