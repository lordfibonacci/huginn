# Huginn: óskir Heimis eftir prófun (hönnunarskjal)

Dagsetning: 2026-12-08
Staða: samþykkt af Heimi 2026-12-08, í samtali við Claude (Fable) sama dag.
Spjald í Huginn: Huginn: aðeins það sem er núna (03a9bf9a), verkefnið metta.
Stærð: verkefni. Sex plön í Huginn repoinu, það síðasta endar á þremur setningum í `/huginn` skillinu í metta2_new.
Byggir á: `2026-12-07-nuna-og-handtok-design.md`, `2026-12-07-spjall-i-handtaki-design.md` og `2026-12-07-bid-eftir-utanadkomandi-design.md`. Plön A1 til H2 eru öll á main.
Heimili skjalsins: `docs/superpowers/specs/` í Huginn repoinu (D:/Claude Code/Huginn/huginn). Allar slóðir hér eru í því repoi nema annað sé sagt.

## 1. Tilgangur

Heimir prófaði frestun, lesarann, Hjá þér núna, spjall í handtaki og bið eftir utanaðkomandi 8. desember 2026 og skilaði tíu óskum í prófunarhandtökunum og í spjalli. Tvær eru gallar (Breyta svari tæmir svarið, og bið eftir að vefurinn uppfærist), hinar eru viðbætur. Tilgangurinn er sá sami og áður: borðið á að tæmast, og það gerist aðeins ef það er fljótlegt og þægilegt að svara, fresta og færa.

## 2. Það sem Heimir bað um og ákvað

Í hans orðum eða nær því, 8. desember 2026.

1. Fleiri frestunardagar: 3 dagar og 10 dagar.
2. Galli: svar vistað, svo ýtt á Breyta svari, þá opnast svarreiturinn tómur og gamla svarið er horfið.
3. Bið frá því ýtt er á hnapp (svara, fresta, aðrar breytingar á spjaldi) þar til vefurinn uppfærist.
4. Hjá þér núna: tímastimpill á línu. Hann er á handtökunum en vantar á spjöldin sem bíða hans.
5. Hjá þér núna: sía. Honum nægir Handtök eða Spjöld.
6. Hjá þér núna: að geta lagt opna listann saman eins og Frestað og Afgreitt síðustu 7 daga.
7. Spjall í handtaki: stuttur texti um muninn á Spyrja Claude og Vista athugasemd.
8. Spjall í handtaki: að geta límt inn mynd, til dæmis skjáskot. Hann notar það mikið.
9. Bíður utanaðkomandi: saga fyrri biðar, neðst á Staða flipanum hjá tökkunum tveimur, og líka á Saga flipanum.
10. Handtök: að geta úthlutað handtaki á einhvern annan á vefnum, til dæmis Árna.

## 3. Markmið, ekki-markmið, and-markmið

**Markmið.** Hver ósk hér að ofan er byggð og í loftinu á huginn.pro. Eigin breyting sést á skjánum um leið og gagnagrunnurinn hefur tekið við henni. Claude sér mynd sem er límd í spjall þegar hann svarar.

**Ekki-markmið.**

- Að breyta því hvernig borðið hleðst í heild (ein sókn á öllu borðinu við hverja breytingu stendur).
- Að Claude sendi myndir. Myndir í athugasemdum á módúl (þær eiga ekkert spjald).
- Saga biðar í speglinum (`item.md`) eða í `pull`.
- Röðun eftir spjaldi eða módúl og síur eftir gerð handtaks.
- Texti sem týnist þegar farið er Til baka úr lesaranum (þekkt, opið í `docs/progress/24-nuna-b.md`).

**And-markmið.**

