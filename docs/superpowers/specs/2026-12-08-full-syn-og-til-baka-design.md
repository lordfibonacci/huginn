# Huginn: spjöld í fullri sýn á síma og til baka (hönnunarskjal)

Dagsetning: 2026-12-08
Staða: samþykkt af Heimi 2026-12-08, byggt (sjá docs/progress/38-full-syn-og-til-baka.md). Plan: `docs/superpowers/plans/2026-12-08-full-syn-og-til-baka.md`.
Spjöld í Huginn (verkefnið metta): „Huginn: spjöld á síma í fullri sýn með Loka neðst“ (50bc49be) og „Huginn: back takkinn á Android lokar forritinu“ (627c6f1d). Eitt plan nær yfir bæði.
Stærð: verkefni, ekki „small task“: sameiginleg skel allra spjalda, nýtt ástand í `BoardPage`, saga vafrans og tvö prófunarskrift. Eitt plan, byggt í Opus lotu.
Heimili skjalsins: `docs/superpowers/specs/` í Huginn repoinu. Allar slóðir hér eru í því repoi.

## 1. Tilgangur

Heimir prófaði neðri stikuna á Android síma 8. desember 2026 og bað um tvennt:

1. Spjöld á síma eiga að opnast í fullri sýn, ekki sem skúffa sem er dregin upp og niður. Lokun á að vera neðst, við þumalinn.
2. Back takkinn á Android lokar forritinu nánast alltaf. Hann á að fara til baka í því sem er opið.

Staðan í dag:

- `PanelShell` (`src/vinnubord/components/PanelShell.tsx`) er skúffa undir 768 px: þrjár stöður (lokað, hálft, fullt, `lib/sheet.ts`), handfang, og dráttur af handfangi, haus og efni spjaldsins þegar það er skrunað efst. Hún opnast full en dregst niður við minnstu hreyfingu niður á við efst í efninu.
- Huginn skrifar enga færslu í sögu vafrans. Spjald, Hjá þér, listinn, síur, nýtt verk, lesarar og valmyndir eru React ástand. Eina færslan er síðan sjálf (`/p/<slug>`), svo back fer út.
- Esc á tölvu kann þegar röðina: lesari lokast á undan spjaldi, spjald á undan lista, og síur og nýtt verk taka Esc á undan öllu.
- Á Android situr neðri stikan milli skrifreits og lyklaborðs (`interactive-widget=resizes-content` í `index.html`), og Listi, Hjá þér og Leita loka spjaldinu svo óvistaður texti tapast.

## 2. Það sem Heimir ákvað

Í samtali 8. desember 2026:

1. **Eitt skref til baka í einu.** Spjald sem er opnað úr Hjá þér, úr listanum eða úr módúl: back lokar spjaldinu og þú ert aftur þar sem þú varst. Lesari (handtak, skjal) lokast á undan spjaldinu. Næsta back fer á borðið. Sama regla fyrir Esc á tölvu.
2. **Til baka hnappur í miðri neðri stikunni.** Plúsinn í miðjunni verður að til baka hnappi á meðan eitthvað er opið. Nýtt verk er þá ekki í boði fyrr en öllu er lokað. Hnappurinn gerir það sama og back á Android.
3. **Spjaldið nær yfir efri hausinn.** Opið spjald á síma nær frá efstu brún skjásins niður að neðri stikunni.

Fyrr sama dag ákvað hann að neðri stikan sjáist alltaf undir spjaldinu. Það stendur.

## 3. Hönnunin

### 3.1 Spjald á síma er síða

Undir 768 px (sama mark og neðri stikan, `useIsMobile`):

