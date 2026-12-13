// The admin panel of one room: the sign-in, then the stage (../host.tsx). The big screen, the same stage without the tools, is open to everybody.
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import type { Market } from '../../shared/game.ts'
import Host from '../host.tsx'
import { useI18n } from '../i18n.ts'
import { dissolve, setScene, Win } from '../kit.tsx'
import { pin as held } from '../nav.ts'
import { useLive } from '../net.ts'
import { SignIn } from './signin.tsx'

export default function Admin({ arena, big }: { arena: string; big: boolean }) {
  const { t } = useI18n(), [pin, setPin] = useState(held.get), { snap, online, missing } = useLive(arena, 'stage')
  const enter = useCallback((v: string) => { held.set(v); dissolve(() => setPin(v)) }, []), out = useCallback(() => enter(''), [enter]), inside = big || !!pin
  useLayoutEffect(() => { if (!inside) setScene('sealed') }, [inside])
  useEffect(() => () => { document.title = 'SPOILER' }, [])
  if (missing) return <main className="notice"><Win title={t('unknown')} tone="paper" /></main>
  if (inside) return <Host key={String(big)} arena={arena} pin={pin} snap={snap} online={online} big={big} onOut={out} />
  return <SignIn arena={arena} light={snap?.markets.filter(x => x.status === 'open').reduce<Market | undefined>((a, x) => (!a || x.history.length > a.history.length ? x : a), undefined)} onIn={enter} />
}
