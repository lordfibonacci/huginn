# Huginn: spjall í handtaki (hönnunarskjal)

Dagsetning: 2026-12-07
Staða: samþykkt af Heimi 2026-12-07. Drög Claude (Fable) úr samtali við hann sama dag, rýnd af Opus á móti kóðanum.
Spjald í Huginn: Huginn: aðeins það sem er núna (03a9bf9a), verkefnið metta.
Stærð: verkefni. Fimm plön, fjögur í Huginn repoinu og eitt í metta2_new (kafli 11).
Fyrra skjal sem þetta byggir á: `docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md`. Kaflanúmer með orðinu "fyrra" vísa þangað.

## 1. Tilgangur

Heimir, 7. desember 2026: hann vill geta skrifað við handtak án þess að loka því. Oftast er það spurning til Claude, hvernig á ég að gera þetta, væri betra að gera þetta svona eða hinsegin. Handtakið fer þá til Claude, Claude les spurninguna næst þegar lota keyrir og svarar inni í handtakinu. Heimir vill sjá þráðinn í handtakinu sem tímalínu, eins og spjall.

Staðan í dag:

- Spjallið (`hg_comments`) er bundið við spjald eða módúl. Handtak getur ekki borið skilaboð.
- `yesno` og `text` handtök geyma einn texta með svarinu (`answer_text`) og hann lokar handtakinu. `check` handtak getur engan texta borið.
- Engin leið er að senda handtak til Claude án þess að loka því. Heimir þarf þá að opna lotu og spyrja munnlega, og svarið geymist hvergi.
- Lota svarar aðeins spjalli á sínu eigin spjaldi. Spjall á öðrum spjöldum segir hún Heimi frá í einni línu.

## 2. Það sem Heimir ákvað í samtalinu

1. **Hver einasta lota svarar í lotustarti**, sama á hvaða spjaldi hún er. Svarið kemur þá oftast samdægurs og lotan hefur kóðann og gagnagrunninn. Svar strax á vefnum, án aðgangs að kóða, er ekki byggt núna.
2. **Handtakið er áfram hans.** Eigandinn breytist ekki. Á meðan Claude skuldar svar telst handtakið hjá Claude og er ekki á listanum Hjá þér núna.
3. **Tveir hnappar við sama textareit.** Spyrja Claude sendir handtakið til Claude. Vista athugasemd skilur eftir línu í tímalínunni og handtakið er kyrrt hjá honum.
4. **Athugasemd er skráin sjálf.** Claude svarar henni ekki, skráir ekkert aukalega og minnir ekki á neitt. "Geri þetta á fimmtudag" er frestun og hún er gerð með hnappnum Fresta.
5. **Bein beiðni í spurningu er framkvæmd.** Ef hann biður Claude með Spyrja Claude um að fresta handtakinu eða breyta því gerir lotan það og svarar með einni línu.
6. **Spjallið á spjaldinu fær sömu meðferð.** Það heldur einum hnappi, skilaboð til Claude, og ósvarað spjall á hvaða spjaldi sem er er svarað í lotustarti eftir sömu reglu og spurningar í handtökum.
7. **Lotur mega ekki fyllast af óþarfa.** Lotustart prentar aðeins það sem bíður svars, og það sem er á öðrum spjöldum en spjaldi lotunnar fer til undirfulltrúa.

Allt annað í þessu skjali er útfærsla Claude og er talið upp í kafla 12.

## 3. Markmið, ekki-markmið, and-markmið

**Markmið**

- Hvert handtak ber þráð sem sést í lesaranum, í öllum þremur gerðum (`check`, `yesno`, `text`).
- Spurning til Claude tekur handtakið af lista eigandans og setur það á lista Claude. Svar Claude skilar því, merkt að svar sé komið.
- Hvort handtak bíður Claude er reiknað úr þræðinum á vef og í CLI með sama fallinu. Ekkert er skrifað í stöðu handtaks eða spjalds.
- Lotustart sér í einni línu hvort eitthvað bíður svars og ein skipun prentar aðeins það.
- Næsta lota á spjaldinu sér allan þráðinn í `item.md`.

