import { PARTNERS, type Partner } from '../shared/game.ts'

export interface Look {
  name: string
  kind: 't_festival' | 't_label' | 't_studio' | 't_talent'
  logo: string
  size: [number, number]       // of the file, so the page knows the height before it loads
  cols: number                 // QR modules across the logo
  wide: number                 // how wide it stands next to the others, so that all five weigh the same
}
/** Logos as the organisers publish them for the event. */
export const LOOK: Record<Partner, Look> = {
  beachplease: { name: 'Beach Please', kind: 't_festival', logo: '/logos/beachplease.png', size: [292, 220], cols: 44, wide: 1 },
  global: { name: 'Global Records', kind: 't_label', logo: '/logos/gr-white.png', size: [420, 52], cols: 92, wide: 1.5 },
  nibiru: { name: 'Nibiru', kind: 't_festival', logo: '/logos/nibiru-white.png', size: [341, 220], cols: 56, wide: 1.08 },
  vidra: { name: 'Vidra Productions', kind: 't_studio', logo: '/logos/vidra.png', size: [420, 147], cols: 60, wide: 1.16 },
  wbt: { name: 'WBT', kind: 't_talent', logo: '/logos/wbt-white.png', size: [420, 206], cols: 48, wide: 1 },
}
export const partner = (slug: string) => (PARTNERS as readonly string[]).includes(slug) ? LOOK[slug as Partner] : null
