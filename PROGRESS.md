# PROGRESS — JARVIS

## Stare
- [x] Etapa 0 — Plan (vezi `docs/PLAN.md`)
- [x] Etapa 1 — Schelet + PWA + design HUD + workflow deploy
- [x] Etapa 2 — Taskuri, notițe, proiecte
  - [x] 2a — stratul de date (interfețe + Dexie + teste)
  - [x] 2b — Proiecte + Taskuri (UI)
  - [x] 2c — Notițe (UI)
- [x] Etapa 3 — Parser + voce + teste
  - [x] 3a — parser + date în română + teste
  - [x] 3b — executor + răspunsuri Jarvis + undo, legat de inputul de pe Acasă
  - [x] 3c — voce (SpeechRecognition ro-RO, speechSynthesis, reactor)
- [x] Etapa 4 — Briefing, obiceiuri, focus, vreme
  - [x] 4.1 — Vreme
  - [x] 4.2 — Obiceiuri
  - [x] 4.3 — Focus
  - [x] 4.4 — Briefing
- [x] Etapa 4b — Design 3D (șabloane parametrice, vizualizare 3D, materiale, export STL)
  - [x] 4b.1 — date + șabloane + materiale + estimări + pagini (fără 3D)
  - [x] 4b.2 — vizualizare 3D (three.js, încărcat leneș)
  - [x] 4b.3 — comenzi de modificare + export STL
- [x] Etapa 5 — Căutare, setări, dispozitive, backup, șlefuire
  - [x] 5.1 — Setări
  - [x] 5.2 — Căutare globală
  - [x] 5.3 — Dispozitive
  - [x] 5.4 — Backup
  - [x] 5.5 — Șlefuire
- [x] Etapa 6 — Firebase (auth + Firestore + migrare + sync)
  - [x] 6.1 — adaptor cloud + Firestore simulat + migrare + reguli (fără UI)
  - [x] 6.2 — SDK Firebase, config VITE_FIREBASE_*, login Google în Setări, comutare local/cloud
  - [x] 6.3 — configurația reală de la Vic + test pe site
- [x] Etapa 7 — README final
- [x] Etapa 8 (opțională) — Mod AI
- [x] Etapa 9 — Modelare 3D liberă (cerută de Vic: orice obiect / matriță, nu doar șabloane)
  - [x] 9.1 — motorul: model liber (parametri + piese cu expresii, adunare/scădere CSG cu manifold-3d)
  - [x] 9.2 — pagina designului pentru modele libere (3D, slidere, material, estimări, STL)
  - [x] 9.3 — AI: generează modelul din descriere + modificări prin chat (adaugă găuri, schimbă forme)
  - [x] 8.1 — modul `src/ai/` (Gemini + Claude), cheie locală, Setări → Mod AI + test conexiune
  - [x] 8.2 — legat de executor: comenzi neînțelese → AI, design 3D liber → șablon + parametri — Mod AI cu cheie gratuită (vezi `docs/PLAN.md` §7)

## Etapa 1 — ce s-a făcut
- Vite 8 + React 19 + TypeScript strict + Tailwind 4 + Framer Motion + vite-plugin-pwa + Vitest.
- `vite.config.ts`: `base` din `BASE_PATH` (implicit `/jarvis/`), manifest PWA cu scope/start_url = base, iconițe 192/512/maskable, cache offline (fonturi woff2 + vreme Open-Meteo NetworkFirst).
- HashRouter; registru de module `src/modules/registry.ts` (navigația se construiește automat).
- Layout: mobil = bară jos + buton mare microfon (devine tastatură dacă browserul nu are recunoaștere vocală) + meniu „Mai mult”; PC = sidebar.
- `src/ui/Reactor.tsx`: reactor animat (idle / listening / speaking), respectă prefers-reduced-motion.
- Pagina Acasă: salut după ora zilei, data în română, input de comenzi (răspunsuri temporare până la Etapa 3).
- Pagini „în construcție” pentru celelalte module.
- Fonturi locale: Orbitron (doar logo — nu are diacritice), Rajdhani (titluri), Inter (text).
- `.github/workflows/deploy.yml`: npm ci → teste → build cu BASE_PATH=/<nume-repo>/ → GitHub Pages.
- Verificat local: build OK, 5 teste OK, 0 erori în consolă (mobil Pixel 7 + PC 1366px).