**Ekki-markmið**

- Engar tilkynningar og engar áminningar.
- Ekkert svar strax á vefnum (þjónustan sem skrifar skyndigreininguna breytist ekki).
- Spurning frá einum manni til annars (Heimir spyr Árna í handtaki). Þráðurinn er opinn öllum þátttakendum, en eina röðin sem kerfið heldur utan um er spurning til Claude.
- Spjallið á spjaldinu breytist ekki á vefnum.
- Ekki er hægt að breyta skilaboðum eða eyða þeim, frekar en í spjallinu í dag.
- Verkefnið fastaust fær virknina af sjálfu sér en verklag lota þar er ekki uppfært í þessari umferð (kafli 12, liður 12).

**And-markmið**

- Spurning má aldrei týnast. Hún telst hjá Claude þótt handtakið sé frestað eða spjaldið í Í bið.
- Handtak má aldrei sitja fast hjá Claude. Það er aðeins hjá Claude á meðan ósvöruð spurning er í þræðinum, og svar Claude eða lokun handtaksins leysir það. Engin skrifuð staða getur orðið eftir.
- Vefurinn og CLI mega aldrei vera ósammála um hvað bíður hvers. Reglan er eitt hreint fall á hvorri hlið og jafnræðisprófið (`parity.test.mjs`) heldur þeim eins.
- Skilaboð í handtaki mega ekki leka inn í spjall spjaldsins og rugla regluna um ósvarað spjall þar.

## 4. Leiðir

1. **Þráðurinn er spjallið sem er til, bundið við handtak.** Valin. `hg_comments` fær tvo dálka. Réttindi, rauntími, atburðir, ólesið, leit og spegill fylgja með, og reglan um hver skuldar svar er reiknuð úr þræðinum.
2. **Ný tafla fyrir skilaboð í handtökum.** Hafnað. Hreinn aðskilnaður, en réttindi, stimplar, atburðir, rauntími, síðuskipting og spegill þyrfti allt að smíða aftur fyrir töflu sem er eins og `hg_comments`.
3. **Eigandi handtaksins breytist í Claude og til baka, eða handtakið fær sérstaka stöðu.** Hafnað. Þá týnist hver á handtakið, triggerarnir sem færa spjald eftir eiganda handtaks færu að hreyfa spjöld, og skrifuð staða getur setið föst ef lota klikkar á milli.

## 5. Gögn (migration 0019, aðeins viðbætur)

`hg_comments` fær:

| Dálkur | Gerð | Merking |
|---|---|---|
| `action_id` | uuid, null | Handtakið sem skilaboðin tilheyra. Null á spjalli spjalds og módúls. Vísar á `hg_actions` með `on delete cascade`, bundið við sama verkefni eins og 0002 gerir fyrir `item_id`. |
| `asks` | boolean, not null, sjálfgefið false | True þegar skilaboðin eru spurning til Claude (hnappurinn Spyrja Claude). |
| `reply_to` | uuid, null | Á svari Claude: spurningin sem svarið nær til, og með henni allar eldri spurningar í sama þræði. Vísar á `hg_comments`. |

`hg_actions` fær `reopened_at` (timestamptz, null): hvenær handtakið var síðast opnað aftur. Triggerinn `hg_actions_fields` úr 0018, sem hreinsar svarið þegar `done_at` verður null, setur þennan stimpil í sömu ferð.

Reglur í gagnagrunninum:

