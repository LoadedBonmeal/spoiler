import type { ReactElement } from 'react'
import type { Desk, Market, Snapshot, Text } from '../../shared/game.ts'
import type { Admin as Call } from '../desk.tsx'

/** The contracts between the parts of the admin panel. Frozen: ask before changing a line. */
export type Place = 'today' | 'tests' | 'fans' | 'room'
export type View = 'result' | 'why' | 'who' | 'own' | 'next'
/** What every page of the panel gets. go: to a place, or to a question and one of its views. ai: opens the assistant, with a task if one is named. */
export interface Ctx {
  arena: string; snap: Snapshot; desk: Desk | null; admin: Call; pin: string; online: boolean
  reload: () => Promise<void>
  go: (to: { place?: Place; market?: string; view?: View }) => void
  ai: (task?: string, market?: string) => void
}
/** One company. Overview: its board on Today. Own: its own view of a question, or null where that question has none. */
export interface Brand {
  slug: string; accent: string; own: Text
  Overview: (p: { ctx: Ctx }) => ReactElement | null
  Own: (p: { ctx: Ctx; m: Market }) => ReactElement | null
  has: (m: Market) => boolean          // is there an Own view for this question
}
/** Charts are fluid: as wide as their box. pace 0: no entrance. compact: the phone form. */
export interface ChartBase { m: Market; pace?: number; compact?: boolean }