## Etapa 2a — ce s-a făcut
- `src/data/models.ts`: BaseEntity (id UUID, createdAt, updatedAt, deletedAt), Project, Task (prioritate, termen, subtaskuri, recurență), Note, Settings.
- `src/data/repos.ts`: interfețele CollectionRepo, TasksRepo (complete/uncomplete), ProjectsRepo, NotesRepo, SettingsRepo, Repos.
- `src/data/local/`: adaptorul Dexie (ștergere soft, restore pt. undo, watch live cu liveQuery).
- `src/data/logic/tasks.ts`: recurență (nextOccurrence), filtre Azi/Următoarele/Toate/Finalizate, sortare, restanțe, progres proiect.
- `src/data/seed.ts`: proiectele inițiale (Shrink Ray, Printuri 3D, Kuma), o singură dată.
- `src/data/index.tsx`: ReposProvider, useRepos(), useLive() — singura cale din UI spre date.
- Test de arhitectură: modulele/UI nu au voie să importe Dexie/Firebase direct.
- 26 teste OK, build OK, 0 erori în consolă, proiectele inițiale verificate în browser.

## Etapa 2b — ce s-a făcut
- `src/modules/tasks/`: TasksPage (tab-uri Azi/Următoarele/Toate/Finalizate cu numărători), TaskItem, TaskList, TaskEditor (prioritate, dată+oră, proiect, subtaskuri, recurență zilnic/săptămânal cu zile, ștergere).
- `src/modules/projects/`: ProjectsPage (carduri cu culoare, status, progres %), ProjectDetail (`/proiecte/:id`: taskuri, adăugare rapidă, finalizate, salvează lastOpenedAt), ProjectEditor (culoare, status, ștergere).
- `src/ui/Modal.tsx` (foaie de jos pe mobil) + clase comune pt. input/butoane; `src/lib/format.ts` (termene „azi 17:00”, „mâine”, „vineri”).
- Registru: rute ascunse (`nav: 'hidden'`).
- 32 teste OK, build OK, flux e2e în browser (creare/bifare task, proiect) fără erori în consolă.

## Etapa 2c — ce s-a făcut
- `src/lib/text.ts` normalize (fără diacritice) — de refolosit în parser; `src/lib/markdown.ts` (markdown simplu, HTML escapat, linkuri doar http/s).
- `src/data/logic/notes.ts`: sortare (fixate primele), căutare fără diacritice în titlu/conținut/etichete, etichete, parseTags.
- `src/modules/notes/`: NotesPage (căutare, filtre pe etichete), NoteEditor (`/notite/:id`: titlu, markdown + previzualizare, etichete, proiect, fixare, ștergere, salvare automată debounce 600 ms + la ieșire), NoteCard.
- ProjectDetail arată notițele proiectului + „Notiță nouă” legată de proiect.
- 43 teste OK, build OK, flux e2e (creare, autosave, căutare, etichete, proiect) fără erori în consolă.

## Etapa 3a — ce s-a făcut
- `src/brain/tokens.ts`: tokenizare aliniată (original/normalizat), corectare fuzzy spre vocabular (Levenshtein, toleranță după lungime), similarity.
- `src/brain/dates.ts`: azi/mâine/poimâine/diseară, zile ale săptămânii (+viitoare), dimineață/prânz/seară, „la 5” (→17:00), „la 17:30”, „și jumătate/fără un sfert”, „peste N minute/ore/zile”, „pe 20 decembrie”, „20.12”, numere în cuvinte. Marchează cuvintele consumate.
- `src/brain/types.ts` (Command), `src/brain/parser.ts` (reguli ordonate; proiecte cunoscute pt. separare proiect/titlu; prioritate; sugestii pt. necunoscute; EXAMPLES).
- Teste: 28 date + 57 fraze parser (≥40 cerute). Total 128 teste OK.

## Etapa 3b — ce s-a făcut
- `src/brain/executor.ts`: createExecutor(repos) → execute(Command)/handle(text) → Reply {text, navigate?, suggestions?}; stivă undo (max 20) pt. adăugare/bifare (inclusiv apariția recurentă)/ștergere/notiță/proiect; potrivire fuzzy `src/brain/match.ts` (ambiguu → întreabă „care dintre…”).
- `src/brain/responses.ts`: replici variate (rng injectabil), adresare „domnule”/„Vic” din setări.
- Vreme/obiceiuri/focus/briefing/design răspund „vine în Etapa 4/4b” până sunt implementate.
- `src/app/brainContext.tsx`: BrainProvider (istoric conversație, reactor „speaking”, navigare); HomePage: chat, sugestii clicabile, comenzi exemplu.
- 137 teste OK (9 executor), flux e2e fără erori.