- Check constraint: `asks` er aðeins true þegar `action_id` er ekki null, og `reply_to` er aðeins sett þegar `action_id` er ekki null. Triggerinn neitar `reply_to` sem vísar á skilaboð í öðrum þræði.
- Trigger fyrir innsetningu: þegar `action_id` er sett les hann handtakið, setur `item_id` á spjald þess og `module_id` á null, og neitar ef handtakið finnst ekki í verkefninu. Skilaboð í handtaki bera því alltaf `item_id`, svo réttindi, ólesið, leit og "nýlega breytt" virka óbreytt.
- `action_id`, `asks` og `reply_to` breytast ekki eftir innsetningu.
- Atburðurinn `comment.added` ber `action_id` og `asks` í `data` þegar skilaboðin eru í handtaki. `hg_unread` stendur óbreytt, svo svar Claude í handtaki gerir spjaldið ólesið hjá hinum eins og skilaboð í spjalli gera.
- Index á `hg_comments (action_id)`.
- Enginn trigger færir spjald eða handtak vegna skilaboða. Skilaboð vekja hvorki frestað handtak né frestað spjald, eins og í fyrra kafla 5.
- Skilaboð má skrifa í lokað handtak í gagnagrunninum. Vefurinn býður það ekki (kafli 8).

## 6. Reglurnar, eitt hreint fall á hvorri hlið

Nýtt `lib/thread.ts` á vefnum og `cli/lib/thread.mjs`, jafnræðispróf á milli. `mine.ts`, `status.ts` og afrit þeirra í CLI fá breytingarnar hér fyrir neðan.

- **Þráður handtaks:** skilaboð með `action_id` handtaksins, í röð eftir `created_at` og svo `id`.
- **Spurning:** skilaboð í þræði með `asks` true frá þátttakanda sem er ekki þjónustunotandinn. `asks` á skilaboðum þjónustunotandans hefur enga merkingu.
- **Svar Claude:** hver skilaboð þjónustunotandans í þræðinum.
- **Opnað aftur:** þegar `reopened_at` handtaksins er sett kveikja svör Claude frá því fyrir þann tíma ekki merkið "Claude svaraði" (`replyOf` lítur á skilaboð eftir þann tíma). Spurning sem var enn ósvöruð þegar handtakið var opnað aftur telst spurð, svo svar Claude við henni eftir enduropnun kveikir merkið (Heimir 8. desember 2026, handtak 453edc82). Spurning fellur heldur aldrei niður við enduropnun: ósvöruð spurning telst áfram hjá Claude eftir að handtakið er opnað aftur (`pendingAsks` lítur á allan þráðinn). Heimir ákvað þetta 7. desember 2026, eftir byggingu plans E1, sem hafði látið spurninguna falla niður. Allur þráðurinn sést áfram.
- **Spurningu er svarað** þegar seinna í þræðinum er svar Claude sem annaðhvort ber `reply_to` á þá spurningu eða á yngri spurningu, eða ber ekkert `reply_to`. Svar sem bendir á eldri spurningu svarar ekki þeirri yngri. Spurning sem Heimir bætir við á meðan lota er að skrifa svar við þeirri fyrri stendur því ósvöruð þótt svarið lendi á eftir henni.
- **Ósvaraðar spurningar** (`pendingAsks`): spurningar í þræðinum sem er ekki svarað, elsta fyrst. Fallið lítur ekki á hvort handtakið er opið.
- **Handtak bíður Claude** (`askOf`): handtakið er opið (`done_at` er null) og `pendingAsks` er ekki tómt. Athugasemd (skilaboð með `asks` false) breytir engu, hvorki fyrir né eftir spurningu.
- **Claude hefur svarað** (`replyOf`): handtakið er opið, bíður ekki Claude, meðal skilaboða eftir `reopened_at` er spurning, eða spurning sem var enn ósvöruð þegar handtakið var opnað aftur, og síðustu skilaboðin eftir þann tíma sem eru annaðhvort spurning eða svar Claude eru svar Claude. Fallið skilar því svari. Merkið stendur þar til eigandinn spyr aftur eða lokar handtakinu.
- **Hjá þér núna** (`mineNow`), manneskja: opið handtak í eigu hennar sem bíður Claude er ekki lína. Það telst samt hennar, svo spjaldið fær ekki línu af gerðinni Spjald í staðinn.
- **Hjá þér núna**, þjónustunotandinn: ein lína af nýju gerðinni `ask` fyrir hvert handtak sem bíður Claude, á hverju spjaldi sem er hvorki lokið né fellt niður. Frestun handtaks, frestun spjalds og Í bið fela hana ekki. Stofndagur línunnar er dagur elstu ósvöruðu spurningarinnar. Ef þjónustunotandinn á handtakið sjálfur kemur `ask` línan í stað handtakslínunnar.
- **Röð:** handtak manneskju þar sem Claude hefur svarað raðast efst í Hjá þér núna, nýjasta svarið fyrst. Annað raðast eftir stofndegi eins og áður.
- **Frestað og spurt í senn.** Frestað handtak sem bíður Claude er í hópnum "Spurt, bíður Claude" hjá eigandanum, með frestunardeginum, og ekki í "Frestað" (`mineSnoozed` sleppir því). Svar Claude vekur það ekki: frestað handtak með svari er í "Frestað" með merkinu og kemur efst í listann daginn sem það vaknar. `itemSnooze` stendur óbreytt, svo spjald þar sem öll opin handtök eru frestuð telst frestað þótt spurt sé í einu þeirra. Lína Claude er til staðar eftir sem áður.
- **Spjald bíður Claude vegna spurningar** (`itemAsked`): spjaldið er í `waiting` á manneskju, það er ekki frestað (`itemSnooze` er null), engin spurning til hennar á spjaldinu er ósvöruð, hún á að minnsta kosti eitt handtak á því sem bíður Claude, og hvert opið handtak sem hún á þar er annaðhvort frestað eða bíður Claude. Þá fær spjaldið tóninn sem spjald í bið eftir Claude ber og merkið "Bíður Claude, spurt í handtaki". Engin ný pilla og engin breyting á `countBucket`: spjaldið lendir þegar í pillunni "Bíða annarra", því eigandinn á enga línu á því. `waiting_on` í gögnunum stendur óbreytt.
- **Spjall spjalds:** aðeins skilaboð þar sem `action_id` er null. Reglan um ósvarað spjall (nýjustu skilaboðin eru frá manneskju) lítur aðeins á þau.
- **Mengi sem bíður svars** (`unanswered`): öll handtök sem bíða Claude og öll opin spjöld með ósvarað spjall. Þetta er það sem `pull --unanswered` prentar og `pull --brief` telur.

