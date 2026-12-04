# Energy Flow Card Pro: projectstatus en changelog

> Laatst bijgewerkt: 2026-11-29 (release 1.1.0 via PR #14). Dit document is de overdrachtsbron voor volgende chats en agents. Het beschrijft wat aantoonbaar in GitHub staat. Het is **geen bewijs** dat een versie gebouwd, getest of via HACS uitgebracht is. `CHANGELOG.md` blijft de publieke release-changelog. Dit bestand houdt de werkstatus bij.

## 1. Werkafspraken

- **Lees dit bestand eerst** voordat je iets in deze repository wijzigt. Lees daarna de actuele code en de recente commits.
- **Werk dit bestand bij iedere wijziging bij**, bij voorkeur in dezelfde commit of PR. Dat geldt ook als de wijziging nog niet af is. Vermeld datum, branch, commit, versie, gewijzigde bestanden, het doel, de tests met hun resultaat en de vervolgstap.
- **Nooit iets verwijderen, resetten of overschrijven zonder voorafgaande expliciete toestemming van de gebruiker.** Dat geldt voor bestanden, features, configuratieopties, workflows, branches en historie. Bestaande YAML-configuraties van gebruikers moeten blijven werken.
- Noem niets "geslaagd" of "uitgebracht" zonder feitelijk bewijs, zoals een run-ID, tag of release.
- Dit is een **publieke** repository. Zet er geen tokens of persoonsgegevens in.
- Eerdere changelogregels blijven staan. Nieuwe regels komen bovenaan.

## 2. Basis

| Onderdeel | Waarde (gecontroleerd 2026-11-23) |
| --- | --- |
| Repository | `Joost05/energy-flow-card-pro` (publiek), default branch `main` |
| Soort | Custom Home Assistant Lovelace-kaart (TypeScript), via HACS |
| Versie in `package.json` | `1.1.0` op `main` (sinds merge PR #14, `11d19d0`) |
| Laatste GitHub-release | `v1.0.4` (2026-10-25, met asset), gecontroleerd 2026-11-29 |
| Laatste `CHANGELOG.md`-vermelding | `[1.1.0] - 2026-11-29` (1.0.1–1.0.4 aangevuld) |
| Workflows | `validate.yaml` (HACS + sinds feature-branch ook typecheck/tests/build), `release.yml`, `ha-compatibility-watch.yml` |
| Branches naast `main` | `fix-mobile-price-overlap`, `improve-diagnostics-history-option`, `feature/stats-gas-energy-dashboard` |
| Laatste commit `main` | 2026-10-25: merge van PR #9 (`improve-diagnostics-history-option`) |

## 3. Open punten

| ID | Onderwerp | Status |
| --- | --- | --- |
| EFC-01 | Branch `fix-mobile-price-overlap`: is die al in `main` opgenomen? | Afgerond: via PR #8 (merge `d5935a2`) in `main` |
| EFC-02 | Is de versie na PR #9 al uitgebracht (tag/release)? | Afgerond: release `v1.0.4` wijst naar `dd829ac` (merge PR #9), asset aanwezig |
| EFC-03 | `package.json`, banner en changelog stonden op 1.0.0 terwijl v1.0.1–v1.0.4 zijn uitgebracht | Opgelost op feature-branch (1.1.0 + changelog aangevuld) |
| EFC-04 | 1.1.0 testen in een echte Home Assistant (telefoon-app) | Open: op verzoek van de gebruiker uitgebracht vóór een test in HA; bij problemen een 1.1.1 |
| EFC-06 | Release `v1.1.0` publiceren op `main` `11d19d0` met de release notes uit de chat van 2026-11-29 (tag pushen en release aanmaken waren in de Claude-sessie niet toegestaan) | Open: door de gebruiker te doen |
| EFC-05 | Energie-dashboard-import: controleren met de echte `energy/get_prefs` van de gebruiker (vooral nieuwere `power`/`stat_rate`-velden) | Open |

## 4. Changelog (nieuwe vermeldingen bovenaan)

### 2026-12-04: `feat/history-bar` (lokaal): arc-layout: zonnenode volgt de zon, maan 's nachts

- **Gewijzigde bestanden:** `src/card/EnergyFlowCard.ts`, `src/card/styles.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`. Niet gepusht.
- **Doel:** bij `layout.mode: arc` en aanwezige `sun.sun` beweegt de PV-node overdag langs de boog (tussen zonsopgang en zonsondergang); 's nachts staat hij in het midden bovenaan met een maantje. Zonder `sun.sun` ongewijzigd. De structuur wordt stapsgewijs opnieuw opgebouwd (ca. elke 10 min, niet bij open popup, minimaal 30 s tussen twee keer), dus geen vloeiende animatie.
- **Tests:** `npm run check` in Docker: 255 geslaagd; Chromium-controle in demomodus voor dag en nacht (node op de boog, maan zichtbaar). Niet in echte HA.
- **Vervolgstap:** in echte HA controleren; eventueel vloeiende beweging.

### 2026-12-04: `feat/history-bar` (lokaal): sankey flikkert niet meer, labels altijd leesbaar

- **Gewijzigde bestanden:** `src/renderer/SankeyRenderer.ts`, `src/card/EnergyFlowCard.ts`, `PROJECT_STATUS.md`. Niet gepusht.
- **Doel:** (1) de sankey werd bij elke waardeverandering opnieuw getekend, waardoor een stilstaande muis flikkering gaf; tijdens hover wordt nu niet meer getekend en na het verlaten bijgewerkt. (2) "Andere" en andere labels werden soms door buren verborgen of overlapt; elke box krijgt nu vaste ruimte voor zijn label (twee regels, of een regel erboven), de schaal wordt zo nodig verkleind.
- **Tests:** `npm run check` in Docker: 255 geslaagd; Chromium-controle in demomodus. Niet in echte HA.

### 2026-12-04: `feat/history-bar` (lokaal): layout `live` verwijderd, sankey-hoeken

- **Gewijzigde bestanden:** `src/renderer/SankeyRenderer.ts`, `src/card/EnergyFlowCard.ts`, `src/card/styles.ts`, `src/config/CardConfig.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `tests/sankey.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`. Niet gepusht.
- **Doel:** op verzoek van de gebruiker: de `live`-weergave (zelfde als sankey, alleen donkerder) is uit de editor en de stijlen gehaald; `layout.mode: live` in bestaande YAML werkt nog en wordt als `sankey` behandeld. Balken hebben vierkante hoeken zodat de banden aansluiten; labels worden op de beschikbare breedte ingekort.
- **Tests:** `npm run check` in Docker: 255 geslaagd; Chromium-controle in demomodus. Niet in echte HA.

### 2026-12-04: `feat/history-bar` (lokaal): sankey herzien

- **Gewijzigde bestanden:** `src/renderer/SankeyRenderer.ts`, `src/card/EnergyFlowCard.ts`, `src/card/styles.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`. Niet gepusht.
- **Doel:** gebruiker vond de sankey niet mooi (labels, banden/kleuren, indeling). Nu: geen verloop meer (effen transparante banden in apparaatkleur), labels naast de balken in plaats van op de banden, hoogte volgt het aantal boxes, minimale boxhoogte.
- **Beperking:** bij erg dicht op elkaar liggende boxes in de middenkolom blijft een label weg (alleen tooltip).
- **Tests:** `npm run check` in Docker: 255 geslaagd; Chromium-controle in demomodus. Niet in echte HA.

### 2026-12-04: `feat/history-bar` (lokaal): Engelse screenshots voor de README

- **Branch:** `feat/history-bar`, niet gecommit, niet gepusht. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `README.md` (beeldverwijzingen), `docs/images/README.md`, nieuw: `docs/images/en/{hero-desktop.png,overview-mobile.jpg,hierarchy-mobile.jpg,grid-popup-phases.jpg,diagnostics-overview.jpg,diagnostics-popup.jpg,editor-mobile.jpg}`, `PROJECT_STATUS.md`.
- **Doel:** op verzoek van de gebruiker alle screenshots opnieuw, in het Engels (de oude waren deels Nederlands en het editorbeeld toonde de verouderde wizard). De oude bestanden in `docs/images/` zijn niet overschreven of verwijderd; `docs/*.md` verwijzen er nog naar.
- **Werkwijze:** bundel (IIFE) in Docker gebouwd (volumes `efc-node-modules`/`efc-npm-cache`, project read-only); opgenomen met headless Edge, aangestuurd via een eigen minimale DevTools-client (alleen Python-standaardbibliotheek, `pip install playwright` werd geweigerd en is niet gebruikt). Hoofdkaart/hiërarchie/Grid-popup in demomodus; diagnostiek en editor met een nagemaakte `hass` (ontbrekende, niet-beschikbare en verouderde sensor). `ha-icon` (MDI-lettertype van cdnjs) en `ha-entity-picker` zijn vervangen door eenvoudige stand-ins; het echte uiterlijk in Home Assistant kan afwijken.
- **Tests:** geen codewijziging; niet getest op GitHub-weergave.
- **Vervolgstap:** gebruiker bekijkt de README; eventueel `docs/*.md` op de Engelse beelden omzetten.
- **Update (2026-12-05, op verzoek): arc-beeld met zonsopkomst/ondergang en in beide GIF's.** Opnieuw gerenderd: `docs/images/layout-arc.jpg`, `layout-arc-light.jpg`, `docs/images/en/demo.gif`, `demo-light.gif`. De testpagina gebruikt nu een **nagemaakte** `sun.sun` (opkomst 06:41, ondergang 19:52) en een vaste nagebootste klok (10:30), zodat de boog tijden toont en de zon erop staat; geen echte meting en geen echte Home Assistant. Het GIF toont de boog met tijden in het arc-deel. `README.md`: onderschrift bij arc aangepast. De wens van de gebruiker om een echte screenshot uit eigen Home Assistant te gebruiken blijft mogelijk (vervangt dan deze beelden). Niet gecommit.
- **Update (2026-12-05, op verzoek van de gebruiker): oude beelden verwijderd.** Verwijderd uit `docs/images/` (alle getrackt, dus terug te halen uit de Git-historie, laatste commit met de bestanden: `0370c77`): `diagnostics-overview.jpg`, `diagnostics-popup.jpg`, `editor-mobile.jpg`, `grid-popup-phases.jpg`, `hero-desktop.png`, `hierarchy-mobile.jpg`, `overview-mobile.jpg` (deels Nederlandstalig, nergens meer in `README.md`, `docs/*.md`, `CHANGELOG.md` of `src` gebruikt; gecontroleerd met `git grep`). De Engelse versies in `docs/images/en/` blijven. `docs/images/README.md` herschreven. Gewijzigd: `docs/images/README.md`, `PROJECT_STATUS.md`. Niet gecommit.
- **Update (2026-12-05, op verzoek): lichte varianten van alle README-beelden.** Nieuw met suffix `-light`: `docs/images/banner-light.svg`, `history-bar-light.jpg`, `layout-{arc,sankey,live}-light.jpg`, `docs/images/en/{demo-light.gif,hero-desktop-light.png,phones-main-light.png,phones-diagnostics-light.png,phone-editor-light.png}`. `README.md` toont deze via 10 `<picture>`-elementen (`prefers-color-scheme: dark` → bestaand donker beeld, anders het lichte); `docs/images/README.md` bijgewerkt. Werkwijze als eerder (Docker-bundel, eigen DevTools-client, PIL), met de lichte standaardkleuren van Home Assistant als thema-variabelen in de testpagina; het toestel in de mockups houdt een donkere rand met donkere statusbalktekst. Beperkingen: het lichte thema is mijn benadering van Home Assistants standaardthema (niet vergeleken met een echte installatie); het arc-beeld toont geen zonsopkomst/ondergang; `social-preview.png` blijft donker (geen `<picture>` mogelijk). Niet in GitHub bekeken, niet gecommit.
- **Update (2026-12-05, op verzoek): kleine README-verbeteringen en docs-beelden.** `README.md`: regel "Works with", blok "Try it in 30 seconds" met demo-YAML, sectie "Already use the Energy dashboard?" (drie stappen, tekst uit de bestaande beschrijving van de import). `docs/README.md`, `docs/configuration.md`, `docs/troubleshooting.md` verwijzen nu naar de Engelse beelden in `docs/images/en/` (alle 9 verwijzingen; bestaan gecontroleerd). Oude beelden in `docs/images/` blijven staan. Niet gecommit, niet in GitHub bekeken.
- **Update (zelfde dag, op verzoek): banner.** Nieuw: `docs/images/banner.svg` (1280×360, geanimeerd: stromende lijnen en punten via SVG-animatie; eigen getekend, geen logo's van derden) en `docs/images/social-preview.png` (1280×640, voor de "Social preview" in de GitHub-repo-instellingen; **moet de gebruiker zelf uploaden**). `README.md` toont de banner in plaats van de tekstkop. Lettertype is een systeemstapel (Segoe UI/Helvetica/Roboto/Arial), dus het uiterlijk van de tekst verschilt per lezer; het PNG is met Segoe UI gerenderd. Niet in GitHub bekeken (animatie in `<img>`-SVG werkt in de meeste browsers, niet gegarandeerd).
- **Update (zelfde dag, op verzoek): telefoonmockups.** Nieuw: `docs/images/en/phones-main.png` (overzicht, hiërarchie, Grid-popup), `phones-diagnostics.png` (kaart met waarschuwingen + diagnosepopup), `phone-editor.png` (editor); `README.md` verwijst daarnaar in plaats van de losse mobiele beelden (die blijven als bestand staan). Werkwijze: volledige schermen (390×844, 2x) met dezelfde DevTools-opnamen; de kaart staat op een dashboardachtergrond met een tweede kaart eronder (sankey/live/cirkel) zodat het scherm gevuld is; het toestel (neutrale rand, eiland, statusbalk met 9:41, geen merk of logo) is met PIL getekend, transparante PNG. De tweede kaart en de diagnosegegevens komen uit een nagemaakte `hass`/demo, niet uit een echte installatie; de Grid-popup is in het scherm bijgesneden (scrollbaar in echt). Niet in GitHub bekeken.
- **Update (zelfde dag, op verzoek): geanimeerde GIF.** `docs/images/en/demo.gif` (640 px, 235 beelden, 1,6 MB, 19 s lus: flow, sankey, live, arc, daarna terugscrollen in de geschiedenis). Bovenaan `README.md` in plaats van het statische hoofdbeeld; `hero-desktop.png` staat nu in de galerij onder "Desktop overview". Opname: dezelfde Docker-bundel en eigen DevTools-client als hierboven, losse JPEG-beelden met gedeeld palet (160-200 kleuren) tot GIF samengevoegd. Voor de boog is in de testpagina een nagemaakte `sun.sun` gebruikt (zonsopkomst/ondergang zijn dus niet echt); kaarthoogte vast op 640 px zodat de lay-outs niet springen; na elke lay-outwissel is de demogeschiedenis opnieuw geladen (testpagina). Niet in GitHub bekeken.
- **Update (zelfde dag, op verzoek):** de galerij en de nieuwe layout-beelden in `README.md` staan nu in inklapbare `<details>`-blokken (eerste, "Mobile overview", staat open). Alleen opmaak; geen beeld of tekst verwijderd. GitHub-weergave niet gecontroleerd.

### 2026-12-03: `feat/history-bar` (lokaal): README opnieuw vormgegeven

- **Branch:** `feat/history-bar` (basis `9425250`), niet gecommit, niet gepusht. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `README.md`, `PROJECT_STATUS.md`.
- **Doel:** op verzoek van de gebruiker een aantrekkelijkere README: kop met badges en navigatie, kenmerken in twee kolommen, galerij met alle 7 bestaande screenshots uit `docs/images/` (geen nieuwe of nagemaakte beelden), layout-tabel met de nieuwe modi `arc`/`sankey`/`live`, voorbeeld voor `history_bar`, detailsecties ingeklapt (`<details>`). Alle eerdere inhoud blijft behouden; niets verwijderd. Opties gecontroleerd tegen `src/config/CardConfig.ts` en `src/helpers/historyBar.ts`.
- **Beperkingen:** er zijn nog geen screenshots van de nieuwe layouts en de nieuwe geschiedenisbalk; de README beschrijft ze alleen in tekst. De releasebadge verwijst naar `Joost05/energy-flow-card-pro` (HACS-bron).
- **Tests:** geen codewijziging; weergave niet in GitHub gecontroleerd.
- **Vervolgstap:** gebruiker bekijkt de README; eventueel screenshots van arc/sankey/live en de geschiedenisbalk toevoegen.
- **Update (zelfde dag, op verzoek):** vier nieuwe screenshots in `docs/images/`: `layout-sankey.jpg`, `layout-live.jpg`, `layout-arc.jpg`, `history-bar.jpg`; `docs/images/README.md` en `README.md` verwijzen ernaar. Werkwijze: bundel (IIFE) gebouwd in Docker (`node:22`, volumes `efc-node-modules`/`efc-npm-cache`, project read-only, uitvoer buiten de repo), opgenomen met headless Edge op een testpagina in demomodus (donker thema, 2x). Beperkingen: demomodus zonder `sun.sun`, dus de boog toont geen zonsopkomst/ondergang en lijkt sterk op de flow-layout; de testpagina vervangt Home Assistant (eigen CSS-variabelen), dus kleuren kunnen afwijken van een echte installatie. Geen tests uitgevoerd (geen codewijziging).

### 2026-12-02: `feat/history-bar` (lokaal): drie nieuwe layouts (arc, sankey, live)

- **Branch:** `feat/history-bar`, niet gepusht. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/renderer/SankeyRenderer.ts` (nieuw), `tests/sankey.test.ts` (nieuw), `src/card/EnergyFlowCard.ts`, `src/card/styles.ts`, `src/config/CardConfig.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** op verzoek van de gebruiker `layout.mode: arc | sankey | live`. `arc` hergebruikt de flow-layout met een gestippelde zonneboog; `sankey` en `live` tekenen banden uit dezelfde stromen (`computeFlows`) en nodes. Bestaande waarden (`flow`, `circle`, `straight`) en YAML blijven ongewijzigd.
- **Beperkingen:** `live` is horizontaal (niet de verticale variant uit het mockup); in sankey-weergave geen hiërarchie-focus op mobiel; kleine apparaten worden samengevoegd.
- **Tests:** `npm run check` in Docker: 255 geslaagd, 0 mislukt. Chromium-controle in demomodus: alle drie tekenen (12 boxes/11 banden, boog met tijden). Niet getest in echte HA.
- **Vervolgstap:** gebruiker test in HA.

### 2026-12-02: `feat/history-bar` (lokaal): geschiedenis sneller laden

- **Branch:** `feat/history-bar`, niet gepusht. **Gewijzigde bestanden:** `src/helpers/historyHelper.ts`, `src/card/EnergyFlowCard.ts`, `tests/history.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** gebruiker meldt dat de balk pas na ca. 2 minuten verschijnt (stijl minimal, 24 u). Oorzaak (aanname, niet in echte HA gemeten): één grote REST-aanvraag op de volledige state-historie. Nu eerst `recorder/statistics_during_period` (5-minutengemiddelden tot 48 u, daarna uurgemiddelden), alleen sensoren zonder statistiek gebruiken de oude aanvraag; bij een fout valt alles terug op de oude weg.
- **Tests:** `npm run check` in Docker: 250 geslaagd, 0 mislukt. Snelheid in echte HA nog niet gemeten.
- **Vervolgstap:** gebruiker test in HA.

### 2026-12-02: `feat/history-bar` (lokaal, niet gepusht): nieuwe geschiedenisbalk

- **Branch:** `feat/history-bar` (vanaf `custom`). Geen PR, niet gepusht. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/helpers/historyBar.ts` (nieuw), `tests/historyBar.test.ts` (nieuw), `src/config/CardConfig.ts`, `src/card/EnergyFlowCard.ts`, `src/card/styles.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** vaste hoogte (geen sprong tijdens laden), vlakgrafiek met gebeurtenissen, datum/tijd-kiezer, afspeelknop met snelheid, serie-keuze; nieuwe optie `history_bar` (`series`, `events`, `seconds_per_hour`), `show_history_bar` blijft werken. Editor: paneel "Verlaufsleiste".
- **Beperkingen:** geschiedenis is 24 uur met 15-minutenstappen (afspelen springt per bucket); batterij-gebeurtenissen vragen `soc_entity`; "hoge last" vraagt `home_warning_power`; sensor-uitval als gebeurtenis is niet gebouwd; `dist/` niet opnieuw gebouwd.
- **Tests:** `npm run check` in Docker: 247 tests geslaagd, 0 mislukt. Chromium-controle met demomodus: gelijke hoogte voor/na data (127 px), 11 gebeurtenissen, afspelen, snelheid, kiezer, sprong naar gebeurtenis, Live. Niet getest in echt Home Assistant.
- **Update (zelfde dag, op feedback):** opties `history_bar.style` (`full`/`compact`/`minimal`), `height` en `hours` (tot 168; ook voor popup-grafieken, label "Letzte N Stunden"); eigen datumkiezer (dagknoppen, tijdschuif, gebeurtenis-sprongen) in plaats van `datetime-local`; editorvelden voor stijl, hoogte en periode. Tests: 248 geslaagd; Chromium-controle voor 168 uur, compact en minimal. Sessiecache-sleutel bevat nu het aantal uren.
- **Vervolgstap:** gebruiker test in HA; daarna beslissen over push.

### 2026-12-02: `feat/editor-ha-style` gepusht en branch `custom` aangemaakt

- **Branches:** `feat/editor-ha-style` naar `oxynatOr/energy-flow-card-pro` gepusht, op verzoek van de gebruiker. `custom` is lokaal aangemaakt vanaf deze branch (eigen versie; `main` blijft een kopie van upstream). Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Doel:** de aanduiding "niet gepusht" bij de editor-vermeldingen van vandaag is hiermee achterhaald.
- **Tests:** geen codewijziging; `npm run check` op de laatste codecommit: 238 geslaagd / 0 mislukt.
- **Vervolgstap:** PR-branches blijven gebaseerd op upstream `main`, nooit op `custom`.

### 2026-12-02: editor-tab Algemeen met panelen

- **Branch:** `feat/editor-ha-style`, niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** panelen Huis, Bewaking (met de actuele waarde in de kop) en Energiedashboard; demo-modus als schakelaar. YAML-formaat ongewijzigd.
- **Tests:** `npm run check` in Docker: 238 geslaagd / 0 mislukt. Uiterlijk gecontroleerd in headless Chromium; nog niet in een echte Home Assistant.

### 2026-12-02: editor-tabs Verbindingen, Prijzen en Weergave vernieuwd

- **Branch:** `feat/editor-ha-style`, niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** Home als eerste bronkaart met chips; nieuwe verbinding via "+ bron" en "+ doel" (geen Van/Naar-formulier). Prijzen met modusschakelaar, twee tegels met schakelaar "in koptekst", valuta en ingeklapte CO2-sensor. Weergave met lay-outtegels en panelen (Grootte, Animatie, Weergave, Kleuren), schakelaars in plaats van checkboxen. De eigen voorbeeldkaart onderaan is verwijderd: Home Assistant toont zelf een voorbeeld; configuratiefouten worden nog steeds gemeld. YAML-formaat ongewijzigd.
- **Tests:** `npm run check` in Docker: 238 geslaagd / 0 mislukt. Bediening (bron/doel toevoegen, Home-chips, prijsschakelaar, modus, lay-out, animatie) gecontroleerd in headless Chromium met vervangende icoon en entity-picker; nog niet in een echte Home Assistant.
- **Vervolgstap:** gebruiker test in Home Assistant; controleren of de voorbeeldkaart van Home Assistant ook in smalle vensters onder de editor verschijnt.

### 2026-12-02: verbindingen en groepen in de editor als kaarten met chips

- **Branch:** `feat/editor-ha-style`, niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** "Andere verbindingen" per bronapparaat in een kaart met doelen als chips (verwijderen met het kruisje, toevoegen met "+ doel"); groepen met leden als chips, schakelaar Totaal/Apart en "+ apparaat" in plaats van een lange checkboxlijst. YAML-formaat ongewijzigd; de bestaande validatieregels voor groepen blijven gelden.
- **Tests:** `npm run check` in Docker: 238 geslaagd / 0 mislukt. Verwijderen, toevoegen en omschakelen gecontroleerd in headless Chromium (vervangend icoon en entity-picker); nog niet in een echte Home Assistant.

### 2026-12-02: apparatenlijst in de editor als gegroepeerde kaarten

- **Branch:** `feat/editor-ha-style`, niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/editorConfig.ts` (`powerWatts`, `formatSumPower`), `tests/editorFields.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** per categorie een kaart met icoon, aantal en totaal vermogen (alleen bovenliggende apparaten, kinderen zitten al in de waarde van hun ouder); per regel icoon, naam, entiteit, live waarde met balkje en chevron. De knop "Apparaat toevoegen" staat onder de lijst.
- **Tests:** `npm run check` in Docker: 238 geslaagd / 0 mislukt. Uiterlijk gecontroleerd in headless Chromium met vervangende icoon en entity-picker; nog niet in een echte Home Assistant.

### 2026-12-02: uitleg "Home wordt automatisch toegevoegd" achter infoknop

- **Branch:** `feat/editor-ha-style`, niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** de uitleg staat alleen bij een lege lijst; daarna schakelt een i-knop naast het zoekveld de tekst (ook als `title`). Teksten en vertalingen ongewijzigd.
- **Tests:** `npm run check` in Docker: 237 geslaagd / 0 mislukt. Knop gecontroleerd in headless Chromium; nog niet in een echte Home Assistant.

### 2026-12-02: categoriefilter in de apparatenlijst van de editor

- **Branch:** `feat/editor-ha-style`, niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** chips (Alles, Net, Batterij, Opwekkers, Verbruikers, met aantallen) boven de lijst tonen één categorie tegelijk; zoeken blijft combineerbaar. Een filter voor een lege categorie valt terug op "Alles".
- **Tests:** `npm run check` in Docker: 237 geslaagd / 0 mislukt. Klik op een chip gecontroleerd in headless Chromium; nog niet in een echte Home Assistant.

### 2026-12-02: editor in Home Assistant-stijl (prototype)

- **Branch:** `feat/editor-ha-style` (van `feat/editor-overview`), niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Doel:** apparaatformulier in inklapbare panelen met icoon en chevron, zoals de eigen kaarteditors van Home Assistant (Meetwaarden, Weergave, Opties, Extra entiteiten in de popup). Gewone `<details>`-elementen, dus geen afhankelijkheid van interne HA-componenten. YAML-formaat ongewijzigd.
- **Tests:** `npm run check` in Docker: 237 geslaagd / 0 mislukt. Uiterlijk gecontroleerd in headless Chromium (met vervangende entity-picker en icoon); nog niet in een echte Home Assistant.
- **Vervolgstap:** gebruiker test in Home Assistant; daarna eventueel een eigen PR.

### 2026-12-01: bijgewerkte PR-branches naar de fork gepusht

- **Branches:** `pr/2-display-fixes`, `pr/7-editor`, `pr/8-layout-header` (en deze regel op `feat/editor-overview`) naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Doel:** de aanduiding "nog niet gepusht" op die PR-branches is hiermee achterhaald.
- **Tests:** geen codewijziging; `npm run check` per branch: 196, 221 en 227 tests / 0 mislukt.

### 2026-12-01: aanklapbare groepen naar de fork gepusht

- **Branch:** `feat/editor-overview` naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Tests:** geen codewijziging; laatste `npm run check` 237 tests / 0 mislukt. Het openklappen van groepen is niet in Home Assistant bevestigd.

### 2026-12-01: groepen openklappen

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker een gegroepeerde node (bijv. alle PV) openen om de leden te zien; alleen waar onderliggende apparaten al geopend kunnen worden (smalle kaart of `focus_hierarchy`). Een tweede klik opent de popup.
- **Bestanden:** `tests/groupFocus.test.ts` (nieuw), `src/helpers/{groupHelper,mobileFocusHelper,flowHelper}.ts`, `src/card/EnergyFlowCard.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker. **Niet** in Home Assistant getest.

### 2026-12-01: prijsbeschrijving en -keuze naar de fork gepusht

- **Branch:** `feat/editor-overview` naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Tests:** geen codewijziging; laatste `npm run check` 234 tests / 0 mislukt. Prijsbeschrijving en -keuze niet in Home Assistant bevestigd.

### 2026-12-01: prijzen in de kop optioneel

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker import- en exportprijs in de kop elk uit te zetten; standaard aan.
- **Bestanden:** `tests/priceHeader.test.ts` (nieuw), `src/config/CardConfig.ts`, `src/card/{EnergyFlowCard,styles}.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker. **Niet** in een browser of Home Assistant bekeken.

### 2026-12-01: prijsvelden in de kopregel duidelijker

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker de velden als prijs benoemen, niet als kosten.
- **Bestanden:** `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker. **Niet** in Home Assistant getest.

### 2026-12-01: popup-herstel naar de fork gepusht

- **Branch:** `feat/editor-overview` naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Tests:** geen codewijziging; laatste `npm run check` 233 tests / 0 mislukt. Het popup-herstel is nog niet in Home Assistant bevestigd.

### 2026-12-01: popup zonder verspringen en verloren klikken

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Oorzaak:** de popup werd bij elke nieuwe meetwaarde opnieuw opgebouwd, ook terwijl een knop ingedrukt was; tijdens het laden vervingen de statistiekregels door één regel.
- **Bestanden:** `src/renderer/PopupRenderer.ts`, `src/card/EnergyFlowCard.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker; nagebootst in headless Chromium. **Niet** in Home Assistant getest.

### 2026-12-01: focus_hierarchy en kopregel naar de fork gepusht

- **Branch:** `feat/editor-overview` naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Doel:** de aanduidingen "alleen lokaal" hieronder zijn voor deze branch achterhaald.
- **Tests:** geen codewijziging; laatste `npm run check` 233 tests / 0 mislukt. De gebruiker heeft de kopregel in Home Assistant gezien; de aanpassing van de padgrootte nog niet bevestigd.

### 2026-12-01: pad in de kopregel in één lettergrootte

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker het eerste deel van het pad even groot als de naam; alleen kleur en gewicht verschillen.
- **Bestanden:** `src/card/styles.ts`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker. **Niet** in Home Assistant getest.

### 2026-12-01: gemeenschappelijke, meeschalende kopregel

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker titel, terugknop/pad en prijzen op één regel, tekstgrootte volgens de kaartbreedte (container queries) tussen vaste grenzen.
- **Bestanden:** `src/card/{EnergyFlowCard,styles}.ts`, `src/helpers/cardSize.ts`, `tests/cardSize.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Zichtbaar anders:** de prijzen liggen niet meer over de grafiek; een kaart met prijzen zonder titel krijgt een kopregel. De regels voor de oude zwevende prijs- en navigatieblokken zijn vervangen.
- **Tests:** `npm run check` in Docker; bekeken in headless Chromium. **Niet** in Home Assistant getest.

### 2026-11-30: `focus_hierarchy` voor brede kaarten

- **Branch:** `feat/editor-overview`, alleen lokaal (nog niet gepusht, niet in `pr/7-editor`). **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker onderliggende apparaten ook op brede kaarten inklappen; standaard uit.
- **Bestanden:** `tests/focusHierarchy.test.ts` (nieuw), `src/config/CardConfig.ts`, `src/card/EnergyFlowCard.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker. **Niet** in Home Assistant getest.

### 2026-11-30: alle branches als back-up naar de fork gepusht

- **Branches:** `feat/card-size`, `feat/editor-overview` (met deze regel), `pr/2-display-fixes`, `pr/4-card-size`, `pr/5-stale-warnings`, `pr/6-battery`, `pr/7-editor` naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. `fix/review-findings` en `feat/i18n-de` stonden er al. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Doel:** back-up. De aanduidingen "alleen lokaal" in eerdere vermeldingen (ook op de andere branches) zijn hiermee achterhaald.
- **Tests:** geen codewijziging sinds de vorige vermelding.
- **Vervolgstap:** testen in Home Assistant; PR's pas openen als de gebruiker dat vraagt.

### 2026-11-30: ontbrekende velden in de editor

- **Branch:** `feat/editor-overview`, alleen lokaal (nog niet in `pr/7-editor`). **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** `title`, `power_format`, `animation_speed`, `max_power`, `entities`, `mode_icons` instelbaar; CHF in de valutakeuze (een andere valuta uit YAML blijft behouden). YAML-sleutels ongewijzigd.
- **Bestanden:** `tests/editorFields.test.ts` (nieuw), `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/editorConfig.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker; **niet** in Home Assistant getest.

### 2026-11-30: animatie instelbaar in de editor

- **Branch:** `feat/editor-overview`, alleen lokaal (nog niet overgenomen in `pr/7-editor`). **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** aankruisvak voor `animation` op het tabblad Weergave.
- **Bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` in Docker. **Niet** in Home Assistant getest.

### 2026-11-30: veld "Productie" in de editor verduidelijkt

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** `production_entity` in de editor benoemen als tweede vermogenssensor met uitleg. YAML-sleutel en popup ongewijzigd.
- **Bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` geslaagd. **Niet** in Home Assistant getest.

### 2026-11-30: eenheden en batterijuitleg in de editor

- **Branch:** `feat/editor-overview`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** V en A achter spannings- en stroomvelden; uitleg over één gecombineerde of twee losse vermogenssensoren.
- **Bestanden:** `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/editorConfig.ts`, `src/i18n/{en,nl,de}.ts`, `tests/editorOverview.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` geslaagd. **Niet** in Home Assistant getest.

### 2026-11-30: overzichtelijkere editor

- **Branch:** `feat/editor-overview` (bovenop `feat/card-size` `d45bdf4`), alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker: tabbladen in plaats van de wizard, apparaten ingeklapt per soort met zoekveld, en geen dubbele voeding meer voor een verbruiker.
- **Bestanden:** `tests/editorOverview.test.ts` (nieuw), `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/editorConfig.ts`, `src/i18n/{en,nl,de}.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Verwijderd (hoort bij de goedgekeurde ombouw):** de knoppen Volgende/Terug en de sleutels `ed_next`, `ed_back`, `ed_step_preview`. YAML-configuratie ongewijzigd.
- **Tests/build (Docker):** `npm run check` geslaagd, 229 tests / 0 mislukt; tabbladen, zoeken, toevoegen en verbinden bediend in headless Chromium met een namaak-entiteitkiezer. **Niet** in Home Assistant getest.
- **Vervolgstap:** in Home Assistant controleren.

### 2026-11-30: `min_soc_entity` voor de batterij

- **Branch:** `feat/card-size`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** de ondergrens voor "tijd tot leeg" uit Home Assistant lezen; valt terug op `min_soc` en daarna 0.
- **Bestanden:** `tests/minSoc.test.ts` (nieuw), `src/models/Node.ts`, `src/helpers/flowHelper.ts`, `src/i18n/{en,nl,de}.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` geslaagd. **Niet** in Home Assistant getest.

### 2026-11-30: batterijmodus als badge

- **Branch:** `feat/card-size`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker de modus als pictogram in plaats van tekst; optie `mode_icons` per toestand.
- **Bestanden:** `tests/modeBadge.test.ts` (nieuw), `src/helpers/entityState.ts`, `src/models/Node.ts`, `src/config/CardConfig.ts`, `src/card/{EnergyFlowCard,styles}.ts`, `src/renderer/NodeRenderer.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` geslaagd; badge bekeken in headless Chromium zonder Home Assistant-pictogrammen. **Niet** in Home Assistant getest.

### 2026-11-30: namen binnen de ring

- **Branch:** `feat/card-size`, alleen lokaal. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** namen in de cirkel inkorten op geschatte breedte in plaats van op 11 tekens.
- **Bestanden:** `src/helpers/textFit.ts`, `tests/textFit.test.ts` (nieuw), `src/renderer/NodeRenderer.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests:** `npm run check` geslaagd; breedtes gemeten in headless Chromium. **Niet** in Home Assistant getest.

### 2026-11-30: minder valse sensorwaarschuwingen, batterijmodus

- **Branch:** `feat/card-size`, alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** geen "niet bijgewerkt" bij een constante 0 of bij zon na zonsondergang (`sun.sun`); optie `stale_minutes` (standaard 15, 0 = uit); optionele `mode_entity` voor de batterij.
- **Nieuwe bestanden:** `src/helpers/entityState.ts`, `tests/staleMode.test.ts`.
- **Gewijzigde bestanden:** `src/helpers/diagnosticsHelper.ts`, `src/config/CardConfig.ts`, `src/models/Node.ts`, `src/types/hass.ts`, `src/card/EnergyFlowCard.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Behoudscontrole:** nieuwe opties zijn optioneel. `unavailable` en `unknown` worden nog steeds gemeld, ook 's nachts.
- **Tests/build (Docker):** `npm run check` geslaagd, 218 tests / 0 mislukt; modus en meldingen bekeken in headless Chromium; **niet** in Home Assistant getest.
- **Vervolgstap:** in Home Assistant controleren.

### 2026-11-30: omgebroken rijen verspringen

- **Branch:** `feat/card-size`, alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** de lijn naar een apparaat op een lagere rij liep achter het apparaat erboven en leek daardoor een onderverbruiker. Rijen verspringen nu; maximaal drie rijen (voorheen maximaal vijf per rij zonder rijlimiet). Backup-apparaten in rijen van drie zijn niet aangepast.
- **Gewijzigde bestanden:** `src/layout/AutoLayout.ts`, `tests/layout.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests/build (Docker):** `npm run check` geslaagd, 214 tests / 0 mislukt; resultaat bekeken in headless Chromium met testwaarden. **Niet** in Home Assistant getest.
- **Vervolgstap:** in Home Assistant controleren.

### 2026-11-30: rustiger gedeelde verbindingslijnen

- **Branch:** `feat/card-size`, alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker de gedeelde lijn opschonen: dekkende tinten, actieve verbindingen bovenop, pijl bij het apparaat, één gedeelde lijn per bovenliggend knooppunt. Geldt voor `flow` en `straight`.
- **Gewijzigde bestanden:** `src/renderer/ConnectionRenderer.ts`, `src/card/{EnergyFlowCard,styles}.ts`, `tests/layout.test.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests/build (Docker):** `npm run check` geslaagd, 210 tests / 0 mislukt; voor/na vergeleken in headless Chromium met testwaarden. **Niet** in Home Assistant getest.
- **Vervolgstap:** in Home Assistant controleren.

### 2026-11-29: automatisch schalen (`auto_size`)

- **Branch:** `feat/card-size`, alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker de grafiek met de beschikbare ruimte laten meegroeien, instelbaar in de editor. Standaard uit.
- **Gewijzigde bestanden:** `src/helpers/cardSize.ts`, `src/config/CardConfig.ts`, `src/card/EnergyFlowCard.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `tests/cardSize.test.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Tests/build (Docker):** `npm run check` geslaagd, 206 tests / 0 mislukt; afmetingen gemeten in headless Chromium met demodata. **Niet** in Home Assistant getest.
- **Vervolgstap:** in Home Assistant (paneelweergave) controleren.

### 2026-11-29: instelbare breedte en hoogte

- **Branch:** `feat/card-size` (bovenop `feat/i18n-de`), alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** optionele `width` (px, %) en `height` (px, vh; minimaal 300px); de kaart vult een vaste containerhoogte.
- **Nieuwe bestanden:** `src/helpers/cardSize.ts`, `tests/cardSize.test.ts`.
- **Gewijzigde bestanden:** `src/config/CardConfig.ts`, `src/card/{EnergyFlowCard,styles}.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/i18n/{en,nl,de}.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Behoudscontrole:** zonder `width`/`height` bij automatische containerhoogte dezelfde afmetingen als voorheen (gemeten in headless Chromium bij 420, 900 en 1400px). Zichtbaar anders: in een container met vaste hoogte schaalt de grafiek nu mee in plaats van erbuiten te lopen. `dist/` niet opnieuw gebouwd.
- **Tests/build (Docker):** `npm run check` geslaagd, 205 tests / 0 mislukt. Afmetingen gemeten in headless Chromium met demodata. Editorvelden (invoeren, wissen, ongeldige waarde) in headless Chromium bediend. **Niet** in Home Assistant getest.
- **Vervolgstap:** in Home Assistant testen (masonry, secties, paneel, mobiel).

### 2026-11-29: Engelse commentaren naar de fork gepusht

- **Branches:** `fix/review-findings` (`ab52a3c`) en `feat/i18n-de` (`dd347e4` plus deze statusregel) in `oxynatOr/energy-flow-card-pro`. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Doel:** vastleggen dat de commits uit de vermelding hieronder gepusht zijn. Op verzoek van de gebruiker nog geen PR geopend.
- **Tests:** geen codewijziging sinds de vorige vermelding.
- **Vervolgstap:** PR's naar `Joost05/energy-flow-card-pro` openen zodra de gebruiker dat vraagt.

### 2026-11-29: nieuwe codecommentaren in het Engels

- **Branches:** `fix/review-findings` (`ab52a3c`), samengevoegd in `feat/i18n-de` (`d9b4668`, `cf0c442`). Lokaal, nog niet gepusht. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** op verzoek van de gebruiker de in deze branches toegevoegde commentaren in het Engels; bestaande Nederlandse commentaren zijn niet vertaald. Geen gedragswijziging.
- **Gewijzigde bestanden:** `src/card/EnergyFlowCard.ts`, `src/config/CardConfig.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/{editorConfig,energyStatsHelper,statisticsHelper,i18n,stateHelper}.ts`, `src/i18n/en.ts`, `tests/{review,config}.test.ts`, `PROJECT_STATUS.md`.
- **Tests/build (Docker `node:22`):** `npm run check` geslaagd; 195 tests op de fixbranch, 201 op de i18n-branch, 0 mislukt.
- **Vervolgstap:** branches opnieuw pushen en daarna de PR's openen.

### 2026-11-29: branches naar de fork gepusht

- **Branches:** `fix/review-findings` (`2ace161`) en `feat/i18n-de` (`79ea7ac` plus deze statusregel) naar `oxynatOr/energy-flow-card-pro`, op verzoek van de gebruiker. Geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Gewijzigde bestanden:** `PROJECT_STATUS.md`.
- **Doel:** publicatie in de fork vastleggen; dit vervangt de aanduiding "alleen lokaal" in de vermeldingen hieronder.
- **Tests:** testbuild van `79ea7ac` (Docker `node:22`): `npm run check` geslaagd, 201 tests / 0 mislukt. De gebruiker meldt dat deze build in Home Assistant draait. Editor, groepen, statistieken, diagnose en Duitse tekstlengtes zijn nog niet bevestigd.
- **Vervolgstap:** die punten in Home Assistant nalopen, daarna eventueel een PR naar `Joost05/energy-flow-card-pro` (let op mogelijke conflicten met open PR #16 in dit bestand).

### 2026-11-29: meertaligheid, Duits toegevoegd

- **Branch:** `feat/i18n-de` (bovenop `fix/review-findings`), alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** één bestand per taal (EN, NL, DE), vaste teksten en configuratiefouten vertalen, decimaalteken volgens de taal.
- **Nieuwe bestanden:** `src/i18n/{en,nl,de}.ts`.
- **Gewijzigde bestanden:** `src/helpers/{i18n,stateHelper,energyPrefsHelper}.ts`, `src/config/CardConfig.ts`, `src/card/EnergyFlowCard.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/renderer/{NodeRenderer,PopupRenderer}.ts`, `src/index.ts`, `tests/{i18n,config}.test.ts`, `README.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Behoudscontrole:** YAML-sleutels en type-aliassen ongewijzigd. Demo-nodes houden dezelfde id's; demo met eigen `connections` of `groups` houdt de Nederlandse namen. Zichtbaar anders: demonamen en foutmeldingen volgen de taal (Engels als onbekend). `dist/` niet opnieuw gebouwd.
- **Tests/build (Docker `node:22`):** `npm run check` geslaagd, 201 tests / 0 mislukt, build 183,9 kB. **Niet** visueel in een browser en **niet** in Home Assistant getest. Duitse teksten niet door een tweede persoon nagelezen.
- **Vervolgstap:** in Home Assistant met Duitse taal controleren (tekstlengtes), daarna eventueel pushen en een PR openen.

### 2026-11-29: codereview – fouten hersteld

- **Branch:** `fix/review-findings` (vanaf `main` `3245319`), alleen lokaal: niet gepusht, geen PR. **Versie:** 1.1.0 (niet verhoogd).
- **Doel:** fouten uit een codereview herstellen: dubbele Wh/MWh-omrekening in statistieken, kleine tellerdaling als reset, editor (apparaat verwijderen/hernoemen, lege groep), taal van vaste teksten, wijzigen van de invoerconfiguratie, verouderde antwoorden na `setConfig`.
- **Nieuwe bestanden:** `src/helpers/editorConfig.ts`, `tests/review.test.ts`.
- **Gewijzigde bestanden:** `src/card/EnergyFlowCard.ts`, `src/config/CardConfig.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/{energyStatsHelper,pricingHelper,statisticsHelper}.ts`, `CHANGELOG.md`, `PROJECT_STATUS.md`.
- **Behoudscontrole:** niets verwijderd; bestaande YAML werkt ongewijzigd. `dist/` niet opnieuw gebouwd.
- **Tests/build (Docker `node:22`):** `npm run check` geslaagd, 195 tests / 0 mislukt. Vóór de fix faalden 4 van de nieuwe tests. De taal- en race-fix hebben geen eigen test. **Niet** getest in Home Assistant.
- **Nog open (alleen gemeld):** "sensor niet bijgewerkt" gebruikt `last_updated` (mogelijk valse meldingen); oude `dist/energy-flow-card.js`; vaste assignee in `ha-compatibility-watch.yml`; niet-gepinde `hacs/action@main`.
- **Vervolgstap:** reviewen, in Home Assistant testen, daarna eventueel pushen en een PR openen.

### 2026-11-29: release 1.1.0 voorbereid

- **Branch:** `feature/stats-gas-energy-dashboard` → `main` via PR #14. **Versie:** 1.1.0.
- **Gewijzigde bestanden:** `CHANGELOG.md` (`[1.1.0] - Unreleased` → `[1.1.0] - 2026-11-29`), `PROJECT_STATUS.md`.
- **Doel:** op verzoek van de gebruiker mergen, `v1.1.0` taggen en de GitHub-release publiceren met handgeschreven release notes voor HACS. Nog niet getest in een echte Home Assistant (zie EFC-04/EFC-05).
- **Tests/build:** geen codewijziging; CI op `dce7bc8` geslaagd (runs 46282401110, 46282407733).
- **Resultaat:** PR #14 gemerged in `main` als `11d19d0`. Tag `v1.1.0` en de GitHub-release zijn **niet** aangemaakt: `git push` van de tag werd afgebroken en de release-API gaf "Creating, editing, or deleting releases is not permitted for this session type" (HTTP 403). Er is dus nog geen 1.1.0 via HACS beschikbaar.
- **Vervolgstap:** gebruiker maakt op GitHub release `v1.1.0` aan op `main` (`11d19d0`), titel "Energy Flow Card Pro v1.1.0", met de release notes uit de chat (EFC-06). Daarna controleren dat de release-workflow slaagt en het asset `energy-flow-card-pro.js` aan de release hangt.

### 2026-11-29: 1.1.0 – statistieken, gas, energiedashboard-import, prijsgrafiek

- **Branch:** `feature/stats-gas-energy-dashboard` (vanaf `main` `b4c5458`), commit `f643033`, PR #14. **Versie:** 1.1.0 (nog niet uitgebracht).
- **Doel:** basis op orde (versies, CI, vaste dependencies), correcte week/maand-cijfers, gas zichtbaar maken, energiedashboard overnemen, prijsgrafiek, CO₂, batterijtijd en vermogenswaarschuwingen. Op verzoek van de gebruiker géén `tap_action`/more-info (de kaart heeft een eigen popup).
- **Nieuwe bestanden:** `src/helpers/statisticsHelper.ts`, `src/helpers/energyPrefsHelper.ts`, `src/helpers/priceForecastHelper.ts`, `tests/statistics.test.ts`, `tests/gas.test.ts`, `tests/energyPrefs.test.ts`, `package-lock.json`.
- **Gewijzigde bestanden:** `src/card/EnergyFlowCard.ts`, `src/card/styles.ts`, `src/config/CardConfig.ts`, `src/demo/DemoEngine.ts`, `src/editor/EnergyFlowCardEditor.ts`, `src/helpers/{diagnosticsHelper,energyStatsHelper,flowHelper,historyHelper,i18n,pricingHelper,stateHelper}.ts`, `src/index.ts`, `src/models/Node.ts`, `src/renderer/{NodeRenderer,PopupRenderer}.ts`, `src/types/{NodeType,hass}.ts`, `.github/workflows/{validate.yaml,release.yml}`, `package.json`, `CHANGELOG.md`, `README.md`, `docs/configuration.md`, `dist/energy-flow-card-pro.js` (opnieuw gebouwd met `npm run build`).
- **Inhoud:**
  - Statistieken vandaag/week/maand en kosten via `recorder/statistics_during_period` (5 min / uur), dynamische prijzen per uur; terugval op ruwe historie per teller. T1/T2 via `energy_import_entities` / `energy_export_entities`. "Opbrengst vandaag" in het Net-venster gebruikt dezelfde bron.
  - Node-type `gas` (rol bron, buiten de elektrische balans), debiet in m³/h, verbruik vandaag zonder debietsensor, gasprijs (`gas_price` / `gas_price_entity`), gas in de Woning-statistieken, kleur `colors.gas`, vlam-icoon, demo-node.
  - Editor: knop "Overnemen uit Energie-dashboard" (alleen toevoegen/aanvullen, nooit verwijderen), velden voor capaciteit/min/max SOC, `warning_power`, `home_warning_power`, gasprijs, prijsvoorspelling-sensor, CO₂-sensor.
  - Prijsgrafiek vandaag/morgen + goedkoopste 3 uur; batterij tijd tot vol/leeg; vermogenswaarschuwingen; `co2_entity`.
  - Basis: devDependencies vastgezet (`~`), lockfile, `npm ci` in release, testjob in `validate.yaml`, Node 22.
- **Behoudscontrole:** niets verwijderd. Alle nieuwe opties zijn optioneel; bestaande YAML werkt ongewijzigd (alle 169 bestaande tests slagen ongewijzigd). `dist/` en het HACS-releaseproces zijn behouden. Let op: `dist/` is nu de esbuild-uitvoer van `npm run build` (de vorige `dist` in de repo had een ander bundelformaat; de release-workflow bouwt het asset zelf).
- **Tests/build (lokaal, 2026-11-29):** `npm run check` geslaagd: typecheck zonder fouten, 186 tests geslaagd / 0 mislukt (17 nieuw), build 164,8 kB. Visueel gecontroleerd in demomodus met Playwright (desktop 960 px en telefoon 390 px): gas-node, gas-popup, prijsgrafiek, Woning-statistieken met gas, editor-import; geen consolefouten. **Niet** getest in een echte Home Assistant.
- **CI:** eerste runs op PR #14 (run 46281884848, 46281908714, 46281918898, 46281924541) mislukten in de nieuwe testjob: twee nieuwe statistiektests gingen uit van tijdzone +01:00, GitHub draait in UTC. Tests aangepast naar lokale tijd en lokaal gecontroleerd in UTC, America/New_York, Europe/Amsterdam en Pacific/Auckland (telkens 186/186). De kaartcode zelf is niet gewijzigd. Daarna CI geslaagd op commit `de9b37a` (Validate-runs 46282074501 en 46282079473: HACS-validatie en typecheck/tests/build).
- **Vervolgstap:** PR reviewen, testen in Home Assistant (EFC-04/EFC-05), daarna mergen en `v1.1.0` taggen met release notes.

### 2026-11-23: statusbestand aangemaakt

- **Gewijzigde bestanden:** `PROJECT_STATUS.md` (nieuw) en `AGENTS.md` (nieuw, met de werkafspraken).
- **Behoudscontrole:** alleen documentatie toegevoegd. Code, `dist/`, workflows en branches zijn ongewijzigd en er is niets verwijderd.
- **Tests/build:** niet nodig, want het gaat alleen om documentatie.
