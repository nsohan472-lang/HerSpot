import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addsLeftToday, cleanName, isUnconfirmed, nearbyDuplicates, placeProblem } from './addPlace.js'

const ok = { name: 'Phoenix Mall, level 2', type: 'venue', lat: 19.0, lng: 72.83 }

test('a complete place passes', () => {
  assert.equal(placeProblem(ok), null)
  assert.equal(placeProblem({ ...ok, fee: 10 }), null)
})

test('names are tidied and must contain letters', () => {
  assert.equal(cleanName('  Dadar   station  '), 'Dadar station')
  assert.match(placeProblem({ ...ok, name: 'ab' }), /Add a name/)
  assert.match(placeProblem({ ...ok, name: '12345' }), /letters/)
  assert.equal(placeProblem({ ...ok, name: 'दादर स्टेशन' }), null)
})

test('type, pin and fee are checked', () => {
  assert.match(placeProblem({ ...ok, type: 'house' }), /kind of place/)
  assert.match(placeProblem({ ...ok, lat: 51.5, lng: -0.1 }), /pin/)
  assert.match(placeProblem({ ...ok, fee: 7 }), /fee/)
})

test('duplicates are washrooms within 60 m, nearest first', () => {
  const items = [
    { id: 'far', lat: 19.01, lng: 72.83 },
    { id: 'b', lat: 19.0004, lng: 72.83 },
    { id: 'a', lat: 19.0001, lng: 72.83 },
  ]
  assert.deepEqual(
    nearbyDuplicates(ok, items).map((x) => x.w.id),
    ['a', 'b'],
  )
})

test('five adds a day per account', () => {
  const now = Date.now()
  const added = [...Array(4)].map((_, i) => ({ uid: 'me', t: now - i * 1000 })).concat([{ uid: 'me', t: now - 2 * 86400e3 }, { uid: 'other', t: now }])
  assert.equal(addsLeftToday(added, 'me', now), 1)
  assert.equal(addsLeftToday([...added, { uid: 'me', t: now }], 'me', now), 0)
})

test('a new place stays "New" until someone else reports on it', () => {
  const w = { id: 'u-1', added: true, uid: 'me' }
  assert.equal(isUnconfirmed(w, []), true)
  assert.equal(isUnconfirmed(w, [{ uid: 'me' }]), true)
  assert.equal(isUnconfirmed(w, [{ uid: 'her' }]), false)
  assert.equal(isUnconfirmed({ id: 'x' }, []), false)
})