Dæmi Heimis: hann á þrjú handtök á spjaldi og spyr í einu. Tvö eru enn línur hjá honum og spjaldið bíður hans áfram. Handtakið með spurningunni er lína hjá Claude. Ef hann spyr í öllum þremur á hann enga línu á spjaldinu og það telst bíða Claude þar til svar kemur.

## 7. CLI

Allt sem fyrir er virkar óbreytt.

- `comment add <verk> --body ".."` stendur. Nýtt: `comment reply <aid> --body ".." [--to <cid>]` skrifar í þráð handtaks. Hún er eigin skipun því skipanir CLI taka fastan fjölda auðkenna. Skrifað af þjónustunotandanum er það svar Claude. Rofinn `--to <cid>` setur `reply_to`, auðkenni yngstu spurningarinnar sem lotan las. Þegar handtakið bíður Claude neitar skipunin án hans og prentar auðkenni ósvöruðu spurninganna. Ef yngri spurning en sú sem `--to` nefnir er í þræðinum vistar skipunin svarið og segir í úttakinu að spurning standi enn ósvöruð.
- `pull` sjálfgefið: á eftir "Svarað síðan síðast" kemur kaflinn "Spurt í handtökum" þegar einhver handtök bíða Claude, ein lína á hvert (fyrirsögn handtaks, spjald, hver spurði og hvenær, auðkenni handtaks). Lína opins handtaks sem bíður Claude ber merkið `spurt`, og handtak þar sem Claude hefur svarað ber `Claude svaraði`. Spjald sem telst bíða Claude vegna spurningar prentast undir Bíður Claude með merkinu "spurt í handtaki". Í "Svarað síðan síðast" fær lokað handtak með ósvaraða spurningu í þræðinum (`pendingAsks` ekki tómt) merkið "ósvöruð spurning í þræði" og spurningarnar prentast undir línunni.
- `pull --unanswered` prentar aðeins það sem bíður svars og ekkert annað af borðinu. Fyrst spurningar í handtökum: nafn spjalds og auðkenni, fyrirsögn handtaks og auðkenni, og hver ósvöruð spurning í heild með höfundi, tíma og auðkenni sínu (fyrir `--to`). Svo ósvarað spjall á spjöldum: nafn spjalds og auðkenni, og nýjustu skilaboðin í heild með höfundi og tíma. Þegar ekkert bíður prentar hún eina línu, `Ósvarað: ekkert.` Með `--json` skilar hún sama mengi sem `{ asks: [...], chat: [...] }`.
- `pull --for H`: handtök sem bíða Claude eru ekki í listanum. Neðst kemur "Spurt, bíður Claude (n)" með einni línu á hvert.
- `pull --brief`: sviginn hjá Claude ber allt að þrennt, hvert aðeins þegar talan er yfir núll, t.d. `Huginn: 5 bíða Claude (óunnin svör: 1, spurt: 2, ósvarað spjall: 1), 12 bíða Árna, 9 bíða Heimis`. Talan fyrir framan svigann er `mineNow` og telur því `ask` línurnar. Óunnin svör og ósvarað spjall eru utan hennar eins og óunnin svör eru í dag.
- `pull --json`: skilaboð bera `action_id` og `asks`.
- Spegillinn: í `item.md` fær opið handtak línuna `- Spurt: bíður svars Claude` þegar það á við, og undir texta þess kaflann "Spjall í handtakinu" með öllum þræðinum, ein lína á skilaboð eins og `## Spjall` prentar þau, spurning merkt `(spurning)`. `## Spjall` sleppir skilaboðum í handtökum. `saga.md` geymir þráð lokins handtaks með texta þess. `STATUS.md` er skrifað eins og `pull --all`.
- README í `cli/` fær nýju rofana.