- Skjárinn má aldrei sýna breytingu sem gagnagrunnurinn hafnaði. Staðbundin breyting er aðeins sett eftir að skrifin tókust.
- Svar má aldrei týnast vegna þess að einhver opnaði Breyta svari og hætti við.
- Mynd í spjalli má ekki fylla Skjöl flipann, spegilinn eða repoið sem spegillinn er skrifaður í.
- Handtak sem er fært má ekki skilja spjald eftir í bið eftir þeim sem á ekkert á því lengur. Eina undantekningin er spjald sem er sjálft frestað, sjá 5.10.

## 4. Leiðir

Heimir talaði um útkomuna og lét Claude um leiðina. Þetta eru val Claude.

**Bið eftir smelli.** Mælt 8. desember 2026: ein sókn á borði metta tekur 1 til 2 sekúndur úr tólinu, og `docs/progress/28-spjall-f1.md` skráir 2 til 7 sekúndur frá sendingu þar til röðin sést. Í dag bíður vefurinn eftir að rauntímarásin segi frá breytingunni og sækir þá allt borðið.

1. Eigin breyting sést strax, borðið stemmir sig af á eftir. Valin. Hver skrif skila röðinni sem var skrifuð og hún er sett inn í borðið í minni um leið. Sóknin sem kemur á eftir staðfestir. Lítil breyting á fáum stöðum og engin áhætta fyrir það sem aðrir sjá.
2. Rauntímaskilaboðin sjálf sett inn í borðið í stað þess að sækja allt. Hafnað í bili. Það flýtir líka breytingum annarra, en ólesið, atburðir og það sem triggerar færa þyrfti samt sókn, og villa þar sýnir rangt borð án þess að neinn sjái það.
3. Sækja strax eftir eigin skrif í stað þess að bíða eftir rásinni. Hafnað. Sparar brot úr sekúndu, sóknin sjálf er biðin.

Með leið 1 fylgir ein regla í sókninni sjálfri, sjá 5.3.

**Breyta svari.**

1. Breytingin er staðbundin þar til nýtt svar er sent. Valin. Handtakið stendur lokað með gamla svarinu á meðan, og Hætta við skilur allt eftir óbreytt.
2. Handtakið opnað strax eins og í dag, en reiturinn fylltur með gamla svarinu. Hafnað. Ef hann hættir við er handtakið opið og svarlaust í gagnagrunninum.

**Mynd í spjalli.**

1. Myndin er röð í `hg_files` sem bendir á skilaboðin (`comment_id`). Valin. Geymslan, aðgangsreglurnar og `huginn file get` eru til og virka óbreytt.
2. Listi af myndum í reit á skilaboðunum sjálfum. Hafnað. Þá þarf nýja skipun í tólið til að sækja mynd og nýjar reglur um slóðir í geymslunni.

**Saga fyrri biðar.**

1. Lesin úr atburðum spjaldsins þegar það er opnað. Valin. Atburðurinn `item.snoozed` ber nafnið og daginn síðan 0020, atburðum er aldrei eytt og `hg_events` á vísi á `item_id`. Engin migration, og öll bið síðan 7. desember 2026 sést frá fyrsta degi. Saga flipinn fær um leið alla sögu spjaldsins, í dag sér hann aðeins það sem er meðal 500 nýjustu atburða alls borðsins.
2. Ný tafla sem trigger skrifar í. Hafnað. Sömu gögn tvisvar, og eldri bið þyrfti að flytja inn.

**Handtak fært á annan.**

1. Trigger í gagnagrunninum færir spjaldið með þegar við á. Valin. Þá gildir sama regla fyrir vefinn og `huginn action set --owner`, og hún situr við hliðina á reglunni sem færir spjald til Claude þegar svarað er (0018).
2. Vefurinn skrifar tvisvar, handtakið og svo spjaldið. Hafnað. Tvær skrifanir sem geta farið hvor sína leið, og tólið fengi ekki regluna.

## 5. Hönnunin

### 5.1 Frestunardagar

