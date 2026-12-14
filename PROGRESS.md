# PROGRESS — JARVIS

## Stare
- [x] Etapa 0 — Plan (vezi `docs/PLAN.md`)
- [x] Etapa 1 — Schelet + PWA + design HUD + workflow deploy  ← cod gata, NEPUBLICAT încă (lipsește repo-ul)
- [ ] Etapa 2 — Taskuri, notițe, proiecte (în lucru)
  - [x] 2a — stratul de date (interfețe + Dexie + teste)
  - [x] 2b — Proiecte + Taskuri (UI)
  - [ ] 2c — Notițe (UI)  ← URMEAZĂ
- [ ] Etapa 3 — Parser + voce + teste
- [ ] Etapa 4 — Briefing, obiceiuri, focus, vreme
- [ ] Etapa 4b — Design 3D (șabloane parametrice, vizualizare 3D, materiale, export STL)
- [ ] Etapa 5 — Căutare, setări, dispozitive, backup, șlefuire
- [ ] Etapa 6 — Firebase (auth + Firestore + migrare + sync)
- [ ] Etapa 7 — README final
- [ ] Etapa 8 (opțională) — Mod AI cu cheie gratuită (vezi `docs/PLAN.md` §7)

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

## Previzualizare în Claude
- Link: https://claude.ai/artifact/4mtMF8T8Bf2zobb8VV5c7J (doar pentru Vic). Build: `BASE_PATH=./ VITE_NO_SW=1 npx vite build --outDir ../jarvis-preview`, apoi șterge sw.js/workbox/manifest și publică fișierele.
- În cadrul Claude: fără microfon, fără PWA; dacă IndexedDB e blocat, datele sunt doar în memorie (fallback `openLocalDB`).

## Pași manuali pentru Vic (în așteptare)
1. Creează repo public `jarvis` pe GitHub, cu README.
2. Settings → Pages → Source: **GitHub Actions**.
3. Trimite lui Claude numele: `utilizator/jarvis`.
Apoi Claude: atașează repo-ul, face push (codul local suprascrie README-ul inițial), verifică workflow-ul, dă link-ul.

## Următorii pași concreți
1. Push pe GitHub + verificare workflow + link (finalizarea Etapei 1).
2. Etapa 2c: Notițe (markdown simplu, etichete, căutare, fixare, legate de proiecte, salvare automată cu debounce).

## Decizii
- Vic vrea sesiuni noi per sub-etapă și la final DOAR un rezumat scurt (economie de tokeni).
- Vic creează repo-ul GitHub mai târziu; până atunci: commit local + arhivă zip trimisă după fiecare sub-etapă.
- Design 3D = șabloane parametrice + three.js (gratuit, fără AI). Vezi `docs/PLAN.md` §6.
- Mod AI = etapă opțională 8, cheie gratuită introdusă în Setări, salvată doar local.
- Orbitron nu are ș/ț/ă → folosit doar la logo; titluri în Rajdhani.

## Probleme cunoscute
- Microfonul doar schimbă animația reactorului; recunoașterea vocală reală vine în Etapa 3.