## 8. Vefurinn

**Lesarinn** (`ActionReader`). Þráðurinn kemur neðst í lesmálið, undir útskýringu, ráðleggingu og kóða, og fyrir ofan svarsvæðið sem er fast við botninn eins og í dag.

```
Til baka                                Spurt, bíður Claude

Senda prófpóst úr Workspace hólfinu
Gera   Póstur: Workspace   Claude skrifaði 5. des.

Útskýringin í málsgreinum ...

Ráðlegging Claude
...

Spjall um handtakið
  7. des.
  Heimir 14:02    Á ég að senda úr hallo@ eða mínu eigin?    Spurning
  Claude 16:40    Úr hallo@, því ...
  Heimir 16:55    Takk
  [ Spurning eða athugasemd                               ]
  [ Spyrja Claude ]  [ Vista athugasemd ]
------------------------------------------------------------
Gert?                                      [ Gert ]  [ Fresta ]
```

- Fyrirsögn kaflans er "Spjall um handtakið". Skilaboðin eru sýnd eins og í spjalli spjaldsins (dagalína þegar dagur breytist, hver og hvenær), og spurning ber litla flís með orðinu Spurning. Kaflinn sést á opnu handtaki þótt þráðurinn sé tómur, þá aðeins textareiturinn og hnapparnir.
- Textareitur með tveimur hnöppum. **Spyrja Claude** vistar skilaboð með `asks` true. **Vista athugasemd** vistar þau með `asks` false. Báðir eru óvirkir meðan reiturinn er tómur. Hámark 4000 stafir.
- Eftir Spyrja Claude stendur undir reitnum: "Spurningin er hjá Claude. Handtakið kemur aftur á listann þinn þegar hann hefur svarað." Lesarinn er opinn áfram.
- Stikan efst sýnir "Spurt, bíður Claude" á meðan handtakið bíður Claude, í stað "Handtak 2 af 3".
- Svarsvæðið neðst er virkt allan tímann. Eigandinn getur svarað eða hakað þótt spurning sé ósvöruð, og þá fellur biðin niður af sjálfu sér.
- Lokað handtak sýnir þráðinn en hvorki reit né hnappa. "Breyta svari" opnar handtakið og þá kemur reiturinn aftur.
- Allir þátttakendur geta skrifað í þráð hvaða handtaks sem er. Spurning frá öðrum en eigandanum sendir handtakið líka til Claude.
- Hlekkurinn "Bæta athugasemd við svarið" á `yesno` handtaki stendur óbreyttur. Hann er hluti af svarinu og lokar handtakinu með því.
- Á síma er reiturinn í lesmálinu sem flettist, ekki fastur við botninn. Svarsvæðið er eitt fast.