`snoozeChoices` í `src/vinnubord/lib/snooze.ts` skilar fimm kostum í þessari röð: Á morgun, Eftir 3 daga, Eftir viku, Eftir 10 daga, Eftir mánuð. Nýju lyklarnir eru `days3` og `days10`. Valmyndin `SnoozeMenu` er ein fyrir handtak, spjald og Bíður utanaðkomandi, svo allir þrír staðir fá nýju dagana. Velja dag og Í bið, enginn dagur standa óbreytt.

### 5.2 Breyta svari

Á lokuðu handtaki sem ekki var fellt niður:

- **Já eða nei og Svar.** Breyta svari opnar svarsvæðið í lesaranum án þess að skrifa neitt. Svarreiturinn (gerðin Svar) ber gamla svarið. Fyrir Já eða nei er athugasemdarreiturinn opinn með gömlu athugasemdinni ef hún var til, og lína fyrir ofan hnappana segir hvert svarið var ("Svarið var Já"). Hnappar: þeir sömu og þegar svarað er, og Hætta við. Fresta er ekki í boði á meðan.
- **Sending.** Nýtt svar er tvær skrifanir í röð, fyrst er handtakið opnað (`done_at` null) og svo svarað. Gagnagrunnurinn frystir svar á lokuðu handtaki (`hg_actions_fields`), þess vegna ekki ein skrifun. Ef seinni skrifunin bregst er handtakið opið, reitirnir halda textanum og villan sést, og venjuleg sending klárar málið.
- **Reitirnir.** Í dag tæmir lesarinn reitina í hvert sinn sem handtakið skiptir á milli opið og lokað (`useEffect` á `closed` í `ActionReader.tsx`). Á meðan Breyta svari er opið gerir hann það ekki, annars hyrfi textinn þegar fyrri skrifunin skilar sér.
- **Gera.** Þar er ekkert svar að breyta. Hnappurinn heitir Opna aftur og gerir það sem Breyta svari gerir í dag.
- **Fyrir Claude.** Opnunin hreinsar "Claude hefur unnið úr þessu" eins og í dag, svo breytt svar kemur aftur sem óunnið svar í næstu lotu. Það er rétt, svarið breyttist.

### 5.3 Eigin breyting sést strax

**Skrifin skila röðinni.** Þessi föll í `src/vinnubord/lib/api.ts` biðja um röðina til baka (`select`) og segja frá henni: `answerAction`, `markActionDone`, `snoozeAction`, `wakeAction`, `snoozeItem`, `wakeItem`, `updateItem`, `addComment`, `addActionComment`, `answerQuestion`, og nýju föllin í 5.2, 5.7 og 5.10. Röðin sem kemur til baka ber það sem triggerar settu á hana sjálfa.

**Engin röð til baka er villa.** `answerAction` og `snoozeAction` eru varin með `done_at` null og takast í dag þegjandi þótt annar hafi lokað handtakinu á undan (opið atriði 1 í `docs/progress/24-nuna-b.md`). Nú er það villa með textanum "Handtakið er þegar afgreitt.", eins og í tólinu.

**Borðið í minni.** Nýtt hreint fall í `src/vinnubord/lib/` setur skrifaða röð inn í borðið (skiptir út röð með sama auðkenni, eða bætir henni við). `useBoardData` hlustar á skrifin, setur röðina inn strax og geymir hana með tímanum þegar svarið við skrifunum kom. Þegar sókn skilar sér eru þær raðir settar aftur ofan á sem voru skrifaðar eftir að sú sókn hófst, hinum er sleppt og gleymt. Þannig getur sókn sem var á leiðinni aldrei látið breytinguna blikka til baka.

**Spjaldið með.** Fimm skrifanir geta fært spjaldið sjálft í gegnum trigger: svar á handtaki og hak við handtak (0018 færir spjaldið til Claude), nýtt svar eftir Breyta svari, Færa á (5.10) og svar við spurningu (0003). Ef aðeins handtakið væri sett inn stæði spjaldið eftir sem "bíður þín" í Hjá þér núna þar til sóknin kemur. Þær lesa því röð spjaldsins strax á eftir skrifunum (ein lítil fyrirspurn) og setja handtakið og spjaldið inn í borðið í einu lagi. Reglan í triggernum er ekki afrituð í vefinn.

