import assert from 'node:assert/strict'
import { test } from 'node:test'
import { idea } from './brief.ts'

const data = JSON.stringify({ options: [{ name: '4 A.M. Taxi' }] }), say = (idea: unknown) => JSON.stringify({ idea })

test('an idea of the model is shown only if it stays within the facts', () => {
  assert.equal(idea(say('Record a version of 4 A.M. Taxi with a longer drop.'), data), 'Record a version of 4 A.M. Taxi with a longer drop.')
  assert.ok(idea('```json\n' + say('Cut two new openings and let fans choose.') + '\n```', data))
  assert.equal(idea(say('Expect 300000 plays from a new drop this week.'), data), null)
  assert.equal(idea(say('Post a teaser on Instagram Stories this week.'), data), null)
  assert.equal(idea(say('Ask fans to put more points on a longer drop.'), data), null)
  assert.equal(idea(say('Cut a hook that has a better chance to win.'), data), null)
  assert.equal(idea(say('Drop it and invest in something else instead.'), data, 'rework'), null)
  assert.equal(idea(say(['x']), data), null)
  assert.equal(idea('sorry, no', data), null)
})
