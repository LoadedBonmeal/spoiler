import '@fontsource/jersey-25/latin-400.css'
import '@fontsource/jersey-25/latin-ext-400.css'
import '@fontsource-variable/archivo/wght.css'
import './styles.css'
import './glitch.css'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Lang } from '../shared/game.ts'
import { Fan } from './fan.tsx'
import { glitch } from './glitch.ts'
import Home from './home.tsx'
import { I18nContext, makeI18n } from './i18n.ts'
import { setScene } from './kit.tsx'
import { go, usePath } from './nav.ts'
import { store } from './net.ts'
import { Sky } from './sky.tsx'

const Host = lazy(() => import('./host.tsx'))   // phones never download the projector
const Admin = lazy(() => import('./admin/index.tsx'))

function App() {
  const [lang, set] = useState<Lang>(() => {
    return store.get('app:lang') === 'ro' ? 'ro' : 'en'      // English for everybody, until a fan switches
  })
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const i18n = useMemo(() => makeI18n(lang, l => { store.set('app:lang', l); glitch(() => set(l)) }), [lang])
  const [first, second, third] = usePath().split('/').filter(Boolean)
  const host = first === 'admin' || second === 'admin', screen = (first === 'admin' ? second : third) === 'screen'      // the same room on a projector
  // /play, /admin and /m/<anything> all lead to the hall.
  const arena = !first || ['admin', 'play', 'm'].includes(first) ? 'hall' : first.toLowerCase()
  useLayoutEffect(() => { if (first) setScene('sealed') }, [first, host])
  return (
    <I18nContext value={i18n}>
      <Sky />
      {!first ? <Home /> : host ? <Suspense>{screen ? <Host key={arena} arena={arena} /> : <Admin key={arena} arena={arena} />}</Suspense> : <Fan key={arena} arena={arena} />}
    </I18nContext>
  )
}
// A code on the bare address means the hall.
if (location.pathname === '/' && /[?&]k=/.test(location.search)) go(`/hall${location.search}`, true)
createRoot(document.getElementById('root')!).render(<App />)
