# JARVIS — Plan tehnic (Etapa 0)

## 1. Stack
Vite + React + TypeScript (strict) · Tailwind CSS · Framer Motion · react-router (HashRouter — merge sigur pe GitHub Pages fără 404) ·
vite-plugin-pwa · Dexie (IndexedDB) · Vitest · Open-Meteo · Web Speech API · Firebase Spark (doar în etapa 6).

Deploy: GitHub Actions → GitHub Pages la fiecare push pe `main`.
`base` în Vite = `/<nume-repo>/` (ex. `/jarvis/`), scope + start_url PWA = același path.

## 2. Structura folderelor
```
jarvis/
├─ .github/workflows/deploy.yml      # build + test + publish pe Pages
├─ public/                           # iconițe PWA, sunete
├─ src/
│  ├─ main.tsx, App.tsx
│  ├─ app/                           # layout (bottom nav / sidebar), router, providers
│  ├─ ui/                            # componente HUD reutilizabile: Reactor, Panel, Button, Modal…
│  ├─ modules/                       # fiecare modul = folder independent
│  │  ├─ registry.ts                 # lista modulelor (rută, icon, titlu) → module noi se adaugă aici
│  │  ├─ briefing/  tasks/  notes/  projects/  habits/
│  │  ├─ focus/  weather/  search/  devices/  settings/
│  ├─ data/
│  │  ├─ models.ts                   # tipurile entităților
│  │  ├─ repos.ts                    # INTERFEȚELE: TasksRepo, NotesRepo, ProjectsRepo…
│  │  ├─ local/                      # adaptor Dexie (acum)
│  │  ├─ firebase/                   # adaptor Firestore (etapa 6)
│  │  └─ index.ts                    # alege adaptorul; componentele folosesc DOAR asta (hook useRepos)
│  ├─ brain/                         # parserul de comenzi (fără AI)
│  │  ├─ normalize.ts                # lowercase, fără diacritice, curățare
│  │  ├─ fuzzy.ts                    # distanță Levenshtein / potrivire toleranță
│  │  ├─ dates.ts                    # „mâine la 5”, „peste 2 ore”, „pe 20 decembrie”…
│  │  ├─ intents.ts                  # definiții intenții + cuvinte-cheie
│  │  ├─ parser.ts                   # text → { intent, slots, confidence }
│  │  ├─ executor.ts                 # intent → acțiune pe repos + undo
│  │  ├─ responses.ts                # replici Jarvis variate
│  │  └─ __tests__/                  # ≥ 40 fraze reale
│  ├─ voice/                         # recognition.ts, synthesis.ts (detecție suport)
│  ├─ services/weather.ts            # Open-Meteo + sfaturi
│  └─ lib/                           # uuid, timp, device detect, sunete
├─ PROGRESS.md
└─ README.md
```

## 3. Modelul de date
Toate entitățile extind:
```ts
interface Base { id: string /* UUID */; createdAt: number; updatedAt: number; deletedAt?: number /* ștergere „soft” — esențial pentru sync */ }
```
| Entitate | Câmpuri principale |
|---|---|
| Project | name, color, status (`activ`/`pauza`/`gata`/`arhivat`), description, lastOpenedAt |
| Task | title, notes?, priority (1-3), dueAt?, hasTime, projectId?, subtasks[{id,title,done}], recurrence? (`zilnic`/`saptamanal`+zile), done, doneAt? |
| Note | title, body (markdown), tags[], pinned, projectId? |
| Habit | name, icon, color, targetDays (zilele săpt.), archived |
| HabitLog | habitId, date (`YYYY-MM-DD`) |
| FocusSession | taskId?, startedAt, durationMin, completed |
| Device | name, kind (`telefon`/`pc`/`tableta`), platform, lastSeenAt, lastModule, lastContext {type, id, label} |
| Settings | displayName, voiceOn, voiceRate, soundsOn, briefingHour, lastBriefingDate, addressAs (`domnule`/`Vic`) |
| ActionLog | (local, pt. undo) intent, inverse payload |

Repo-uri (interfețe în `data/repos.ts`): TasksRepo, NotesRepo, ProjectsRepo, HabitsRepo, FocusRepo, DevicesRepo, SettingsRepo.
Metode comune: `list()`, `get(id)`, `create()`, `update()`, `remove()` (soft), `watch(cb)` (live — Dexie liveQuery acum, onSnapshot în Firebase).

## 4. Comenzile parserului („creierul”)
Toleranță: fără diacritice, greșeli mici (Levenshtein ≤ 1-2), sinonime.