## Etapa 3c — ce s-a făcut
- `src/voice/recognition.ts`: listen() o frază, ro-RO, interimResults, erori traduse (permisiune / fără sunet / rețea). hasRecognition().
- `src/voice/synthesis.ts`: speak() cu voce ro-RO preferată (locală), rata din setări, speakable() (fără ghilimele/emoji, „17:30” → „ora 17 și 30”), stopSpeaking().
- BrainProvider: toggleListening, interim, canListen; răspunsul e citit cu voce dacă comanda a fost vorbită și voiceOn; reactorul urmează stările reale (listening/speaking).
- MicButton: ascultă; fără suport → buton tastatură (focus pe input). Pe PC: microfon și în câmpul de comandă.
- 140 teste OK; e2e cu recunoaștere simulată (ro-RO, text provizoriu, comandă executată, răspuns citit) + fără suport → tastatură.
- Limitări: pe iPhone/Safari recunoașterea poate lipsi → doar text; pe Chrome Android recunoașterea cere internet.

## Etapa 4.1 — ce s-a făcut
- `src/services/weather.ts`: Open-Meteo pt. Roman (46.92/26.93), acum + pe ore + 7 zile; coduri WMO → română + iconițe; willRain/willSnow; sfaturi (umbrelă, ger, polei, caniculă, vânt); weatherReply; cache localStorage 30 min + fallback offline la ultima prognoză.
- Executor: intent `weather` real (opțiunea `weather` injectabilă în teste; fără internet → mesaj clar).
- `src/modules/weather/WeatherPage.tsx`: acum (temp, resimțit, vânt, umiditate, răsărit/apus, sfaturi), următoarele 12 ore, 7 zile cu bară min–max.
- 147 teste OK; e2e cu răspuns simulat (pagina + „va ploua mâine?”), 0 erori în consolă.

## Etapa 4.2 — ce s-a făcut
- Model `Habit` (nume, emoji, culoare, zile-țintă, arhivat) + `HabitLog` (habitId, date YYYY-MM-DD, ștergere soft); Dexie v2; `HabitsRepo`, `HabitLogsRepo` (check idempotent / uncheck).
- `src/data/logic/habits.ts`: dateKey, serie curentă (azi nebifat nu rupe seria, zilele ne-țintă se sar), record, procent 30 zile, heatmap, obiceiurile de azi.
- Executor: `habit.check` real (serie + ce mai rămâne azi, anulează); „am făcut sport” / „am terminat cu citit” → obicei dacă nu e task.
- `src/modules/habits/`: HabitsPage (bifare rapidă, progres azi, serie 🔥, heatmap 16 săpt., record, %, arhivate), HabitEditor (emoji, culoare, zile).
- 155 teste OK; e2e (creare, bifare din UI și prin comandă), 0 erori în consolă.

## Etapa 4.3 — ce s-a făcut
- Model `FocusSession` (taskId?, label, startedAt, plannedMin, durationMin, endedAt?, completed); Dexie v3; `FocusRepo` (active / start — închide sesiunea anterioară / finish).
- `src/data/logic/focus.ts`: timp rămas, ceas mm:ss, minute pe zi, statistici săptămânale (pe zile L–D, total, sesiuni, duse la capăt, top taskuri), formatMinutes.
- `src/app/focusContext.tsx`: cronometru global (merge pe orice pagină și după reîncărcare — sesiunea e în DB); la final: semnal sonor (`src/lib/beep.ts`, WebAudio), voce, notificare dacă aplicația e în fundal.
- Layout: pastilă cu timpul rămas sus-dreapta pe celelalte pagini.
- Executor: `focus.start` (minute + task fuzzy, deschide /focus, anulează), `focus.stop` (minute lucrate + total azi).
- `src/modules/focus/FocusPage.tsx`: inel cu timp, presetări 15/25/50 + minute libere, alegere task, Oprește/Renunță, grafic săptămânal, ultimele sesiuni.
- 159 teste OK; e2e (pornire prin comandă, pastilă pe alte pagini, încheiere automată cu ceas simulat), 0 erori în consolă.