**Handtakalínan** (á spjaldi og í Hjá þér núna). Handtak sem bíður Claude ber flísina "Spurt". Handtak þar sem Claude hefur svarað ber textann "Claude svaraði 7. des." undir fyrirsögninni.

**Hjá þér núna.** Handtök eigandans sem bíða Claude fara úr aðallistanum í nýjan samanbrotinn hóp, "Spurt, bíður Claude (n)", fyrir ofan "Frestað (n)". Smellur opnar sama lesara. Talan á hnappnum telur þau ekki. Handtak sem Claude hefur svarað kemur aftur efst í aðallistann með merkinu. Hóparnir skarast ekki: handtak sem er bæði frestað og spurt er aðeins í "Spurt, bíður Claude".

**Spjaldið.** Flipinn Spjall og punkturinn á honum líta aðeins á skilaboð án `action_id`. Flipinn Saga sýnir skilaboð í handtaki með viðbótinni "í handtaki" og fyrirsögn handtaksins. Spjald sem telst bíða Claude vegna spurningar sýnir "Bíður Claude, spurt í handtaki" í stað "Bíður Heimis" og fær tón spjalds sem bíður Claude. Pillurnar í toppstikunni breytast ekki. Ólesið á spjaldinu kviknar við svar Claude eins og við önnur skilaboð.

Engar litaðar rendur vinstra megin og engir litaðir rammar. Allir strengir fara í `en.json` og `is.json`. Íslensku strengirnir í þessum kafla standa.

## 9. Verklag lotanna (breytingar á `/huginn` skillinu í metta2_new)

**Lotustart, í báðum gerðum lotu.** Upphafslínan úr hookinu ber nú `spurt` og `ósvarað spjall` í sviganum hjá Claude. Ef annað hvort er þar keyrir lotan `huginn pull --unanswered`. Ef hvorugt er þar keyrir hún ekkert. Skriftan `osvarad-spjall.mjs` og vísanir í hana falla burt.

**Hver svarar.**

- Það sem er á spjaldi lotunnar svarar lotan sjálf.
- Allt annað fer til eins undirfulltrúa á Opus, í bakgrunni. Hann fær úttakið úr `pull --unanswered`, les `item.md` hvers spjalds sem á í hlut og það í repoinu sem svarið kallar á, skrifar svörin og skilar einni línu um hvert. Lotan segir Heimi þær línur. Almenn lota án spjalds sendir allt til hans.
- Lotulok: lotan keyrir `pull --unanswered` aftur og svarar því sem hefur bæst við á spjöldum sem hún snerti.

**Hvernig svar er skrifað.**