**Það sem kemur á eftir.** Annað sem triggerar skrifa (atburðir, ólesið) kemur með sókninni eins og í dag.

**Reglan í sókninni.** Í dag hendir `useBoardData` niðurstöðu sóknar ef nýrri sókn er farin af stað. Ein breyting kveikir nokkur rauntímaskilaboð (handtakið, atburðurinn, spjaldið), og ef þau dreifast yfir meira en 150 ms fer hver ný sókn af stað áður en sú fyrri skilar sér. Ný regla: niðurstaða sóknar er notuð ef hún er nýrri en sú sem síðast var notuð, líka þótt nýrri sókn sé á leiðinni. Þetta flýtir því sem aðrir gera, til dæmis svari Claude.

**Mæling.** Fyrsta verk plansins er lítið script (`npm run timing:hg`) sem mælir í vafra tímann frá smelli að uppfærðum skjá fyrir svar og frestun, og hve margar sóknir fara af stað á eftir. Það skráir sig inn sem þjónustunotandinn (`HG_SMOKE_PASSWORD` í `.env`), stofnar eigið prufuspjald í metta og eyðir því sjálft í lokin, eins og `npm run smoke:hg` gerir. Ekkert handtak Heimis eða Árna er snert. Svar þjónustunotandans færir ekki spjaldið (0018 sleppir því), svo sú grein er prófuð með einingaprófi á fallinu sem setur raðirnar inn, og Heimir sér hana í eigin prófun. Sama mæling er endurtekin í lokin og báðar fara í framvinduskjalið. Skýringin á 2 til 7 sekúndum hér að ofan er lesin úr kóðanum og er ómæld þar til þá. Báðar breytingarnar eru byggðar hvað sem mælingin sýnir, hún er til að vita hvað vannst.

**Afleiðingar.** Lásinn `sent` í lesaranum losnar strax. Skilaboð í spjalli sjást um leið og þau eru send (opið atriði 10 í `docs/progress/28-spjall-f1.md`).

### 5.4 Hjá þér núna: tímastimpill

- Stimpillinn fer fremst í gráu línuna á öllum línum, á undan nafni spjaldsins, svo tveggja lína klippingin nái honum aldrei. Handtak og spurning: "sett 3. nóvember · Öryggi: frágangur fyrir útgáfu". "Claude svaraði" er áfram allra fremst þegar það á við.
- Spjaldalína fær stimpil: "síðast hreyft 3. desember", lesið úr `updated_at` spjaldsins (`created_at` ef það er tómt). Það er sami stimpill og "Síðast hreyft" í haus spjaldsins.
- Spjald sem beið utanaðkomandi og er komið aftur ber enn nafnið og daginn (`waits_for` og `snoozed_until` standa þar til spjaldið hreyfist, er frestað aftur eða nýtt verk kemur á það: nýtt handtak, ný spurning eða plan sem fer í byggingu eða lokast, sjá `hg_wake_item` í 0018). Þá segir línan "Beðið var eftir Karen hjá Brynju til 4. des." í stað almenna textans "Ekkert er skrifað á þig á þessu spjaldi...".
- Röð spjaldalína fer eftir sama stimpli og er sýndur.

**Mánaðaheiti á íslensku (viðbót Claude, Heimir má strika hana út).** Skjáskot Heimis sýna "sett November 3" og "Síðast hreyft: Claude, December 3, 16:26". Chrome á engin íslensk dagsetningagögn og dettur í ensku. `formatDate` í `src/shared/lib/dateUtils.ts` skrifar daginn sjálft þegar málið er íslenska ("3. nóvember", "3. nóvember 2025" í öðru ári) úr eigin lista mánaðaheita. Þetta lagar alla stimpla á vefnum í einu.