## Etapa 4.4 — ce s-a făcut
- `src/brain/briefing.ts`: buildBriefing (vreme + sfat, taskuri azi cu ore, restanțe, obiceiuri de bifat + cea mai lungă serie, focus ieri, ultimul proiect activ) → linii + text de citit; briefingDue (prima deschidere din zi, după `briefingHour`).
- Executor: intent `briefing` real („briefing”, „raportul zilei”…), merge și fără internet (fără vreme); marchează `lastBriefingDate`.
- `src/modules/briefing/BriefingCard.tsx` pe Acasă: apare singur o dată pe zi, linii clicabile spre module, „Citește-mi” (voce + reactor), „Am înțeles”; buton „Arată briefingul zilei” pentru redeschidere.
- 163 teste OK; e2e (apare la prima deschidere, dispare după „Am înțeles” și reîncărcare, comanda „briefing”), 0 erori în consolă.

## Etapa 4b.1 — ce s-a făcut
- `src/design/geometry.ts`: piese (box, cyl z/x, tube, prism cu profil convex) → triunghiuri orientate spre exterior; volum, arie, limite, export STL binar (`toSTL`, gata pentru 4b.3).
- `src/design/templates.ts`: 10 șabloane parametrice — cutie (+capac), organizator, suport telefon, cârlig, colțar L, distanțier, ghiveci, carcasă (stâlpi + capac), plăcuță, suport bobină; parametri cu limite, pas și sinonime (pt. comenzile din 4b.3); protecții la valori extreme.
- `src/design/materials.ts` (PLA/PETG/ABS/ASA/TPU: densitate, temperaturi, rezistență, bun pentru / de evitat, preț lei/kg), `estimate.ts` (dimensiuni, volum, g, m, lei, timp ~, umplutură recomandată, recomandări), `match.ts` (descriere → șablon, fuzzy; necunoscut → 3 sugestii), `designs.ts` (design nou, versiuni, revenire).
- Model `Design3D` (+versiuni) + `DesignsRepo`, Dexie v4.
- Parser: „vreau să fac un proiect: un suport de telefon…”, „fă-mi o cutie 3d”, „vreau să printez un cârlig”; executor `design.new` (creează + deschide, anulează).
- UI: `/design3d` (designuri + șabloane), `/design3d/:id` (parametri cu slidere, material cu proprietăți, umplutură, estimări, recomandări, anulează, redenumire, ștergere).
- 206 teste OK; e2e (comandă → design → schimbare material → anulează; design nou din șablon), 0 erori în consolă.

## Etapa 4b.2 — ce s-a făcut
- Dependențe: three, @react-three/fiber, @react-three/drei (+ @types/three).
- `src/modules/design/DesignViewer.tsx` (chunk separat, ~250 kB gzip, încărcat doar la deschiderea unui design; precache-uit pt. offline): plasa din `renderBuffers(meshOf(...))` (centrată pe platou, Z-sus → Y-sus), culoarea materialului, muchii, platou cu grilă dimensionat după piesă, OrbitControls (rotire/zoom/pan cu degetul sau mouse-ul), rotire automată până la prima atingere, „Centrează”.
- DesignDetail: vizualizare 300–380 px; fără WebGL → dimensiuni + mesaj; parametrii au stare locală (slider instant, salvare în DB, versiune o dată pe gest).
- 207 teste OK; e2e cu WebGL (telefon 412 px + PC 1366 px, modificare parametru → model reconstruit), 0 erori în consolă.

## Etapa 4b.3 — ce s-a făcut
- `src/brain/designParse.ts` (rulat devreme în parser, pe textul necorectat fuzzy): relativ („mai înalt cu 2 cm”, „mai scurt cu 1,5 cm”, „mai subțire”, „mai înaltă cu 20%”), absolut („lățimea 80 mm”, „înălțimea de 5 cm”, „pereți de 3 mm”, „unghiul 70 de grade”, „4/cinci compartimente”, „lungime 100 și lățime 60”), da/nu („adaugă capac”, „fără capac”, „scoate capacul”), scară („pune-l pe dublu”, „la jumătate”, „mai mare cu 10%”), umplutură, material („fă-l din PETG”), info („cât cântărește / costă / durează”, „ce dimensiuni are”), export („exportă STL”); nesuportate (colțuri rotunjite, teșituri, găuri de șurub, text) → răspuns clar.
- `src/design/apply.ts`: alias → parametru (cu grupuri de sinonime grosime/perete etc.), limite, linii „Înălțime: 40 mm → 60 mm (limita șablonului)”.
- Executor: design.modify / material / info / export pe designul curent (`openedAt`, setat la deschiderea paginii); versiuni + „anulează”; `Reply.download` → BrainProvider descarcă fișierul (`src/lib/download.ts`).
- DesignDetail: buton „Exportă STL” + exemple de comenzi.
- 237 teste OK (29 fraze design noi + 2 teste executor); e2e (comenzi pe designul deschis, STL din buton și din comandă — 108 triunghiuri la organizatorul cu 5 compartimente), 0 erori în consolă.