| Intenție | Exemple |
|---|---|
| task.add | „adaugă task cumpără filament mâine la 5”, „pune pe listă să sun la bancă”, „adauga sarcina …” , „amintește-mi vineri să…” |
| task.complete | „bifează cumpără filament”, „am terminat cu …”, „gata cu …” |
| task.delete | „șterge taskul …” |
| task.list | „ce am azi”, „ce am mâine”, „ce am de făcut săptămâna asta” |
| note.add | „notează idee pentru Roblox: …”, „scrie o notiță …” |
| project.addTask | „adaugă la proiectul Kuma: comandă cutii” |
| project.status | „ce mai am de făcut la Kuma” |
| weather.now / weather.day | „cum e vremea”, „va ploua mâine?”, „câte grade sunt” |
| habit.check | „bifează obiceiul sport”, „am făcut sport” |
| focus.start | „pornește focus 25 minute”, „focus pe taskul X” / focus.stop |
| briefing | „briefing”, „ce e nou”, „raportul zilei” |
| nav.open | „deschide notițele”, „arată proiectele” |
| undo | „anulează”, „nu, greșit” |
| smalltalk | „salut”, „mulțumesc”, „cine ești” |
| fallback | răspuns natural + 2-3 sugestii apropiate |

Date/ore: azi, mâine, poimâine, zilele săptămânii („vineri”, „vinerea viitoare”), „dimineață/prânz/seară/diseară” (9/13/19),
„la 5” (ghicește 17:00 dacă 5 dimineața a trecut / e logic după-amiază), „la 17:30”, „peste 2 ore / 30 de minute / 3 zile”,
„pe 20 decembrie”, „20.12”, „săptămâna viitoare”.

## 5. Decizii
- **HashRouter** (URL-uri `#/taskuri`) → fără probleme de 404 pe GitHub Pages.
- **Ștergere soft (deletedAt)** → sincronizarea Firebase nu „învie” elemente șterse.
- **Last-write-wins pe updatedAt** la sincronizare.
- Repo **public** (GitHub Pages gratuit cere repo public). Datele tale NU stau în repo, ci în browser / Firestore.
- Fonturi: Orbitron (titluri) + Inter (text), incluse local (fără CDN), ca să meargă offline.

## 6. Modul nou: Design 3D (cerut de Vic după etapa 0)
Scop: „vreau să fac un proiect: un suport de telefon pentru birou” → Jarvis creează un model 3D parametric,
îl arată în 3D (rotire cu degetul, zoom), dă date despre material/dimensiuni și îl modifică la comandă.

**Cum funcționează fără AI:** bibliotecă de **șabloane parametrice** (nu poate desena orice obiect din descriere liberă).
Parserul recunoaște obiectul după cuvinte-cheie și alege șablonul; dacă nu-l știe, propune cele mai apropiate
sau pornește de la o formă de bază (cutie/cilindru) pe care o modifici.

Șabloane inițiale (de extins): cutie cu/fără capac, organizator cu compartimente, suport telefon/tabletă, cârlig de perete,
suport (bracket) în L, distanțier/șaibă, ghiveci, carcasă simplă, placă cu text, suport bobină filament.

**Ce primești pentru fiecare design:**
- vizualizare 3D: three.js prin @react-three/fiber + drei (OrbitControls: rotire, zoom, pan) — încărcată doar când deschizi modulul;
- dimensiuni (L × l × h), grosime perete, volum;
- material (PLA, PETG, ABS, ASA, TPU…): temperaturi duză/pat, rezistență, flexibilitate, la ce e bun / de evitat;
- estimări: masă (g), lungime filament (m), cost (lei, preț/kg setabil), timp aproximativ de print;
- recomandări: umplutură (infill), suporturi, orientare la print;
- export **STL** (și 3MF dacă e simplu) pentru slicer;
- istoric versiuni + „anulează”.

**Comenzi de modificare (text/voce):** „mai înalt cu 2 cm”, „lățimea 80 mm”, „pereți de 3 mm”, „rotunjește colțurile”,
„adaugă capac”, „4 compartimente”, „fă-l din PETG”, „pune-l pe dublu”, „cât cântărește”, „exportă STL”.
Intenții noi în parser: design.new, design.modify, design.material, design.info, design.export.

**Date:** entitate `Design3D` { name, templateId, params, material, projectId?, versions[] } + `DesignRepo`.
**Când:** etapă separată (4b), după Briefing/obiceiuri/focus/vreme, înainte de Firebase.

## 7. Etapa 8 (opțională): Mod AI
- Activat din Setări; parserul fără AI rămâne baza și merge mereu offline.
- Furnizor cu nivel gratuit (ex. Google Gemini / Groq) — se alege și se verifică limitele/condițiile la momentul respectiv.
- Cheia API o introduce Vic în Setări, salvată doar local pe dispozitiv (NU în cod / repo public). Alternativ: proxy gratuit (Cloudflare Worker).
- Folosire: comenzile pe care parserul nu le înțelege → AI; cereri libere de design 3D → AI le traduce în șablon + parametri.
- Implementat ca modul separat (`src/ai/`) cu interfață `AiProvider`, ca furnizorul să poată fi schimbat.
- Selector de furnizor în Setări: Gemini (gratuit, implicit) / Claude Haiku 5.5 (ieftin, ~50–90 lei/an la uz zilnic + 3D) / Claude Sonnet 5.5 (ocazional, proiecte grele). Decis cu Vic: AI-ul se face ULTIMUL.
- 3D cu AI: AI-ul produce șablon + parametri / forme simple (piese tehnice); formele organice nu sunt ținta.
