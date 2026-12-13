// node --test src/admin/wish.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Task } from '../../shared/tasks.ts'
import { themeOf, wishOf } from './wish.ts'

const card = (id: string, kind: Task['kind'], en: string, ro: string): Task => ({ id, kind, icon: '', title: { en, ro }, about: { en: '', ro: '' }, own: false, market: null, markets: [], pick: null })
const tasks = [card('pitch', 'text', 'Pitch for playlists and radio', 'Prezentare pentru playlisturi și radio'), card('cutsheet', 'text', 'Trailer cut sheet', 'Fișă de montaj pentru trailer'), card('free', 'test', 'Ask fans anything', 'Întreabă fanii orice'),
  card('close', 'act', 'Close and announce the winner', 'Închide și anunță câștigătoarea'), card('rematch', 'test', 'Rematch', 'Revanșă'), card('daily', 'act', 'Make it today’s challenge', 'Fă din ea provocarea zilei'), card('reward', 'act', 'Set up a reward', 'Pregătește o recompensă'), card('report', 'text', 'Report for the team', 'Raport pentru echipă')]
const at = (q: string) => wishOf(q, tasks)?.id ?? 'chat'

test('a wish goes to its task, a question to the chat', () => {
  for (const [q, id] of [
    ['make a test about the encore', 'free'], ['Fă un test despre bis', 'free'], ['Can you make a test about the poster?', 'free'], ['ask the fans if they want a second night', 'free'], ['Vreau un test nou despre prețul biletului', 'free'], ['new test: which opener?', 'free'],
    ['write the report', 'report'], ['Scrie raportul', 'report'], ['Close the question and announce it', 'close'], ['închide întrebarea', 'close'], ['rematch of the top two', 'rematch'], ['Fă o revanșă', 'rematch'], ['set up a reward for tonight', 'reward'],
    ['write the trailer cut sheet', 'cutsheet'], ['Scrie prezentarea pentru playlisturi', 'pitch'],
    ['why should we invest?', 'chat'], ['Who is winning?', 'chat'], ['De ce să investim?', 'chat'], ['Can we trust this result?', 'chat'], ['What should we do now?', 'chat'], ['Which test is the most solid?', 'chat'], ['Facebook or TikTok?', 'chat'], ['Rezumă-mi toate întrebările.', 'chat'], ['Poți să-mi explici rezultatul?', 'chat'], ['test results?', 'chat'],
  ] as const) assert.equal(at(q), id, q)
})
test('what a wished test is about', () => {
  assert.equal(themeOf('make a test about the encore'), 'The encore')
  assert.equal(themeOf('Fă un test despre bis'), 'Bis')
  assert.equal(themeOf('ask the fans if they want a second night'), 'If they want a second night')
  assert.equal(themeOf('which opener?'), 'Which opener?')
})