### 5.5 Hjá þér núna: sía, röðun og samanbrot

- **Sía.** Þrír hnappar í röð undir hausnum, hver með fjölda: Allt, Handtök, Spjöld. Handtök eru handtök og spurningar (allt sem opnast í lesara), Spjöld eru spjöld sem bíða án þess að neitt sé skrifað á viðkomandi. Sían á aðeins við opna listann, ekki Spurt, Frestað og Afgreitt.
- **Röðun.** Val með tveimur kostum: Elst fyrst (eins og í dag) og Nýjast fyrst. Handtök sem Claude svaraði eru efst í báðum. Heimir bað um röðun og eða síu og sagði síuna nægja með tveimur kostum. Röðunin er höfð í lágmarki, val Claude.
- **Samanbrot.** Opni listinn verður hópur eins og hinir þrír, með fyrirsögnina "Bíður þín (n)". Hann er opinn í fyrsta sinn, eftir það ræður það sem vafrinn man.
- **Minni.** Sía, röðun og hvort opni hópurinn er lagður saman geymist í vafranum á hvert verkefni (`hg.mine.<projectId>`).
- **Næsta handtak.** Röðin sem Næsta handtak gengur í lesaranum fylgir því sem sést, síað og raðað.
- Talan á hnappnum í efstu stikunni og fyrirsögnin "47 handtök" breytast ekki með síunni.

### 5.6 Útskýring í spjalli handtaks

Ein grá lína undir hnöppunum tveimur, alltaf sýnileg á opnu handtaki:

> Spurning fer til Claude sem svarar hér, og handtakið bíður hans á meðan. Athugasemd geymist með handtakinu og enginn svarar henni.

Þegar verkefnið á engan þjónustunotanda (enginn Spyrja Claude hnappur) stendur aðeins seinni setningin. Textinn er handskrifaður á íslensku og festur í `.is.cache.json` eins og aðrir textar lesarans.

### 5.7 Mynd í spjalli

**Hvar.** Í spjalli handtaks (`ActionThread`) og í spjalli spjalds (reiturinn Skrifa skilaboð neðst á spjaldinu, `CommentBox`). Bæði skrifa í `hg_comments`. Athugasemdir á módúl fá ekki myndir.

**Hvernig mynd fer inn.** Límt í textareitinn (Ctrl+V) eða valið með litlum myndarhnappi við reitinn, sem er leiðin í síma. Mynd sem bíður sendingar sést sem smámynd fyrir ofan reitinn með hnappi til að taka hana burt. Mest 4 myndir á skilaboð, hver mest 10 MB, gerðirnar PNG, JPEG, WebP og GIF. Annað fær villuna "Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB." Límd mynd án nafns heitir `skjaskot-2026-12-08-1432.png` (dagur og klukka).

**Skilaboð með mynd.** Textinn má vera tómur ef mynd fylgir (`hg_comments.body` er `not null` en má vera tómur strengur). Í spjalli handtaks gilda hnapparnir tveir eins og áður, mynd getur fylgt spurningu eða athugasemd.

**Gögn (migration, aðeins viðbót).** `hg_files.comment_id` (uuid, null, vísar á `hg_comments` með eyðingu í keðju), með vísi. `hg_log_event` er endurskilgreint svo skrá með `comment_id` skrifar engan `file.added` atburð: atburður skilaboðanna sjálfra nægir, og myndin telst ekki sem "+1 skjal".

**Röð skrifanna.** Myndirnar fara fyrst í geymsluna (`hg-files`, sama slóðarform og önnur skjöl, `<verkefni>/<spjald>/<uuid>_<nafn>`), svo eru skilaboðin skrifuð, svo raðirnar í `hg_files` með `comment_id`. Ef eitthvað bregst eftir að mynd fór í geymsluna er henni eytt þaðan og villan sýnd. Ef skilaboðin komust inn en röð myndar ekki standa skilaboðin án þeirrar myndar og villan segir það.