- `huginn comment reply <aid> --to <cid> --body "..."` fyrir spurningu í handtaki, þar sem `<cid>` er auðkenni yngstu spurningarinnar sem lotan las. `huginn comment add <id> --body "..."` fyrir spjall á spjaldi.
- Lokað handtak í "Svarað síðan síðast" með merkinu "ósvöruð spurning í þræði": lotan les spurninguna áður en hún merkir handtakið unnið. Hún skuldar ekki svar í þræðinum, en ef spurningin sýnir að eitthvað fór öðruvísi en til stóð segir hún Heimi frá því.
- Stutt, á venjulegu máli, og þannig að hægt sé að fara eftir því án þess að lesa neitt annað. Svarið byrjar á svarinu sjálfu.
- Hverri spurningu er svarað, líka þegar svarið er að Claude viti það ekki eða að ákvörðunin sé Heimis. Þá segir svarið hvað vantar. Ósvöruð spurning heldur handtakinu hjá Claude.
- Bein beiðni er framkvæmd og svarið segir í einni línu hvað var gert: frestun (`action snooze`), breyttur texti handtaks (`action set`), eða að Claude gerði verkið sjálfur og lokaði handtakinu (`action done`). Beiðni í spurningu telst beiðni frá Heimi í skilningi reglunnar um að lota fresti ekki handtaki sem hann hefur séð.
- Ef spurningin sýnir að handtakið var óskýrt lagar lotan líka texta þess með `action set`, svo næsti lesandi þurfi ekki þráðinn.
- Athugasemd (ekki spurning) er lesin sem hluti af `item.md` þegar lota vinnur á spjaldinu. Henni er ekki svarað og lota les aldrei frestun eða verk út úr henni.
- Undirfulltrúinn breytir engu utan Huginn: enginn kóði, engin migration, engin sending. Ef svarið kallar á slíkt segir hann það í svarinu og í línunni til lotunnar.

## 10. Það sem breytist ekki

- `question ask` og spurningar skyndigreiningarinnar.
- `action ack`, og "Svarað síðan síðast" að öðru leyti en merkinu um ósvaraða spurningu í kafla 7.
- Triggerarnir sem færa spjald (svar við síðasta handtaki, plan sem fer í done) og vakningartriggerarnir.
- Session start hookið sjálft í metta2_new. Það prentar `pull --brief` og fær nýja svigann af sjálfu sér.

## 11. Plön og röð

| Plan | Repo | Efni | Stærð |
|---|---|---|---|
| E1 | Huginn | Migration 0019 (dálkar, constraint, triggerar, atburður, index, `reopened_at`), tegundir, `thread.ts` og `thread.mjs`, `mineNow`, `mineSnoozed` og röðin, `itemAsked` með tóni og merki spjalds sem bíður Claude vegna spurningar, spjall spjalds síar burt skilaboð í handtökum (`chat.ts`, punkturinn á flipanum), jafnræðispróf, smoke atriði | M |
| E2 | Huginn | CLI: `comment reply` og `--to`, `pull` kaflinn og merkin, "Svarað síðan síðast" með ósvaraðri spurningu, `pull --unanswered`, `--for`, `--brief`, spegill (`item.md`, `saga.md`, `STATUS.md`), README | M |
| G | metta2_new | `/huginn` skillið (kafli 9), skriftan `osvarad-spjall.mjs` fjarlægð | S |
| F1 | Huginn | Þráðurinn í lesaranum: sýning, reitur og tveir hnappar, stikan, lokað handtak, API fall fyrir skilaboð í handtaki. Hópurinn "Spurt, bíður Claude" í Hjá þér núna. Strengir | M |
| F2 | Huginn | Merkin á handtakalínum ("Spurt", "Claude svaraði"), nýmerki á línu við ný skilaboð, skilaboð í handtaki í flipanum Saga | M |

Röðin er E1, E2, G, F1, F2. E1 og E2 breyta engu sem Heimir sér. G fer út á undan F1: þá kunna lotur að svara áður en nokkur getur spurt, og gamla skriftan, sem myndi lesa skilaboð í handtaki sem spjall spjalds, er farin. F1 ber hópinn "Spurt, bíður Claude", svo handtak sem spurt er í hverfur aldrei af skjánum hjá Heimi. Vefurinn er tvö plön því hann snertir fleiri en fimm skrár. Hvert plan er byggt í eigin Opus lotu og endar á Fable rýni.

