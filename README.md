# J.A.R.V.I.S.

Asistentul personal al lui Vic: o aplicație web în limba română, inspirată de Jarvis din Iron Man.
Merge pe telefon și pe PC, se instalează ca aplicație (PWA), funcționează și **offline** și se
**sincronizează** între dispozitive prin contul Google.

**Site:** https://victorgk05.github.io/jarvis/

## Ce face
| Modul | Pe scurt |
|---|---|
| **Acasă** | salut după ora zilei, câmp de comenzi + microfon, reactor animat, „continuă de unde ai rămas” |
| **Briefing** | o dată pe zi: vremea, taskurile de azi, restanțele, obiceiurile, focusul de ieri, ultimul proiect; poate fi citit cu voce |
| **Taskuri** | Azi / Următoarele / Toate / Finalizate, prioritate, termen cu oră, subtaskuri, recurență zilnică/săptămânală |
| **Proiecte** | culoare, status, progres; taskurile și notițele fiecărui proiect |
| **Notițe** | markdown, etichete, fixare, căutare fără diacritice, salvare automată |
| **Obiceiuri** | bifare zilnică, serii 🔥, record, heatmap pe 16 săptămâni |
| **Focus** | pomodoro 15/25/50 min, cronometrul merge pe orice pagină, statistici săptămânale |
| **Vreme** | Open-Meteo pentru Roman: acum, pe ore, 7 zile, sfaturi (umbrelă, polei, caniculă) |
| **Design 3D** | 10 șabloane parametrice (cutie, organizator, suport telefon, cârlig…) + **modele libere** (orice obiect sau matriță, generat de AI din descriere, cu găuri/cavități), vizualizare 3D, slidere, materiale, masă/cost/timp, export STL |
| **Căutare** | în toate modulele, tolerează greșeli mici (Ctrl+K sau „/”) |
| **Dispozitive** | ce dispozitive folosești și unde ai rămas pe fiecare |
| **Setări** | cont Google și sincronizare, nume, adresare, voce, sunete, ora briefingului, preț filament, backup |

## Instalare pe telefon / PC
- **Android (Chrome):** deschideți site-ul → meniul ⋮ → **Instalați aplicația** (sau „Adăugați pe ecranul de pornire”).
- **iPhone (Safari):** butonul Partajare → **Adăugați pe ecranul principal**.
- **PC (Chrome / Edge):** iconița de instalare din bara de adrese.

Aplicația se actualizează singură la următoarea deschidere după fiecare versiune nouă.

## Comenzi (text sau voce)
Se scriu în câmpul de pe Acasă sau se spun după apăsarea microfonului. Diacriticele sunt opționale, greșelile mici sunt tolerate,
iar „Jarvis, te rog…” e ignorat.

| Ce vreți | Exemple |
|---|---|
| task nou | „adaugă task cumpără filament mâine la 5”, „amintește-mi vineri să sun la bancă” |
| bifare / ștergere | „bifează cumpără filament”, „am terminat cu …”, „șterge taskul …” |
| ce am de făcut | „ce am azi”, „ce am mâine”, „ce mai am de făcut la Kuma” |
| proiecte | „adaugă la proiectul Kuma: comandă cutii” |
| notițe | „notează idee pentru Roblox: …” |
| vreme | „cum e vremea”, „va ploua mâine?” |
| obiceiuri | „bifează obiceiul sport”, „am făcut sport” |
| focus | „pornește focus 25 minute”, „oprește focusul” |
| briefing | „briefing”, „raportul zilei” |
| căutare | „caută filament”, „unde am scris despre Kuma” |
| design 3D | „vreau să fac un proiect: un suport de telefon”, „mai înalt cu 2 cm”, „pereți de 3 mm”, „fă-l din PETG”, „cât costă”, „exportă STL” |
| navigare | „deschide notițele”, „unde am rămas” |
| backup | „fă un backup” |
| anulare | „anulează” |

Date și ore înțelese: azi, mâine, poimâine, diseară, zilele săptămânii, „la 5” (→ 17:00), „la 17:30”, „și jumătate”,
„peste 2 ore”, „pe 20 decembrie”, „20.12”.

**Voce:** recunoașterea vorbirii merge în Chrome (Android/PC) și cere internet; pe iPhone poate lipsi, caz în care
microfonul devine tastatură. Răspunsurile sunt citite cu o voce românească, dacă dispozitivul are una.

