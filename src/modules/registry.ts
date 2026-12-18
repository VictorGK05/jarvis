import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { IconName } from '../ui/Icon'

/**
 * Registrul modulelor. Un modul nou (ex. filament 3D, comenzi Kuma)
 * = un folder în src/modules/ + o intrare aici. Navigația se construiește automat.
 */
export interface ModuleDef {
  id: string
  path: string
  title: string
  icon: IconName
  /** 'primary' = în bara de jos pe mobil; 'more' = în meniul „Mai mult” */
  nav: 'primary' | 'more' | 'hidden'
  Component: LazyExoticComponent<ComponentType>
}

/** Pagină temporară pentru modulele care vin în etapele următoare. */
const soon = (title: string, stage: string) =>
  lazy(async () => {
    const { default: Placeholder } = await import('./placeholder/Placeholder')
    return { default: () => createElement(Placeholder, { title, stage }) }
  })

export const modules: ModuleDef[] = [
  { id: 'home', path: '/', title: 'Acasă', icon: 'home', nav: 'primary', Component: lazy(() => import('./home/HomePage')) },
  { id: 'tasks', path: '/taskuri', title: 'Taskuri', icon: 'tasks', nav: 'primary', Component: lazy(() => import('./tasks/TasksPage')) },
  { id: 'notes', path: '/notite', title: 'Notițe', icon: 'notes', nav: 'primary', Component: lazy(() => import('./notes/NotesPage')) },
  { id: 'note', path: '/notite/:id', title: 'Notiță', icon: 'notes', nav: 'hidden', Component: lazy(() => import('./notes/NoteEditor')) },
  { id: 'projects', path: '/proiecte', title: 'Proiecte', icon: 'projects', nav: 'more', Component: lazy(() => import('./projects/ProjectsPage')) },
  { id: 'project', path: '/proiecte/:id', title: 'Proiect', icon: 'projects', nav: 'hidden', Component: lazy(() => import('./projects/ProjectDetail')) },
  { id: 'habits', path: '/obiceiuri', title: 'Obiceiuri', icon: 'habits', nav: 'more', Component: lazy(() => import('./habits/HabitsPage')) },
  { id: 'focus', path: '/focus', title: 'Focus', icon: 'focus', nav: 'more', Component: lazy(() => import('./focus/FocusPage')) },
  { id: 'weather', path: '/vreme', title: 'Vreme', icon: 'weather', nav: 'more', Component: lazy(() => import('./weather/WeatherPage')) },
  { id: 'design', path: '/design3d', title: 'Design 3D', icon: 'design', nav: 'more', Component: lazy(() => import('./design/DesignsPage')) },
  { id: 'design-detail', path: '/design3d/:id', title: 'Design', icon: 'design', nav: 'hidden', Component: lazy(() => import('./design/DesignDetail')) },
  { id: 'search', path: '/cautare', title: 'Căutare', icon: 'search', nav: 'more', Component: lazy(() => import('./search/SearchPage')) },
  { id: 'devices', path: '/dispozitive', title: 'Dispozitive', icon: 'devices', nav: 'more', Component: soon('Dispozitive', 'Etapa 5') },
  { id: 'settings', path: '/setari', title: 'Setări', icon: 'settings', nav: 'more', Component: lazy(() => import('./settings/SettingsPage')) },
]
