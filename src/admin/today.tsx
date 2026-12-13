// Which tests can be decided now, and what a decision is about.
import { leader, type Market } from '../../shared/game.ts'

export const ready = (m: Market) => m.status === 'open' && !!m.pulse && m.pulse.verdict.v !== 'wait'
/** The option a decision is about, or the one in front. */
export const about = (m: Market) => (m.status === 'open' && m.pulse?.verdict.o != null ? m.outcomes[m.pulse.verdict.o] : leader(m))
/** The open tests that can be decided: the most solid first, then the one with the most fans behind it. */
export const toDecide = (all: Market[]) => all.filter(ready).sort((a, b) => (b.pulse!.verdict.hold ?? -1) - (a.pulse!.verdict.hold ?? -1) || b.pulse!.trusted - a.pulse!.trusted)