## Etapa 5.1 — ce s-a făcut
- `src/modules/settings/SettingsPage.tsx`: nume, adresare („domnule”/nume), voce on/off + viteză + „Testează vocea”, sunete (cu semnal de probă), stare microfon, ora briefingului + „Arată din nou briefingul de azi”, preț filament lei/kg pe material.
- `Settings.filamentPrices` folosit în estimările Design 3D (pagini + executor); salutul de pe Acasă folosește numele din setări.
- Bug reparat: `settings.update` e acum în tranzacție Dexie (modificările rapide simultane se suprascriau).
- 239 teste OK; e2e (modificări salvate după reîncărcare, salut cu numele nou), 0 erori în consolă.

## Etapa 5.2 — ce s-a făcut
- `src/data/logic/search.ts`: searchAll în taskuri (+subtaskuri, notițe task, proiect), notițe (titlu, conținut, etichete), proiecte, obiceiuri, designuri; fără diacritice, toate cuvintele obligatorii, o greșeală tolerată (Levenshtein), titlul contează dublu, fragment în jurul potrivirii.
- `src/modules/search/SearchPage.tsx`: căutare live, rezultate grupate pe module cu evidențiere, `?q=` în URL; Ctrl+K / „/” deschide căutarea (Layout).
- Parser + executor: „caută X”, „găsește X”, „unde am scris despre X” → primele 3 rezultate + deschide pagina.
- 248 teste OK; e2e (comandă → rezultate grupate, căutare live, Ctrl+K), 0 erori în consolă.

## Etapa 5.3 — ce s-a făcut
- Model `Device` (nume, tip telefon/pc/tabletă, platformă, lastSeenAt, lastModule, lastContext {type, id, label, path}) + `DevicesRepo`, Dexie v5.
- `src/lib/device.ts`: detectDevice din user-agent (Android/iPhone/iPad/Windows/Mac/Linux + browser), id local în localStorage, resumeTarget (cel mai recent context concret), ago („acum 2 ore”).
- `src/app/deviceTracker.ts`: înregistrare o singură dată + la fiecare schimbare de rută: ultimul modul; contextul concret (notiță/proiect/design) rămâne până deschideți altul.
- Acasă: „↻ Continuă: proiectul „Kuma”” (cu dispozitivul și timpul, dacă e de pe alt dispozitiv). Comandă „unde am rămas” / „continuă” → deschide.
- `src/modules/devices/DevicesPage.tsx`: dispozitive (ACESTA, online, platformă, ultimul modul, link spre ultimul context), redenumire, tip, eliminare.
- Pagina placeholder „în construcție” ștearsă (toate modulele sunt implementate).
- 257 teste OK; e2e Pixel 7 (detectat „Telefon (Android)”, chip de continuare, comanda deschide proiectul), 0 erori în consolă.
- Cu contul Google conectat (Etapa 6), apar toate dispozitivele.

## Etapa 5.4 — ce s-a făcut
- `src/data/logic/backup.ts`: format `jarvis-backup` v1 (toate colecțiile, inclusiv rânduri șterse soft, + setări), parseBackup cu erori în română, mergeRows „ultima modificare câștigă” (aceeași regulă ca la sync-ul din Etapa 6), sumar, nume fișier.
- `BackupRepo` (exportAll / importAll merge|replace / clearAll) în adaptorul Dexie, în tranzacție; după „șterge tot” proiectele inițiale nu reapar, dispozitivul curent se reînregistrează.
- Setări → Backup: export JSON, import cu previzualizare (dată + conținut) și alegere Îmbină / Înlocuiește tot, „Șterge toate datele” cu confirmare, ultimul backup („acum 3 zile”).
- Comandă „fă un backup” → descarcă JSON; briefingul amintește dacă backupul lipsește sau e mai vechi de 14 zile.
- `pl()` în `src/lib/format.ts` (plural românesc: 1 task / 5 taskuri / 20 de taskuri).
- 264 teste OK; e2e (backup prin comandă → import în alt browser cu „Înlocuiește tot” → datele apar; fișier invalid → mesaj; ștergere totală → dispozitivul revine), 0 erori în consolă.

