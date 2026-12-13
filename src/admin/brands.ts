import beachplease from './brand/beachplease.tsx'
import global from './brand/global.tsx'
import nibiru from './brand/nibiru.tsx'
import vidra from './brand/vidra.tsx'
import wbt from './brand/wbt.tsx'
import type { Brand } from './types.ts'

export const BRANDS: Record<string, Brand> = { beachplease, global, nibiru, vidra, wbt }
/** A room without a company has the same panel, without a board of its own. */
const plain: Brand = { slug: '', accent: '#f2efe8', own: { en: '', ro: '' }, Overview: () => null, Own: () => null, has: () => false }
export const brandOf = (arena: string): Brand => (Object.hasOwn(BRANDS, arena) ? BRANDS[arena] : plain)
