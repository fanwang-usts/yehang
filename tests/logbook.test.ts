import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAvailable, nextFlight, readLogbook, recordFlight } from '../src/logbook.ts'
import { FLIGHTS } from '../src/route.ts'

test('logbook migrates old patrols and unlocks one flight at a time', () => {
  const [coast, rain, dawn] = FLIGHTS
  const first = readLogbook(null, '1 分 27 秒')
  assert.deepEqual(first, { coast: 87 })
  assert.equal(nextFlight(first), rain)
  assert.equal(isAvailable(coast, first), true)
  assert.equal(isAvailable(dawn, first), false)
  assert.equal(recordFlight(dawn, 10, first), first)

  const second = recordFlight(rain, 25, first)
  const finished = recordFlight(dawn, 35, second)
  assert.deepEqual(readLogbook(JSON.stringify(finished), null), finished)
  assert.equal(nextFlight(finished), undefined)
  assert.deepEqual(readLogbook('{"rain":22}', null), {})
})