## Etapa 5.5 — ce s-a făcut
- Verificare automată pe toate cele 11 pagini, mobil 360 px + PC 1366 px, cu date reale: 0 depășiri pe orizontală, 0 erori în consolă, toate butoanele/câmpurile au nume accesibil.
- Bug reparat: pastila de focus acoperea butoanele din dreapta-sus pe mobil → mutată deasupra barei de jos (pe PC rămâne sus).
- `MotionConfig reducedMotion="user"` (animațiile respectă setarea sistemului); titlul tabului după modul („Focus · J.A.R.V.I.S.”); versiunea din package.json (0.5.0) în sidebar; căutarea evidențiază doar cuvinte de ≥ 2 litere.
- 264 teste OK.

## Etapa 6.1 — ce s-a făcut
- `src/data/ops.ts`: logica specifică (bifare recurentă, check/uncheck obiceiuri, focus start/finish) scrisă o dată peste orice colecție; adaptorul Dexie refactorizat s-o folosească.
- `src/data/firebase/store.ts`: contractul `CloudStore` (listen / set / setMany / delete / fetchAll) — Firestore real vine în 6.2.
- `src/data/firebase/collection.ts`: `CloudCollection` = oglindă în memorie alimentată de onSnapshot; citiri instant, scrieri aplicate local și trimise fără așteptare (merge offline); conflicte prin `mergeRows` (ultima modificare câștigă).
- `src/data/firebase/index.ts`: `createCloudRepos` (aceleași interfețe Repos, setări în `meta/settings`, backup în cloud).
- `src/data/logic/migrate.ts` + `firebase/migrate.ts`: migrare local → cloud idempotentă; proiectele cu același nume (ex. cele inițiale de pe telefon și PC) se unesc, taskurile/notițele/designurile trec pe proiectul existent.
- `firestore.rules` (+ `firebase.json`): acces doar pe `users/{uid}`, actualizare acceptată doar cu updatedAt mai mare (LWW pe server).
- `src/data/firebase/memory.ts`: Firestore simulat (server + clienți, offline, regula LWW) pentru teste.
- 275 teste OK (11 noi: contract, sync live, offline, conflicte, ștergere soft, backup, migrare).

## Etapa 6.2 — ce s-a făcut
- `src/data/firebase/config.ts`: configurația din `VITE_FIREBASE_*` (`.env.example`); lipsă → aplicația rămâne locală și nu descarcă Firebase.
- `src/data/firebase/sdk.ts` (singurul import Firebase, chunk leneș ~182 kB gzip): Firestore cu cache persistent (offline, mai multe taburi), `ignoreUndefinedProperties`; Auth Google cu popup (blocat → redirect); erori traduse (`errors.ts`).
- `src/data/cloud.ts` `CloudManager`: off / signedOut / signingIn / migrating / on; la prima conectare pe un dispozitiv urcă datele locale (o dată per cont); comută repo-urile local ↔ cloud; „Reurcă datele locale”; ține minte contul ca la pornire să aștepte autentificarea (fără clipire local → cloud).
- `ReposProvider` folosește managerul; `useCloud()` pt. UI; proiectele inițiale se creează doar local. Device tracker se reînregistrează la schimbarea sursei de date.
- Setări → „Cont și sincronizare”: conectare Google, cont + stare sync, rezultatul migrării, reurcare, deconectare.
- 282 teste OK (7 noi: config, manager cu SDK simulat — migrare, comutare, erori, fereastră închisă); e2e: Setări cu/fără configurație, 0 erori în consolă.

## Etapa 6.3 — ce s-a făcut
- Proiect Firebase `jarvis-vic` (Spark) creat de Vic: Google sign-in activ, `victorgk05.github.io` autorizat, Firestore creat.
- Configurația web în `.env.production` (commit; `.gitignore` o permite explicit).
- Verificat prin API: domeniul e autorizat, providerul Google e activ, Firestore răspunde (refuză accesul fără login).
- Confirmat de Vic pe site: conectare Google pe telefon + PC și sync între ele merg.