- Spjaldið fyllir skjáinn frá efstu brún niður að neðri stikunni. Engin rúnnuð horn, enginn rammi að ofan.
- Ekkert handfang, enginn dráttur, engin hálf staða. Efnið skrunar eins og venjuleg síða, líka niður á við efst.
- Ekkert X efst. Til baka hnappurinn í stikunni lokar (3.5). Lesararnir halda „Til baka“ hnappnum í sinni efri línu, hann gerir það sama.
- Það opnast og lokast með sömu hreyfingu og hliðarspjaldið á tölvu: dofnar inn og rennur stuttan spöl frá hægri (`--hg-panel-slide`, `--hg-dur-panel`). Engin hreyfing undir `prefers-reduced-motion`.
- Þetta á við allar spjaldgerðir (verk, Hjá þér, módúll, kassi) og alla lesara (skjal, handtak, spurning), því þær deila skelinni.
- Síur og nýtt verk eru áfram skúffur sem rísa yfir stikuna, óbreyttar.

Frá 768 px er hliðarspjaldið óbreytt í útliti.

### 3.2 Það sem er opið liggur í lögum

Það sem er opið er alltaf röð af lögum, neðsta fyrst:

| Röð | Lag | Hvenær það telst lag |
|---|---|---|
| 1 | Listinn | undir 1024 px, þar sem hann hylur borðið. Á breiðari skjá er hann ekki lag og Esc lokar honum eins og í dag. |
| 2 | Hjá þér, módúll eða kassi | aðeins eitt þeirra í einu |
| 3 | Lesari í Hjá þér (handtak eða spurning) | |
| 4 | Spjald verks | eitt og sér, eða ofan á Hjá þér, lesara þess eða módúl |
| 5 | Lesari í spjaldi (skjal eða handtak) | |
| 6 | Síur | |
| 7 | Nýtt verk | |
| 8 | Valmynd (notendavalmyndin, Pakki, Tögg, Sýn) | |

Reglur:

- **Það sem opnast úr öðru leggst ofan á það.** Lína í Hjá þér, „Opna spjaldið“ í lesara þar og lína í módúlspjaldi opna spjald verks ofan á því sem fyrir var. Það sem er undir helst óbreytt og kemur aftur í sama ástandi (skrun, opnir hópar, hálfskrifað svar í lesara).
- **Lína í listanum** opnar spjald verks og lokar Hjá þér, módúl og kassa ef þau voru opin. Á síma (undir 768 px) helst listinn opinn undir spjaldinu og heldur skruni sínu, svo back af spjaldinu lendir á listanum. Á spjaldtölvu (768 til 1023 px) lokast listinn við valið eins og í dag, því hliðarspjaldið hylur hann ekki allan.
- **Smellur á borðið** (spjald, módúll, kassi) byrjar frá grunni eins og í dag: það sem var í spjaldinu víkur.
- Leitarorð, teljarasíur og valdir pakkar eru síur, ekki lög. Back hreinsar þær ekki.

### 3.3 Til baka: ein regla

Back á Android, back í vafra, strokið til baka á iPhone, Esc og til baka hnappurinn í stikunni gera öll það sama: **loka efsta laginu**. Þegar ekkert lag er opið fer back út úr forritinu eins og í dag, og Esc gerir það sama og í dag (lokar listanum á tölvu, annars ekkert).

Tvennt er óbreytt frá í dag:

- Esc í textareit fer fyrst úr reitnum. Back takkinn spyr ekki um reitinn (Android lokar lyklaborðinu sjálft á fyrsta back, án þess að Huginn frétti af því).
- Nýtt verk lokast ekki á meðan vistun stendur yfir. Back á því augnabliki gerir ekkert sýnilegt, en færsla skúffunnar er farin úr sögunni, svo annað back á meðan vistun stendur fer út. Vistun tekur eina til tvær sekúndur og þetta er látið standa.
- Ef verkið er þegar orðið til þegar skúffunni er lokað (skrá sem mistókst að hlaða upp heldur henni opinni) opnar lokunin spjald þess, eins og Esc gerir í dag, líka þegar lokað er með back. Spjaldið fær þá sína færslu við næstu snertingu (3.4).

### 3.4 Sagan í vafranum

