# Huginn: hausinn og neðri stika á síma (hönnunarskjal)

Dagsetning: 2026-12-08
Staða: samþykkt af Heimi 2026-12-08, byggt (sjá docs/progress/37-haus-og-nedri-stika.md). Plan: `docs/superpowers/plans/2026-12-08-haus-og-nedri-stika.md`. Spjald í Huginn: 4184105d, verkefnið metta.
Stærð: lítil breyting í umfangi hönnunar, en ekki „small task“ í byggingu: sameiginlegt CSS, nýr component og þrjár skjástærðir að sannreyna. Eitt plan, byggt í Opus lotu.
Mockup: https://claude.ai/artifact/65LtoWFvQKi1gEmFfcSX8j (fimm rammar: núna og tillaga, tölva og sími).
Heimili skjalsins: `docs/superpowers/specs/` í Huginn repoinu. Allar slóðir hér eru í því repoi.

## 1. Tilgangur

Hausinn (`src/vinnubord/components/TopBar.tsx`) hefur vaxið plan fyrir plan og kemst ekki lengur fyrir í einni línu. Teljararnir, sem eru stöðusían og það sem mest er notað, fá afganginn af breiddinni og hverfa. Á síma er efri línan sex hnappar og verkefnanafnið klippt.

Mælt á huginn.pro 8. desember 2026 (þjónustunotandinn, 5 teljarar sem þurfa 654 px; Heimir er með 6 til 7 og þarf 760 til 870 px):

| Breidd | Pláss fyrir teljara | Annað |
|---|---|---|
| 1920 | 601 px | |
| 1536 | 217 px | |
| 1366 | 97 px | |
| 1280 | 11 px | |
| 1100 | 0 px | „Nýtt verk“ fer 27 px út af skjánum |
| 480 | 456 af 624 px | nafnið fær 89 px með ör og fyllingu, „Me…“ |
| 390 | 366 af 624 px | nafnið fær 66 px |
| 360 | 336 af 624 px | nafnið fær 36 px |

## 2. Það sem Heimir ákvað

Í samtali 8. desember 2026, eftir að hafa séð mockup:

1. Verkefnavalið fer úr hausnum og inn í notendavalmyndina (avatarinn).
2. Hrafninn þarf ekki að vera á síma.
3. Sími fær neðri stiku eins og í mockup: Listi, Hjá þér, +, Leita, Síur.

## 3. Hönnunin

### Sími (til og með 767 px)

- Efri haus er ein lína: teljararnir, sem renna til hliðar og dofna út við hægri brún, og avatarinn. Enginn hrafn, ekkert verkefnanafn, enginn hnappur annar.
- Leitarreiturinn opnast sem önnur lína í efri hausnum þegar ýtt er á Leita, eins og hann gerir í dag.
- Neðri stika, föst neðst undir borðinu, fimm hnappar með tákni og stuttum texta: Listi, Hjá þér (með fjölda), + (aðalhnappurinn, ljós), Leita, Síur (með fjölda valinna). Listi og Hjá þér sýna að þeir séu á þegar þeir eru opnir, Leita þegar leitarorð er í gildi.
- Borðið endar ofan við stikuna, svo aðdráttarhnapparnir, tilkynningin, valstikan og listinn færast upp með því. Stikan ber öryggisbilið neðst (heimalína iPhone).
- Síur og nýtt verk rísa yfir stikuna og hylja hana. Spjald verks og Hjá þér enda ofan við hana, svo stikan sést alltaf og sami hnappur lokar aftur (Heimir 8. desember 2026, eftir fyrstu prófun á símanum).
- Kassahnappurinn er áfram falinn á síma.

### Spjaldtölva (768 til 1023 px)

Óbreytt frá í dag, tvær línur með táknhnöppum, nema verkefnavalið fer og nafn verkefnisins stendur sem texti við hrafninn.

### Tölva (frá 1024 px)

- Tvær línur á öllum breiddum. Efri lína: hrafn, „Huginn“, nafn verkefnisins sem texti, leit, Pakki, Tögg, Sýn, og hægra megin Hjá þér, Kassi, Listi, Lifandi, þátttakendur, avatar og „Nýtt verk“. Neðri lína: allir teljararnir og „Hreinsa“ aftast þegar sía er á.
- Hausinn hækkar um það bil úr 64 í 117 px. Hliðarspjaldið byrjar neðar sem því nemur.
- Reglurnar sem fela texta þegar þrengir (nafnið „Huginn“ og „Lifandi“ undir 1280, þátttakendur og textinn í „Nýtt verk“ undir 1100) standa.

### Notendavalmyndin

Ný lína efst, undir nafni og netfangi: „Verkefni“ og val með verkefnunum, í sama sniði og „Nýlega breytt“ línan. Hún sést aðeins þegar notandinn er í fleiri en einu verkefni. Val fer beint á `/p/<slug>` eins og í dag.

## 4. Leiðir sem voru skoðaðar

1. Ein lína á tölvu með teljurum án texta. Sparar hæð, en litirnir einir segja of lítið og línan brotnar samt undir 1440 px. Hafnað.
2. Sími: síuhnappurinn fremst í teljaralínu og annað óbreytt. Minnsta breytingin, en nafnið fær samt aðeins 116 px og efri línan er áfram fimm hnappar. Heimir valdi neðri stikuna.
3. Sími: neðri stika (valin). Hnapparnir eru við þumalinn, efri hausinn verður ein lína og borðið fær um 50 px meira að ofan en gefur 68 px að neðan.

## 5. Ákvarðanir Claude sem Heimir getur snúið við

- Nafn verkefnisins sést sem texti við hrafninn frá 768 px. Á síma sést það aðeins í valmyndinni.
- Tvær línur á tölvu á öllum breiddum, líka á mjög breiðum skjá, svo hausinn hagi sér eins alls staðar.
- „Hreinsa“ flyst í teljaralínuna á tölvu.
- Neðri stikan tekur við á 767 px, sömu mörkum og sheetin, en ekki á 479 px. Þá hverfur líka bilið 480 til 520 px þar sem hausinn er verstur í dag.

## 6. Ekki í þessu

- Útlit teljaranna sjálfra, röð þeirra eða textar.
- Endurhönnun spjaldtölvuhaussins.
- Engin gagnagrunnsbreyting, engin breyting á CLI.

## 7. Það sem plan þarf að leysa

- `--hg-control-stack` og `--hg-safe-bottom` eru reiknuð á `:root`; á síma má öryggisbilið ekki teljast tvisvar (í stikunni og í hnöppunum á borðinu).
- `--hg-panel-top` á tölvu fylgir nýrri hæð haussins.
- `scripts/hg-shots.mjs` ýtir á hnappa í efri haus á síma (listi, síur) og þarf nýja staði.
- Nýir strengir í neðri stiku fara í `en.json` og `npm run translate`.
- Skjöl: `CLAUDE.md` (Current state, component listi) og `docs/progress/37-haus-og-nedri-stika.md`.