## 12. Ákvarðanir Claude sem Heimir hefur ekki séð sérstaklega

Þessar eru mínar og má breyta:

1. Þráðurinn er í öllum þremur gerðum handtaka, ekki aðeins Gera.
2. Spurning telst hjá Claude þótt handtakið sé frestað eða spjaldið í Í bið, svo hún týnist aldrei.
3. Eigandinn getur lokað handtaki með ósvaraða spurningu. Þá fellur biðin niður og Claude sér lokunina í "Svarað síðan síðast" með þræðinum.
4. Allir þátttakendur geta skrifað í hvaða handtak sem er. Spurning frá Árna í handtaki Heimis tekur það af lista Heimis á meðan.
5. Merkið "Claude svaraði" stendur þar til eigandinn spyr aftur eða lokar handtakinu. Það hverfur ekki við lestur.
6. Handtak með nýju svari raðast efst í Hjá þér núna.
7. Spjald þar sem öll virk handtök eigandans bíða Claude sýnir "Bíður Claude, spurt í handtaki" og telur með Bíður Claude, án þess að staðan í gögnunum breytist.
8. Skilaboð í handtaki sjást ekki í flipanum Spjall á spjaldinu, aðeins í handtakinu og í Sögu.
9. Sviginn í upphafslínunni ber `spurt` og `ósvarað spjall`, og lota keyrir `pull --unanswered` aðeins þegar annað hvort er þar.
10. Claude svarar hverri spurningu, líka með "ég veit það ekki, það vantar X", svo ekkert sitji hjá honum.
11. Lota keyrir `pull --unanswered` líka í lotulokum fyrir spjöldin sem hún snerti.
12. Í fastaust virkar þráðurinn og talningin, en verklag lota þar er ekki uppfært. Spurning þar bíður þar til lota í fastaust les `item.md` spjaldsins. Ef Heimir vill sama verklag þar er það ein lína í reglum þess repos, utan þessarar umferðar.
13. Hámarkslengd skilaboða í handtaki er 4000 stafir.
14. Þegar handtak er lokað og opnað aftur kveikir gamalt svar ekki merkið "Claude svaraði". Ósvöruð spurning fellur hins vegar ekki niður: Heimir svaraði nei við því 7. desember 2026, svo hún fer aftur til Claude. Þráðurinn sést allur áfram.
15. Svar Claude nefnir spurninguna sem það svarar. Ef Heimir bætir við spurningu á meðan lota skrifar svar við þeirri fyrri stendur sú nýja ósvöruð og handtakið er áfram hjá Claude.
16. Lokað handtak með ósvaraða spurningu sýnir hana í "Svarað síðan síðast". Claude les hana en svarar ekki í þræði lokaðs handtaks.
17. Frestað handtak sem spurt er í sést í hópnum "Spurt, bíður Claude", ekki í "Frestað". Svar Claude vekur það ekki, það kemur aftur á sínum degi.
18. Engin ný pilla í toppstikunni. Spjald sem bíður Claude vegna spurningar fær aðeins tóninn og merkið.

## 13. Það sem byggjandinn ræður

- Nöfn íhluta og CSS tákna, innan mynstursins sem `ChatTab`, `ActionReader` og `MinePanel` setja. Þráðurinn má nota `chatRows` eða eigið fall með sömu úttaksgerð.
- Hvernig triggerinn í 0019 bindur `action_id` við verkefnið (samsettur lykill eins og í 0002 eða uppfletting í triggernum).
- Nákvæmt orðalag enskra strengja og línanna í `pull`. Íslensku strengirnir í kafla 8 og línurnar `Ósvarað: ekkert.` og sviginn í kafla 7 standa.