## Etapa 7 — ce s-a făcut
- `README.md` complet (română): module, instalare PWA (Android/iPhone/PC), comenzi text/voce (toate exemplele verificate prin parser), date + sync + backup, dezvoltare locală, Firebase (`.env.example`), deploy, structura, tehnologii.
- Versiunea 1.0.0.

## Etapa 8.1 — ce s-a făcut
- `src/ai/`: `types.ts` (furnizori, AiResult: command / answer / design), `config.ts` (configurație + chei DOAR în localStorage, nesincronizate), `prompt.ts` (instrucțiuni fixe cu exemplele parserului + șabloanele 3D; data/proiectele în partea variabilă; schemă JSON), `parse.ts` (validare strictă; parametri design limitați la șablon), `providers.ts`, `index.ts` (askAi cu limită de timp, askerFor).
- Gemini: REST `generateContent`, cheia în antetul `x-goog-api-key`, `responseJsonSchema`; model implicit `gemini-flash-latest` (editabil în Setări).
- Claude: `@anthropic-ai/sdk` încărcat leneș (~95 kB gzip), `dangerouslyAllowBrowser` (cheia utilizatorului, doar în browserul lui), Haiku 5.5 / Sonnet 5.5, structured output, efort `low`, cache pe instrucțiunile fixe; refuz/cheie/limită/credit → mesaje în română.
- Setări → „Mod AI (opțional)”: comutator, furnizor, cheie (ascunsă), model Gemini, „Testează conexiunea”.
- 292 teste OK (10 noi); e2e cu Gemini simulat (test conexiune), 0 erori în consolă.

## Etapa 8.2 — ce s-a făcut
- Executor: opțiunea `ai` (citită la fiecare comandă). Comenzile `unknown` și `design.new` fără șablon merg la AI. `command` trece o singură dată prin parser (fără buclă), `answer` devine răspuns direct, iar `design` creează designul (cu „anulează”). Dacă AI-ul cade (offline, cheie, limită), primiți răspunsul obișnuit plus motivul.
- `Reply.ai`: insigna „AI” în chat; „Mă gândesc…” apare când răspunsul întârzie.
- Parser: două potriviri false reparate („bancă” era luat drept „banc”; „temperatura de uscare a filamentului PLA” era luată drept vreme).
- README: secțiunea Mod AI.
- 302 teste OK (7 noi pentru executor + AI, 3 fraze noi pentru parser). E2E cu Gemini simulat: întrebare liberă (răspuns AI) și design liber (organizator creat și deschis).

## Etapa 8.3 — „Tot prin AI” (cerut de Vic)
- `AiConfig.mode`: `all` (implicit) / `fallback`. În modul `all`, orice mesaj ajunge la AI, care primește ca indiciu ce a înțeles parserul local (`localGuess`). AI-ul alege `command` pentru tot ce aplicația știe face, iar acțiunea se execută local.
- Offline (`navigator.onLine`) sau la eroare AI → parserul local, fără întârziere și fără mesaj de eroare pentru comenzile cunoscute.
- Setări → Mod AI: alegerea „Tot” / „Doar ce nu înțeleg”.
- 304 teste OK; e2e: „pune-mi te rog pe lista sa iau filament maine pe la 5” → prin Gemini simulat → task „Cumpără filament” mâine 17:00, cu insigna AI.

## Mod AI — test real
- Vic a testat cu o cheie Gemini reală (format `AQ.…`) și modelul `gemini-4-hydrogen`: conexiunea merge, răspunsul vine în română.

## Etapa 9.1 — ce s-a făcut
- `src/design/expr.ts`: evaluator sigur de expresii („L - 2*t”, „max(3, r/2)”, sin/cos în grade), fără eval.
- `src/design/csg.ts`: manifold-3d (WASM, ~209 kB gzip, încărcat leneș, precache-uit pt. offline), plasă → triunghiuri, obiectele WASM eliberate după calcul.
- `src/design/free.ts`: `FreeSpec` = parametri (cu limite) + piese (box / cylinder / cone / sphere / prism din contur), `op` add/sub (găuri, cavități, matrițe), rotație, repetare (count + dx/dy/dz), toate dimensiunile expresii peste parametri. `validateSpec` (strictă, limite: 60 piese, 300 instanțe, 600 mm), `buildFree` (cu cache), `specTemplate` = modelul liber văzut ca șablon, deci estimările, comenzile „mai înalt cu 2 cm” și STL-ul merg neschimbate.
- `Design3D.spec` (+ `templateId: 'liber'`), `templateFor(d)`, `prepareDesign(d)`, `newFreeDesign(...)`; `Part` nou `mesh`.
- 310 teste OK (6 noi: expresii, validare, matriță cu cavitate + găuri cu volum verificat, prismă/con/rotație/repetare, comportament de șablon).

