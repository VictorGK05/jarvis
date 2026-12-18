/**
 * Replicile lui Jarvis: politicos, puțin sec, amuzant. Mereu variate.
 * `rng` poate fi înlocuit în teste pentru rezultate deterministe.
 */
export type Rng = () => number

export function pick<T>(arr: readonly T[], rng: Rng = Math.random): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]!
}

export const R = {
  taskAdded: (title: string, when: string, a: string) => [
    `Am adăugat „${title}”${when}, ${a}.`,
    `Notat: „${title}”${when}.`,
    `Gata, „${title}” e pe listă${when}.`,
    `S-a făcut, ${a}. „${title}”${when}.`,
  ],
  taskDone: (title: string, a: string) => [
    `Bifat: „${title}”. Bravo, ${a}.`,
    `„${title}” — finalizat. Încă unul la coș.`,
    `Excelent. „${title}” e istorie.`,
    `Marcat ca făcut. Productivitatea dumneavoastră mă impresionează, ${a}.`,
  ],
  taskDeleted: (title: string) => [
    `Am șters „${title}”. Spuneți „anulează” dacă v-ați răzgândit.`,
    `„${title}” a dispărut de pe listă.`,
    `Șters. „${title}” nu ne mai deranjează.`,
  ],
  notFound: (what: string, a: string) => [
    `Nu găsesc „${what}”, ${a}.`,
    `Am căutat peste tot. „${what}” nu există pe listă.`,
    `Nimic care să semene cu „${what}”, mă tem.`,
  ],
  noteAdded: (title: string) => [
    `Am notat: „${title}”.`,
    `Notiță salvată: „${title}”. Memoria mea e mai bună decât a mea.`,
    `Scris și pus deoparte: „${title}”.`,
  ],
  habitDone: (name: string, streak: number, a: string) => {
    const s = streak === 1 ? 'Prima zi din serie.' : `Serie: ${streak} zile.`
    return [`Bifat „${name}”. ${s}`, `„${name}” — făcut, ${a}. ${s}`, `Excelent. ${s} Nu stricăm seria acum.`]
  },
  focusStart: (min: number, on: string, a: string) => [
    `Focus pornit: ${min} minute${on}. Nu vă deranjez, ${a}.`,
    `${min} minute de concentrare${on}. Ceasul merge.`,
    `Am pornit cronometrul — ${min} minute${on}. Telefonul jos, ${a}.`,
  ],
  focusDone: (min: number, a: string) => [
    `Gata, ${min} minute de focus încheiate. Luați o pauză, ${a}.`,
    `Sesiune completă: ${min} minute. Cinci minute de pauză, apoi reluăm?`,
    `Timpul a expirat. ${min} minute bine folosite, ${a}.`,
  ],
  undo: (label: string) => [`Am anulat: ${label}.`, `Ca și cum nu s-ar fi întâmplat: ${label}.`, `Gata, am dat înapoi: ${label}.`],
  nothingToUndo: (a: string) => [`Nu am nimic de anulat, ${a}.`, 'Istoricul e curat. Nimic de anulat.'],
  emptyDay: (day: string, a: string) => [
    `Nimic programat ${day}, ${a}. Suspect de liniștit.`,
    `${day[0]!.toUpperCase()}${day.slice(1)} e liber. Rar, dar se întâmplă.`,
    `Lista pentru ${day} e goală. Să nu ne obișnuim.`,
  ],
  greeting: (hello: string, a: string) => [
    `${hello}, ${a}. Cu ce vă pot ajuta?`,
    `${hello}. Sistemele sunt online, ${a}.`,
    `${hello}, ${a}. La dispoziția dumneavoastră.`,
  ],
  thanks: (a: string) => ['Cu plăcere.', `Oricând, ${a}.`, 'Pentru asta sunt aici.', 'Nu e nevoie. Dar apreciez.'],
  who: () => [
    'Sunt J.A.R.V.I.S., asistentul personal al lui Vic. Țin evidența taskurilor, notițelor și proiectelor. Fără costume de fier, deocamdată.',
    'J.A.R.V.I.S. — Just A Rather Very Intelligent System. Varianta din Roman, Neamț.',
  ],
  howAreYou: () => ['Toate sistemele funcționează normal. Mulțumesc că întrebați.', 'Excelent. Nicio eroare în consolă — o zi bună pentru un program.', 'Bine. Bateria telefonului dumneavoastră mă îngrijorează mai mult decât starea mea.'],
  jokes: () => [
    'De ce nu se ceartă programatorii cu imprimanta 3D? Pentru că știu că ea are mereu ultimul strat.',
    'Am încercat să spun o glumă despre UDP. Nu sunt sigur că a ajuns.',
    'Un filament PLA intră într-un bar. Barmanul: „De ce ești atât de rigid?”',
    'Câți asistenți virtuali îți trebuie ca să schimbi un bec? Niciunul — îți aduc doar un reminder.',
  ],
  unknown: (a: string) => [
    `Nu sunt sigur că am înțeles, ${a}.`,
    'Hmm. Asta nu e în protocoalele mele, încă.',
    `Scuze, ${a}, comanda mi-a scăpat.`,
    'Nu am prins asta. Poate una dintre acestea?',
  ],
  comingSoon: (what: string, stage: string) => [
    `Modulul de ${what} se instalează în ${stage}. Momentan pot doar să-mi exprim regretul.`,
    `${what[0]!.toUpperCase()}${what.slice(1)}? Vine în ${stage}, domnule. Răbdare.`,
  ],
}