**Sýning.** Smámynd inni í skilaboðabólunni, undir textanum. Smellur opnar myndina í fullri stærð í nýjum flipa (undirrituð slóð úr geymslunni). Val Claude, einfaldast og nægir á tölvu.

**Mynd er ekki skjal.** Röð með `comment_id` er hvergi talin eða sýnd sem skjal: ekki á Skjöl flipanum, ekki í tölunni á honum, ekki í flögunni á spjaldinu, ekki í leitinni, ekki í "síðast hreyft" klukkunni (skilaboðin sjálf hreyfa hana) og ekki í skráalista spegilsins. Hún er heldur aldrei afrituð í `docs/huginn/`.

**Þekkt gat.** `hg-analyse` les skrár nýs spjalds. Mynd í spjalli á spjaldi sem er enn Nýtt birtist því sem skráarlína í skilaboðum greiningarinnar. Látið vera.

### 5.8 Claude sér myndina (tólið, spegillinn og verklagið)

- **Tólið.** Þar sem þráður handtaks eða spjall spjalds er prentað (`item.md`, `saga.md`, `pull`, `pull --for`, `pull --unanswered`) kemur ein lína undir skilaboðunum fyrir hverja mynd: `Mynd: skjaskot-2026-12-08-1432.png #1a2b3c4d`. Auðkennið er það sem `huginn file get` tekur. `file get` sækir myndina óbreytt, það þarf enga breytingu.
- **Verklagið (metta2_new, `/huginn` skillið).** Ný regla í kaflanum Spurt í handtaki og ósvarað spjall, og sama setning í sendingunni til undirfulltrúans: ef skilaboð bera mynd er hún sótt með `huginn file get <auðkenni> --out <skrá>` í scratchpad eða kerfistemp og lesin með Read áður en svarað er.

### 5.9 Saga fyrri biðar

**Atburðir spjaldsins.** Þegar spjald er opnað sækir spjaldið alla atburði þess (`hg_events` eftir `item_id`, lesið í síðum eins og listar borðsins). Sóknin er nýtt fall í `api.ts` og blöndunin gerist í `ItemPanel` (eigið hook), ekki í `useBoardData`. Atburðunum er blandað við atburði borðsins eftir auðkenni, svo nýir atburðir sem koma með rauntímasókn sjást líka. Á meðan sóknin stendur er sýnt það sem borðið á.

**Hreint fall.** Nýtt fall í `src/vinnubord/lib/` les fyrri bið úr atburðunum: hver `item.snoozed` atburður með `waits_for` er ein bið, með nafni, ástæðu, hvenær hún hófst (tími atburðarins) og deginum sem átti að gá aftur. Biðinni lauk á þeim degi, eða fyrr ef næsti `item.woken` eða `item.snoozed` atburður spjaldsins kom á undan honum. Tvær reglur til viðbótar:

- Biðin sem spjaldið ber enn telst ekki með. Á meðan `waits_for` stendur á spjaldinu er nýjasta biðin annaðhvort í gangi eða sýnd sem "Komið aftur. Beðið var eftir ..." í sama kafla, og hún fer í listann þegar spjaldið sleppir nafninu.
- Frestun aftur með sama nafni áður en fyrri biðinni lauk (hægt úr tólinu, án þess að taka spjaldið upp á milli) er ein bið, frá upphafi þeirrar fyrri til dags þeirrar seinni. Annað nafn er ný bið og sú fyrri endar þegar hún hefst.