## Etapa 9.2 — ce s-a făcut
- Pagina „Design 3D”: secțiune nouă „Model liber” cu exemple (Matriță pentru bilă, Placă de montaj); lista arată badge LIBER și estimările (după ce se încarcă motorul 3D).
- Pagina designului pentru modele libere: randare 3D, slidere pe parametrii modelului, material, estimări, STL, recomandări + notele modelului, panou „Piese” (formă, +/−). Combinațiile imposibile sunt refuzate cu mesaj („Nu se poate: …”), modelul rămâne la ultima variantă bună.
- `FreeSpec.limits` (reguli „expresie ≥ 0” cu mesaj), `useCsgReady` (încarcă WASM-ul leneș, cu stări încărcare/eroare).
- 312 teste OK; e2e pe build: matriță creată, slidere, refuz la bilă prea mare, export STL, 0 erori în consolă.

## Etapa 9.3 — ce s-a făcut
- AI-ul are un tip nou de răspuns `free` (schema completă a modelului liber + reguli de construcție și un exemplu în prompt). Cere „fă-mi o matriță pentru o bilă de 4 cm” → design liber nou, deschis direct în pagina lui.
- Modificări prin chat: AI-ul primește designul curent (folosit în ultimele 6 h) și îl poate înlocui („adaugă 4 găuri de 5 mm”) — merge și pe designuri din șablon (devin libere). Versiunea anterioară (șablon + model) se păstrează; „anulează” / „Revino” o readuce.
- `freeSpec(d)` (spec-ul contează doar dacă `templateId = 'liber'`), regulile AI încălcate de propriile valori sunt ignorate, model invalid → mesaj clar. Timp maxim AI 60 s, răspuns mai lung permis.
- 316 teste OK; e2e pe build cu Gemini simulat: matriță creată → pagina 3D, apoi găuri adăugate prin chat, 0 erori.
- De testat de Vic cu Gemini real (calitatea geometriei depinde de model).

## Previzualizare în Claude
- Link: https://claude.ai/artifact/4mtMF8T8Bf2zobb8VV5c7J (doar pentru Vic). Build: `BASE_PATH=./ VITE_NO_SW=1 npx vite build --outDir ../jarvis-preview`, apoi șterge sw.js/workbox/manifest și publică fișierele.
- În cadrul Claude: fără microfon, fără PWA; dacă IndexedDB e blocat, datele sunt doar în memorie (fallback `openLocalDB`).

## GitHub
- Repo: https://github.com/VictorGK05/jarvis (public), branch `main`.
- Site: https://victorgk05.github.io/jarvis/ (deploy automat la fiecare push pe main).
- Pages: Settings → Pages → Source = GitHub Actions (făcut de Vic).

## Următorii pași concreți
1. Toate etapele sunt gata. De verificat de Vic: modele libere generate cu Gemini real (Etapa 9.3).
2. Opțional mai târziu: bundle principal ~615 kB (205 kB gzip) — se poate împărți (framer-motion, dexie) dacă pornirea pare lentă pe telefon.
3. Idei pt. Design 3D mai târziu: găuri de șurub (cere scădere booleană), colțuri rotunjite, text în relief, 3MF.

## Decizii
- Vic vrea sesiuni noi per sub-etapă și la final DOAR un rezumat scurt (economie de tokeni).
- Codul e pe GitHub: commit + push des; arhivele zip nu mai sunt necesare.
- Design 3D = șabloane parametrice + three.js (gratuit, fără AI). Vezi `docs/PLAN.md` §6.
- Mod AI = etapă opțională 8, cheie gratuită introdusă în Setări, salvată doar local.
- Orbitron nu are ș/ț/ă → folosit doar la logo; titluri în Rajdhani.

## Probleme cunoscute
- Notificarea de final focus apare doar dacă permisiunea a fost dată (se cere la pornirea din pagina Focus); pe iPhone doar ca PWA instalat.
