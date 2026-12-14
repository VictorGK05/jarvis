# PROGRESS — JARVIS

## Stare
- [x] Etapa 0 — Plan (vezi `docs/PLAN.md`)
- [x] Etapa 1 — Schelet + PWA + design HUD + workflow deploy  ← cod gata, NEPUBLICAT încă (lipsește repo-ul)
- [ ] Etapa 2 — Taskuri, notițe, proiecte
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

## Pași manuali pentru Vic (în așteptare)
1. Creează repo public `jarvis` pe GitHub, cu README.
2. Settings → Pages → Source: **GitHub Actions**.
3. Trimite lui Claude numele: `utilizator/jarvis`.
Apoi Claude: atașează repo-ul, face push (codul local suprascrie README-ul inițial), verifică workflow-ul, dă link-ul.

## Următorii pași concreți
1. Push pe GitHub + verificare workflow + link (finalizarea Etapei 1).
2. Etapa 2: `src/data/` (models.ts, repos.ts, adaptor Dexie, hook useRepos), module Taskuri/Notițe/Proiecte, proiectele inițiale.

## Decizii
- Design 3D = șabloane parametrice + three.js (gratuit, fără AI). Vezi `docs/PLAN.md` §6.
- Mod AI = etapă opțională 8, cheie gratuită introdusă în Setări, salvată doar local.
- Orbitron nu are ș/ț/ă → folosit doar la logo; titluri în Rajdhani.

## Probleme cunoscute
- Microfonul doar schimbă animația reactorului; recunoașterea vocală reală vine în Etapa 3.
