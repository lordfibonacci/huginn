# Huginn: bið eftir utanaðkomandi (stutt hönnunarskjal)

Dagsetning: 2026-12-07
Staða: samþykkt af Heimi 2026-12-07, í samtali við Claude (Fable) sama dag.
Spjald í Huginn: Huginn: aðeins það sem er núna (03a9bf9a), verkefnið metta.
Stærð: lítil viðbót. Tvö plön, H1 í Huginn repoinu og H2 í metta2_new.
Byggir á: `2026-12-07-nuna-og-handtok-design.md` (frestun) og `2026-12-07-spjall-i-handtaki-design.md` (plön E1 og E2 verða að vera á main, H1 breytir sömu föllum).

## 1. Tilgangur

Heimir, 7. desember 2026, um spjaldið Brynja: tilboð. Tilboðið fór út 27. nóvember, tveir tölvupóstar og símtal hafa engu skilað, og spjaldið stendur samt sem "Bíður þín". Stöðurnar í Huginn (Nýtt, Bíður, Tilbúið til byggingar, Í byggingu, Í bið, Lokið, Hætt við) lýsa leið verks í gegnum smíði. Spjald þar sem boltinn er hjá einhverjum utan Huginn á engan réttan stað: annaðhvort segir það ósatt, eða það er frestað og verður þá grátt og falið.

Heimir vill bið eftir utanaðkomandi sem sýnilega stöðu, að minnsta kosti fyrir sum spjöld. Söludálk gerir hann seinna sjálfur með kössunum á borðinu, það þarf enga smíði.

## 2. Það sem Heimir ákvað

1. Bið eftir utanaðkomandi er sýnileg staða á spjaldi.
2. Hún ber alltaf dag til að gá aftur. Þann dag kemur spjaldið aftur á lista þess sem það beið eftir áður.

## 3. Markmið, ekki-markmið, and-markmið

**Markmið:** spjald getur sagt eftir hverjum utan Huginn er beðið og til hvaða dags. Það sést á borðinu með lit, telst með "Bíða annarra", er á engum lista Hjá þér núna, og kemur aftur þann dag merkt Komið aftur.

**Ekki-markmið:** söluþrep, sölusýn eða niðurstaðan unnið eða tapað. Bið eftir utanaðkomandi á einstöku handtaki (þar er frestað handtak með ástæðu áfram leiðin). Ný staða í stöðulistanum.

**And-markmið:** ekkert má sitja á borðinu endalaust án þess að neinn sé minntur á það, þess vegna er dagurinn skylda. Venjuleg frestun má aldrei erfa nafn frá eldri bið: hver skrifun á frestun spjalds setur nafnið, eða hreinsar það.

## 4. Leiðir

1. **Frestun sem sést.** Valin. Spjaldið fær einn reit, `waits_for`, nafn þess sem beðið er eftir. Frestað spjald með nafni er litað og sýnilegt, frestað spjald án nafns er grátt eins og í dag. Dagur, vakning, Komið aftur og þögnin (engin ólesin merki) eru vélin sem er til.
2. **Ný staða í stöðulistanum.** Hafnað. Þá þarf að endursmíða talningu, liti, triggera og reglurnar um hver á næsta leik fyrir það sem frestunin gerir þegar.
3. **Frestunin óbreytt, með ástæðu.** Hafnað. Spjaldið er þá grátt og sýn Heimis felur það, sem er vandinn.

## 5. Hönnunin

**Gögn (migration 0020, aðeins viðbót).** `hg_items.waits_for` (text, null, mest 80 stafir, ekki tómt). Það hefur aðeins merkingu á meðan `snoozed_until` er seinna en í dag. Triggerinn sem hreinsar ástæðu frestunar hreinsar nafnið um leið, og reiturinn er þögull eins og frestunin. Atburðurinn `item.snoozed` ber nafnið.

**Reglan.** Frestað spjald (eftir eigin degi) með `waits_for` er í bið eftir utanaðkomandi. Þá:

- tónninn er sá sem "Bíða annarra" ber (fjólublár), ekki steinn,
- það telst í pillunni "Bíða annarra", ekki "í bið",
- merkið er `Bíður: Karen hjá Brynju, gá aftur 21. des.`,
- það er á engum lista Hjá þér núna, eins og önnur frestuð spjöld,
- þegar dagurinn kemur er það aftur venjulegt spjald hjá þeim sem það beið eftir, merkt Komið aftur, og Staða flipinn segir "Beðið var eftir Karen hjá Brynju".

Nýtt verk á spjaldinu, hreyfing á plani eða breytt staða vekur það, eins og aðra frestun.

**Vefurinn.** Á flipanum Staða, við hliðina á "Fresta spjaldi", er "Bíður utanaðkomandi". Valmyndin er sú sama með einum reit í viðbót efst, "Eftir hverjum er beðið, til dæmis Karen hjá Brynju". Dagarnir eru óvirkir þar til nafnið er skrifað. Spjald í bið sýnir merkið, ástæðuna ef hún er og "Taka upp núna".

**CLI.** `huginn item snooze <id> --until <dagur> --waits-for "Karen hjá Brynju" [--reason ".."]`. `pull` telur þessi spjöld upp í eigin hópi, "Bíður utanaðkomandi", á eftir "Bíður <X>" hópunum, líka í sjálfgefna úttakinu. `item.md` ber línuna `Bíður utanaðkomandi: Karen hjá Brynju, gá aftur 2026-12-21`.

**Verklag lotanna (H2).** Spjald þar sem ekkert er hægt að gera fyrr en einhver utan Huginn svarar fær þessa stöðu, ekki "Bíður Heimis". Lota setur hana á spjald sem hún stofnar eða þegar Heimir biður um það, og segir frá því í lotulokum. Eftir bygginguna leggur lotan fyrir Heimi númeraðan lista yfir spjöld sem í raun bíða utanaðkomandi, Brynja: tilboð fyrst.

## 6. Ákvarðanir Claude sem Heimir hefur ekki séð sérstaklega

1. Nafnið er frjáls texti, ekki listi yfir aðila.
2. Biðin er þögul eins og frestun: hún kveikir ekkert ólesið hjá hinum. Hún sést í Sögu.
3. Bið eftir utanaðkomandi er aðeins á spjaldi, ekki á handtaki.
4. Þegar dagurinn kemur stendur nafnið eftir á spjaldinu sem "Beðið var eftir ...", þar til spjaldinu er frestað aftur eða það hreyfist.

## 7. Það sem byggjandinn ræður

Nöfn íhluta og CSS tákna, og orðalag enskra strengja. Íslensku strengirnir í planinu standa.