- Hvert opið lag á eina færslu í sögu vafrans. Slóðin breytist ekki, færslan ber aðeins tölu um hve mörg lög eru opin.
- Færslan verður til um leið og lagið opnast, sem er alltaf í beinu framhaldi af snertingu notanda. Huginn bætir aldrei við færslu þegar back er ýtt: lag sem opnast eða stendur eftir í kjölfar back fær færsluna sína við næstu snertingu á skjáinn eða næsta áslátt. Ástæðan: Chrome sleppir færslum sem síða bætir við án snertingar („history manipulation intervention“), og þá færi back samt út.
- Þegar lag lokast á skjánum (hnappur, Esc, val í listanum) fer Huginn sjálfur jafn mörg skref til baka í sögunni, svo sagan og skjárinn séu alltaf jafn djúp.
- Þegar back er ýtt les Huginn töluna á færslunni sem hann lenti á og lokar efstu lögunum þar til jafnt er.
- Sagan réttir sig sjálf: eftir endurhleðslu, eftir ferð á stillingasíðuna og til baka, og eftir verkefnaskipti stendur engin færsla eftir sem ekkert lag á. Áfram hnappur vafrans opnar ekki lag aftur, hann skoppar til baka.
- Verkefnaskipti og stillingasíðan eru venjulegar síðuskiptingar eins og í dag. Innskráning og „/“ nota þegar `replace`, svo back lendir ekki á þeim.
- Gildir á öllum breiddum. Á tölvu lokar back í vafranum því sem er opið á sama hátt.

### 3.5 Neðri stikan (sími)

- Miðjan: plúsinn þegar ekkert lag er opið, annars til baka hnappur (ör til vinstri, `aria-label` „Til baka“), sama stærð og plúsinn en ekki ljós aðalhnappur. Plúsinn tekur ekki við snertingu fyrstu 400 ms eftir að ýtt var á til baka, svo tvöföld snerting sem lokar síðasta laginu opni ekki nýtt verk.
- **Hjá þér:** lýsir á meðan Hjá þér er opið, líka undir spjaldi. Ef Hjá þér er efst lokar hnappurinn því. Ef spjald liggur ofan á því lokar hnappurinn spjaldinu og lesara Hjá þér, og listinn Hjá þér sést aftur. Annars opnar hann Hjá þér og lokar öðru í spjaldinu.
- **Listi:** lokar því sem er í spjaldinu og sýnir listann, eins og í dag.
- **Leita:** lokar því sem er í spjaldinu og setur bendilinn í leitarreitinn, eins og í dag.
- **Síur:** óbreytt.

### 3.6 Lyklaborðið

Á síma felur neðri stikan sig á meðan lyklaborðið er uppi, og spjaldið nær þá alveg niður. Skrifreiturinn situr þá beint á lyklaborðinu og enginn hnappur er þar til að loka spjaldinu fyrir slysni. Stikan kemur aftur þegar lyklaborðið fer. Lesið af hæð `visualViewport`, ekki af fókus, svo hnappur sem ýtt er á (Senda) hreyfist ekki undan fingrinum.

### 3.7 Tölva og spjaldtölva

- Útlit óbreytt.
- Esc fer eitt skref: spjald sem var opnað úr Hjá þér eða módúl lokast og Hjá þér eða módúllinn sést aftur. Í dag lokast allt.
- Back í vafra lokar efsta laginu.
- Spjaldtölva (768 til 1023 px): listinn lokast þegar lína er valin, eins og í dag. Back af spjaldinu lendir þá á borðinu.

## 4. Leiðir sem voru skoðaðar

1. **Lög með einni sögufærslu á hvert lag, slóðin óbreytt.** Valin. Minnsta breytingin sem gefur rétta hegðun, og hún lokar ekki á leið 2 síðar.
2. **Slóð á hvert spjald** (`/p/metta?verk=...`). Gæfi hlekk beint á spjald, en allt ástand `BoardPage` (tíu `useState`) þyrfti að flytjast í slóðina. Stærra verk og ekki beðið um það.
3. **Ein gildrufærsla sem er endurnýjuð við hvert back.** Einfaldast í kóða, en Chrome sleppir slíkri færslu, svo back færi samt út á Android. Fellur á því.

