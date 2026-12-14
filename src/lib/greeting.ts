/** Salut în funcție de ora zilei. */
export function greetingFor(date: Date): string {
  const h = date.getHours()
  if (h >= 5 && h < 12) return 'Bună dimineața'
  if (h >= 12 && h < 18) return 'Bună ziua'
  if (h >= 18 && h < 23) return 'Bună seara'
  return 'Încă treaz'
}

const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă']
const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']

/** Ex.: „luni, 14 decembrie” */
export function formatDateRo(date: Date): string {
  return `${ZILE[date.getDay()]}, ${date.getDate()} ${LUNI[date.getMonth()]}`
}