## Mod AI (opțional)
Setări → **Mod AI**: alegeți furnizorul și lipiți cheia API, apoi apăsați „Testează conexiunea”.
- **Gemini** este gratuit, cu o cheie din [Google AI Studio](https://aistudio.google.com). Este varianta implicită.
- **Claude Haiku 5.5** este ieftin, iar **Claude Sonnet 5.5** e pentru lucruri grele. Cheia se ia din [console.anthropic.com](https://console.anthropic.com).

**Ce trece prin AI:** „Tot” (implicit) trimite fiecare mesaj la AI, care înțelege orice formulare și alege acțiunea. Acțiunile
se fac tot local, pe datele dumneavoastră. Fără internet sau dacă AI-ul nu răspunde, Jarvis folosește parserul local, ca înainte.
„Doar ce nu înțeleg” trimite la AI doar ce nu înțelege parserul: o formulare liberă
(„ar trebui să nu uit de telefonul la bancă”), întrebări generale („la ce temperatură usuc PLA?”) sau un obiect 3D fără șablon
(„vreau să fac ceva pentru șuruburi”, „fă-mi o matriță pentru o bilă de 4 cm”): AI-ul alege un șablon sau construiește un model liber
pe care îl ajustați din slidere sau prin chat („adaugă 4 găuri de 5 mm”). Răspunsurile AI sunt marcate cu **AI**.
Cheia rămâne doar pe dispozitivul pe care a fost introdusă: nu se sincronizează și nu ajunge în cod.

## Datele dumneavoastră
- **Fără cont:** totul stă local, în browser (IndexedDB). Merge complet offline.
- **Cu cont Google** (Setări → Cont și sincronizare): datele sunt în Firebase Firestore și apar pe toate dispozitivele în câteva
  secunde. Offline se lucrează în continuare, iar modificările pleacă la reconectare. La prima conectare de pe un dispozitiv, datele
  locale sunt urcate în cont, fără dubluri. La conflicte câștigă ultima modificare.
- Fiecare cont își vede doar datele lui (regulile din [`firestore.rules`](firestore.rules)).
- **Backup:** Setări → Backup → export JSON / import (îmbinare sau înlocuire). Briefingul vă amintește dacă backupul e mai vechi de 14 zile.

## Dezvoltare
Necesită Node.js 22+.
```bash
npm install
npm run dev     # server local (http://localhost:5173/jarvis/)
npm test        # teste (Vitest)
npm run build   # build de producție în dist/
```

**Firebase (opțional):** configurația web stă în `.env.production` (e publică; accesul e protejat de login și de reguli).
Pentru alt proiect Firebase, copiați [`.env.example`](.env.example) și completați valorile `VITE_FIREBASE_*`.
Fără ele, aplicația rulează doar local. Regulile se publică din consola Firebase → Firestore → Rules (conținutul din `firestore.rules`).

**Deploy:** la fiecare push pe `main`, GitHub Actions ([`deploy.yml`](.github/workflows/deploy.yml)) rulează testele, face build-ul
și publică pe GitHub Pages.

## Structura
```
src/
├─ app/        layout, navigare, contextele pentru creier / focus / dispozitive
├─ modules/    câte un folder per modul; registry.ts = lista modulelor (navigația se construiește singură)
├─ brain/      „creierul” fără AI: parser (română, date, toleranță la greșeli), executor, răspunsuri, undo
├─ ai/         mod AI opțional (Gemini / Claude) pentru ce nu înțelege parserul
├─ data/       modele + interfețe (repos.ts); local/ = Dexie, firebase/ = Firestore; UI-ul folosește doar useRepos()
├─ design/     geometrie, șabloane parametrice, materiale, estimări, STL
├─ voice/      recunoaștere + sinteză vocală
├─ services/   vreme (Open-Meteo)
├─ ui/         componente comune (Reactor, Modal…)
└─ lib/        utilitare (format, text, dispozitiv, sunete…)
```
Un test de arhitectură verifică faptul că interfața nu importă direct Dexie sau Firebase. Detalii despre plan și decizii sunt în
[`docs/PLAN.md`](docs/PLAN.md), iar starea proiectului în [`PROGRESS.md`](PROGRESS.md).

## Tehnologii
React 19 · TypeScript · Vite · Tailwind 4 · Framer Motion · vite-plugin-pwa · Dexie · Firebase (Auth + Firestore, plan gratuit Spark) ·
three.js · Web Speech API · Open-Meteo · Gemini / Claude API (opțional) · Vitest. Totul e gratuit (AI-ul Claude e opțional și plătit), fără chei secrete în cod.