Fyrir Loka hnappinn var líka skoðuð sér röð neðst í hverju spjaldi (kostar um 50 px og rekst á skrifreit spjallsins og svarreit handtaks) og að hafa engan hnapp (ekkert við þumalinn á iPhone). Heimir valdi miðju stikunnar.

## 5. Ákvarðanir Claude sem Heimir getur snúið við

1. Back út úr forritinu þegar ekkert er opið, eins og í dag. Engin „ýttu aftur til að hætta“ regla.
2. Back gildir á öllum breiddum, ekki aðeins á síma. Ein regla, einn kóði.
3. Esc á tölvu fer eitt skref (3.7). Kostnaður ef rangt: eitt Esc í viðbót til að loka spjaldi sem var opnað úr Hjá þér.
4. Á spjaldtölvu er val úr listanum óbreytt: listinn lokast og back af spjaldinu fer á borðið, ekki á listann (3.2).
5. Ekkert X efst á síma. „Til baka“ í efri línu lesaranna helst.
6. Neðri stikan felur sig á meðan lyklaborðið er uppi (3.6), líka þegar skrifað er í leitarreitinn.
7. Plúsinn víkur líka á meðan listinn eða valmynd er opin á síma, ekki aðeins spjald. Ein regla: eitthvað opið, þá til baka.
8. Leitarorð er ekki lag. Back hreinsar ekki leit.
9. Tilkynningin um nýtt verk (toast) sést ekki á síma á meðan spjald er opið, því spjaldið hylur borðið. Spjaldið lýsist á borðinu eins og áður.
10. Fresta og Færa á valmyndirnar í lesara handtaks (`details`) eru ekki lög. Back með slíka valmynd opna lokar lesaranum.
11. Back á Nýtt verk á meðan vistun stendur gerir ekkert, og annað back á því augnabliki fer út (3.3).
12. Plúsinn er óvirkur í 400 ms eftir til baka (3.5).

## 6. Ekki í þessu

- Slóð eða hlekkur á spjald.
- Að geyma hálfskrifaðan texta þegar spjaldi er lokað.
- Strok til að loka spjaldi.
- Breytingar á síum og nýju verki öðrum en að þau séu lög.
- Engin gagnagrunnsbreyting, engin breyting á CLI.

## 7. Það sem plan þarf að leysa

- `PanelShell` án skúffunnar: hvað verður eftir (biðin á meðan spjald rennur út, Esc, breiddin fyrir lesara).
- `lib/sheet.ts` og prófin á því hverfa. `freeRect` í `lib/geometry.ts` missir hálfu skúffuna (`sheet`), og prófin með.
- Lögin undir efsta laginu haldast uppsett en falin í skelinni.
- Hvar lögin eru skráð og hvernig sagan er samstillt: hrein rökfræði með prófum í `lib/`, eins og annað.
- React Router (`BrowserRouter`, v7.14) hlustar líka á `popstate`. Færslur Huginn mega ekki rugla hann.
- `scripts/hg-top.mjs` og `scripts/hg-shots.mjs` nota handfangið og Esc. Ný próf: spjaldið byrjar efst, miðjuhnappurinn, `page.goBack()` lokar einu lagi í einu.
- `CLAUDE.md` (Design System, Key Patterns: Touch devices, The list reads the same card model, The reader is one id), framvinduskjal.

## 8. Hvernig er sannreynt

- `npm run test`, `npm run build`.
- `npm run top:hg` og `npm run shots:hg phone` á forskoðun, með nýju prófunum.
- Chromium ýtir á back með `page.goBack()`. Það reynir ekki á reglu Chrome um færslur án snertingar, svo Heimir prófar á Android símanum sínum: opna spjald úr Hjá þér, opna handtak í því, back þrisvar (lesari, spjald, Hjá þér), fjórða back fer út. Sama á iPhone með hnappnum í stikunni.
