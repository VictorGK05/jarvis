import type { Repos } from '../data/repos'
import { endOfDay, filterTasks, isOverdue, sortTasks, startOfDay } from '../data/logic/tasks'
import { addDays, currentStreak, dateKey, dueToday } from '../data/logic/habits'
import { formatMinutes, minutesOn } from '../data/logic/focus'
import { formatDue } from '../lib/format'
import { formatDateRo, greetingFor } from '../lib/greeting'
import { advice, describe, type Forecast } from '../services/weather'

export interface BriefingLine { icon: string; title: string; text: string; link?: string }

export interface Briefing {
  greeting: string
  date: string
  lines: BriefingLine[]
  /** textul complet pentru „Citește-mi” / răspunsul la „briefing” */
  speech: string
}

/** Briefingul zilei, din datele existente. Vremea e opțională (fără internet → lipsește). */
export async function buildBriefing(repos: Repos, now: number, forecast?: Forecast): Promise<Briefing> {
  const s = await repos.settings.get()
  const a = s.addressAs === 'Vic' ? s.displayName : 'domnule'
  const d = new Date(now)
  const greeting = `${greetingFor(d)}, ${a}`
  const lines: BriefingLine[] = []

  // vreme
  const today = forecast?.daily.find((x) => x.date === dateKey(now))
  if (forecast && today) {
    lines.push({
      icon: describe(today.code).icon, title: 'Vreme', link: '/vreme',
      text: `${describe(today.code).text}, între ${Math.round(today.tMin)} și ${Math.round(today.tMax)} de grade. ${advice(today)[0]}`,
    })
  }

  // taskuri
  const tasks = (await repos.tasks.list()).filter((t) => !t.done)
  const overdue = tasks.filter((t) => isOverdue(t, now) && t.dueAt! < startOfDay(now))
  const todays = sortTasks(filterTasks(tasks, 'azi', now).filter((t) => t.dueAt !== undefined && t.dueAt >= startOfDay(now)))
  if (todays.length || overdue.length) {
    const parts: string[] = []
    if (todays.length) {
      const shown = todays.slice(0, 3).map((t) => (t.hasTime ? `${t.title} (${formatDue(t.dueAt!, true, now).split(' ').at(-1)})` : t.title))
      parts.push(`${todays.length === 1 ? 'un task' : `${todays.length} taskuri`} azi: ${shown.join('; ')}${todays.length > 3 ? ` și încă ${todays.length - 3}` : ''}.`)
    }
    if (overdue.length) parts.push(`${overdue.length === 1 ? 'Un task restant' : `${overdue.length} taskuri restante`}: ${overdue.slice(0, 2).map((t) => t.title).join('; ')}.`)
    const text = parts.join(' ')
    lines.push({ icon: '📋', title: 'Taskuri', text: text[0]!.toUpperCase() + text.slice(1), link: '/taskuri' })
  } else {
    const tomorrow = tasks.filter((t) => t.dueAt !== undefined && t.dueAt >= startOfDay(addDays(now, 1)) && t.dueAt <= endOfDay(addDays(now, 1)))
    lines.push({ icon: '📋', title: 'Taskuri', text: `Nimic programat azi.${tomorrow.length ? ` Mâine: ${tomorrow.length === 1 ? 'un task' : `${tomorrow.length} taskuri`}.` : ''}`, link: '/taskuri' })
  }

  // obiceiuri
  const habits = dueToday(await repos.habits.list(), now)
  if (habits.length) {
    const logs = await repos.habitLogs.list()
    const day = dateKey(now)
    const left = habits.filter((h) => !logs.some((l) => l.habitId === h.id && l.date === day))
    const best = habits.map((h) => ({ h, s: currentStreak(h, logs, now) })).sort((x, y) => y.s - x.s)[0]!
    const streak = best.s >= 2 ? ` Cea mai lungă serie: ${best.h.name}, ${best.s} zile.` : ''
    lines.push({
      icon: '🔥', title: 'Obiceiuri', link: '/obiceiuri',
      text: left.length ? `De bifat azi: ${left.map((h) => h.name).join(', ')}.${streak}` : `Toate obiceiurile de azi sunt bifate.${streak}`,
    })
  }

  // focus ieri
  const sessions = await repos.focus.list()
  const yesterday = minutesOn(sessions, dateKey(addDays(now, -1)))
  if (yesterday > 0) lines.push({ icon: '⏱️', title: 'Focus', text: `Ieri: ${formatMinutes(yesterday)} de focus.`, link: '/focus' })

  // proiectul la care ați lucrat ultima dată
  const projects = (await repos.projects.list()).filter((p) => p.status === 'activ' && p.lastOpenedAt)
  const last = projects.sort((x, y) => y.lastOpenedAt! - x.lastOpenedAt!)[0]
  if (last) {
    const open = tasks.filter((t) => t.projectId === last.id)
    lines.push({
      icon: '🚀', title: 'Proiect', link: `/proiecte/${last.id}`,
      text: `Ultima dată ați lucrat la ${last.name}${open.length ? ` — mai sunt ${open.length} ${open.length === 1 ? 'task' : 'taskuri'}` : ''}.`,
    })
  }

  // amintire de backup (dacă există date și ultimul backup e vechi)
  const DAYS14 = 14 * 86400000
  if ((tasks.length || (await repos.notes.list()).length) && (!s.lastBackupAt || now - s.lastBackupAt > DAYS14)) {
    lines.push({ icon: '💾', title: 'Backup', link: '/setari', text: s.lastBackupAt ? `Ultimul backup e de acum ${Math.round((now - s.lastBackupAt) / 86400000)} zile. Spuneți „fă un backup”.` : 'Nu ați făcut încă niciun backup. Spuneți „fă un backup”.' })
  }

  const date = formatDateRo(d)
  const speech = `${greeting}. Astăzi e ${date}. ${lines.map((l) => (l.title !== 'Vreme' ? l.text : `Vremea: ${l.text}`)).join(' ')}`
  return { greeting, date, lines, speech }
}

/** Briefingul apare automat la prima deschidere din zi, după ora setată. */
export const briefingDue = (lastBriefingDate: string | undefined, briefingHour: number, now: number) =>
  lastBriefingDate !== dateKey(now) && new Date(now).getHours() >= briefingHour
