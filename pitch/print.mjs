// Builds the deck, looks for mistakes on every page and prints the two PDFs: node pitch/print.mjs
// A language prints only that one: node pitch/print.mjs en. LOOK=<folder> also writes a picture of every page there. Uses the Chrome of this computer, nothing from the network.
import './build.mjs'
import { mkdirSync, statSync } from 'node:fs'
import { chromium } from '../film/node_modules/playwright-core/index.mjs'

const here = p => new URL(p, import.meta.url).pathname, LOOK = process.env.LOOK, b = await chromium.launch({ channel: 'chrome' })
let wrong = 0
for (const lang of process.argv[2] ? [process.argv[2]] : ['en', 'ro']) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
  p.on('pageerror', e => { wrong++; console.log('PAGE ERROR', e.message) })
  await p.addInitScript(l => { sessionStorage['deck:lang'] = l }, lang)
  await p.goto(`file://${here('./index.html')}`); await p.evaluate(() => ready)
  const n = await p.evaluate(() => pages().length)
  for (let i = 0; i < n; i++) {
    await p.evaluate(i => show(i), i)
    const bad = await p.evaluate(() => {
      const page = pages()[at], out = [], texts = [], W = document.createTreeWalker(page, NodeFilter.SHOW_TEXT), range = document.createRange()
      while (W.nextNode()) {
        const t = W.currentNode, e = t.parentElement; if (!t.textContent.trim() || e.closest('.sr, svg, .none')) continue
        const said = t.textContent.trim().slice(0, 30), px = parseFloat(getComputedStyle(e).fontSize); if (px < 20) out.push(`${px}px: ${said}`)
        range.selectNodeContents(t); const r = range.getBoundingClientRect(); texts.push({ r, said, e })
        if (r.left < 79 || r.right > 1841 || r.top < 20 || r.bottom > 1076) out.push(`outside the margin: ${said} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`)
      }
      const h = page.querySelector('h2'); if (h && h.scrollWidth > 1761) out.push(`title ${h.scrollWidth} wide`)
      const shots = [...page.querySelectorAll('.shot, .at, .body svg:not(.ico)')].map(e => ({ r: e.getBoundingClientRect(), said: e.alt || e.className.baseVal || e.className || 'picture', e }))
      for (const s of shots) if (s.r.left < 79 || s.r.right > 1841 || s.r.top < 36 || s.r.bottom > (s.e.matches('.at') ? 1080 : 1020)) out.push(`picture outside: ${s.said} ${[s.r.left, s.r.top, s.r.right, s.r.bottom].map(Math.round)}`)
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
      texts.forEach((a, i) => { for (const s of shots) if (!a.e.closest('.pins') && hit(a.r, s.r)) out.push(`over a picture: ${a.said}`); for (const c of texts.slice(i + 1)) if (a.e !== c.e && !a.e.contains(c.e) && !c.e.contains(a.e) && a.e.closest('p, b, h2, li, figcaption') !== c.e.closest('p, b, h2, li, figcaption') && hit(a.r, c.r)) out.push(`over each other: ${a.said} / ${c.said}`) })
      const boxes = [...page.querySelectorAll('.list li')]; if (boxes.length > 6) out.push('more than six lines')
      for (const e of boxes) if (e.querySelector('p').getBoundingClientRect().height > 72) out.push(`three lines: ${e.querySelector('b').textContent}`)
      return out
    })
    wrong += bad.length; if (bad.length) console.log(`${lang} ${i + 1}: ${bad.join(' | ')}`)
    if (LOOK) { mkdirSync(LOOK, { recursive: true }); await p.screenshot({ path: `${LOOK}/${lang}-${String(i + 1).padStart(2, '0')}.png` }) }
  }
  const file = here(`./spoiler-deck-${lang}.pdf`)
  await p.pdf({ path: file, width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true, tagged: true, outline: true })
  const mb = statSync(file).size / 1e6; if (mb > 12) wrong++
  console.log(`spoiler-deck-${lang}.pdf: ${n} pages, ${mb.toFixed(1)} MB${mb > 12 ? ', TOO LARGE' : ''}`)
  await p.close()
}
await b.close()
console.log(wrong ? `${wrong} things to repair` : 'nothing to repair'); process.exitCode = wrong ? 1 : 0