**Staða flipinn.** Beint undir tökkunum Fresta spjaldi og Bíður utanaðkomandi, í eigin kafla (valmyndir takkanna hanga neðan í þeirra kafla og eiga að opnast yfir listann, ekki undir honum): fyrirsögnin "Fyrri bið" og ein lína á hverja bið, nýjasta efst: "Karen hjá Brynju, 27. nóv. til 4. des." og ástæðan á eftir ef hún var til. Bið sem hófst og lauk sama dag sýnir einn dag, og árið fylgir seinni deginum ef biðinni lauk á öðru ári en nú er. Þrjár nýjustu sjást, fleiri opnast með "Sýna allar (n)". Kaflinn sést í öllum stöðum biðarinnar (í bið, komið aftur, ekki í bið) og hverfur þegar engin fyrri bið er til. Spjald í Í bið eða lokað spjald hefur ekki þennan kafla á Staða flipanum, þar er sagan á Saga flipanum.

**Saga flipinn.** Hann les blandaða listann. Línan um bið er til ("setti spjaldið í bið eftir ... til ...") og sést nú fyrir alla bið, líka þá sem er dottin út úr 500 nýjustu atburðum borðsins. Flipinn sýnir um leið alla aðra sögu spjaldsins.

### 5.10 Handtak fært á annan

**Á vefnum.** Í svarsvæði opins handtaks í lesaranum, við hliðina á Fresta: valmyndin "Færa á" með hinum þátttakendum verkefnisins (alla nema núverandi eiganda, Claude þar með). Eitt val færir handtakið og lesarinn fer til baka í listann, eins og við frestun. Frestað handtak er tekið upp fyrst, valmyndin er ekki á frestaða svæðinu. Hver sem er getur fært hvaða opna handtak sem er, Huginn hefur engin hlutverk.

**Skrifin.** Ein uppfærsla sem setur `owner` og hreinsar frestun handtaksins. Gagnagrunnurinn stimplar breytinguna og skrifar atburðinn `action.updated` með reitnum `owner` eins og í dag, svo nýi eigandinn sér spjaldið lýsa.

**Spjaldið fylgir (migration, trigger).** Þegar eigandi opins handtaks breytist, og spjaldið er í stöðunni Bíður eftir gamla eigandanum, og gamli eigandinn á ekkert annað opið handtak á spjaldinu og enga ósvaraða spurningu þar, fer spjaldið í bið eftir nýja eigandanum. Annars stendur spjaldið óbreytt. Reglan er bundin við sama rofa og reglan í 0018 (`hg_projects.answer_moves_item`, á fyrir metta). Hún gildir líka fyrir `huginn action set --owner`.

**Spjald sem er sjálft frestað er látið vera.** Breyting á `waiting_on` hreinsar frestun spjaldsins og nafnið sem beðið er eftir (`hg_items_snooze`). Triggerinn færir því ekki spjald sem á eigin frestunardag seinna en í dag: biðin stendur, og þegar dagurinn kemur er spjaldið hjá þeim sem það beið eftir áður. Á vefnum kemur þetta ekki upp, frestað spjald sýnir ekki Færa á. Það getur aðeins gerst úr tólinu.

**Spurning til Claude í þræðinum** fylgir handtakinu: það bíður Claude áfram og kemur svo á lista nýja eigandans.

## 6. Plön og röð

Bókstafurinn I er ekki notaður, hann líkist tölunni 1. Heimir bað 8. desember 2026 um færri plön en átta. Þrjár litlu breytingarnar í lesaranum eru eitt plan, og tólið og verklagið fyrir myndir eitt.

| Plan | Efni | Repo | Migration | Stærð |
|---|---|---|---|---|
| J1 | Lesarinn: frestunardagar, Breyta svari og Færa á (5.1, 5.2, 5.10) | Huginn | 0021 | M |
| J2 | Eigin breyting sést strax (5.3) | Huginn | engin | M |
| J3 | Hjá þér núna: stimpill, sía, röðun, samanbrot, mánaðaheiti (5.4, 5.5) | Huginn | engin | M |
| J4 | Saga fyrri biðar (5.9) | Huginn | engin | M |
| J5 | Mynd í spjalli og útskýring, vefurinn (5.6, 5.7). Spegillinn og tólið sleppa myndum í skráalistum | Huginn | 0022 | L |
| J6 | Mynd í spjalli: tólið prentar myndalínuna, og verklagið (5.8) | Huginn, og skillið í metta2_new | engin | S |

