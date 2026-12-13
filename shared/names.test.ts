import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanName, sameName } from './names.ts'

test('names are cleaned, and what does not belong on a projector is refused', () => {
  assert.equal(cleanName('  ștefan   cel mic '), 'ȘTEFAN CEL MIC')
  for (const ok of ['Curcubeu', 'Security', 'Pulover', 'DJ Scut', 'Cocktail', 'Analog', 'Bass 303', 'Țânțar']) assert.ok(cleanName(ok), ok)
  for (const bad of ['', 'x', '1234', 'a'.repeat(17), 'me@mail.ro', '0722 123 456', '<b>hi</b>', 'fuck you', 'f u c k', 'pizd4', 'M U I E', 'sh1t', 'Admin', 'Beach Please', 'prostul', 5, null]) assert.equal(cleanName(bad), null, String(bad))
  assert.ok(sameName('Ana Maria', 'ANAMARIA') && !sameName('Ana', 'Anna'))
})