**Af hverju ekki færri.** J1 er þrjár breytingar á sama svarsvæði í sama lesara og prófast á einum stað, þess vegna saman. J2 breytir því hvernig borðið hleðst og er eitt og sér svo rýnin sjái ekkert annað. J3 og J4 eru hvor á sínum stað á vefnum (listinn og spjaldið). J5 er stærsta viðbótin, tólf verk, og ber migration. Það lætur spegilinn sleppa myndum strax, svo `huginn sync` á milli J5 og J6 afriti aldrei límda mynd inn í repo.

**Röð og hvað má byggja saman.** J1, J2 og J5 breyta allir `ActionReader.tsx` eða `ActionThread.tsx` og sömu föllum í `api.ts` og eru byggðir í þessari röð, einn í einu. J1 kemur á undan J2 vegna reitanna í 5.2, og J2 tekur skrifin úr J1 (nýtt svar og Færa á) inn í listann í 5.3. J6 kemur á eftir J5 (reiturinn `comment_id`). J3 og J4 má byggja hvenær sem er, líka samhliða keðjunni og hvor öðrum, hvor í sinni lotu: J3 breytir `MinePanel.tsx`, `mine.ts` (og afriti tólsins af því) og `dateUtils.ts`, J4 breytir `ItemPanel.tsx`, `ItemSnooze.tsx`, `StatusTab.tsx`, `HistoryTab.tsx`, `history.ts` og `vinnubord.css` og bætir einu falli aftast í `api.ts`. Öll plönin bæta lyklum við `en.json` og `is.json`, og J4 línum við `api.ts`: það eru viðbætur sem sameinast við rebase. Númer migration fylgja röðinni sem plönin eru byggð í.

**J6 í tveimur repoum.** Kóðinn er í Huginn repoinu. Síðasta verk plansins er reglan í 5.8 í `/huginn` skillinu, orðrétt í planinu, skrifuð í aðalmöppu metta2_new í lok sömu lotu.

## 7. Skorður

- Reglurnar í `CLAUDE.md` Huginn repoins gilda: hrein rökfræði í `src/vinnubord/lib/` með prófum, afrit tólsins í `cli/lib/` haldið jöfnu með `parity.test.mjs`, tákn í `vinnubord.css`, `en.json` er frumritið og handskrifaðir íslenskir textar eru festir í `.is.cache.json`.
- Migration fer í gegnum MCP `apply_migration`, er aðeins viðbót, og hvert DROP er handtak á Heimi.
- Gagnagrunnurinn er sameiginlegur með öðrum verkefnum, aðeins `hg_` hlutir eru snertir.
- Engin þankastrik í texta, kóða eða skjölum.
- Texti á vefnum er íslenska án hástafaborða, og línur fá hvorki litaða rönd né litaðan ramma.

## 8. Það sem byggjandinn ræður

- Nöfn nýrra falla, skráa, klasa og tákna, innan reglnanna í `CLAUDE.md`.
- Útlit síuhnappanna, röðunarvalsins, smámynda og Færa á valmyndarinnar, með þeim klösum sem til eru (`.hg-kind`, `.hg-details`, `.hg-snooze`, `.hg-msg`) þar sem þeir duga.
- Hvernig undirritaðar slóðir mynda eru geymdar í minni svo ekki sé beðið um þær við hverja teikningu.
- Enski textinn í `en.json`. Íslenski textinn sem stendur orðrétt í þessu skjali gildir.

## 9. Hvað Heimir prófar

Hvert plan skrifar sinn lista í framvinduskjalið. Það sem aðeins hann getur prófað er lítið: að líma skjáskot úr eigin tölvu og síma, og hvort biðin eftir smelli sé horfin í hans vafra. Annað prófar Claude á forskoðunarslóð.
