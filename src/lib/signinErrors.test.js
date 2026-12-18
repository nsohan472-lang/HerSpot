import { test } from 'node:test'
import assert from 'node:assert/strict'
import { authError, phoneProblem, typingHint } from './signinErrors.js'

test('a real-looking number passes', () => {
  assert.equal(phoneProblem('9167160621'), null)
  assert.equal(phoneProblem('7021345689'), null)
})

test('numbers that cannot be Indian mobiles are caught while typing', () => {
  assert.match(typingHint('5').title, /not a mobile/)
  assert.match(phoneProblem('0123456789').title, /not a mobile/)
  assert.equal(typingHint(''), null)
  assert.equal(typingHint('9'), null)
})

test('short numbers say how many digits she has', () => {
  assert.match(phoneProblem('98765').body, /entered 5/)
})

test('placeholder, repeated and sequential numbers look made up', () => {
  for (const n of ['9876543210', '9999999999', '6789012345', '7777777777', '8901234567']) {
    assert.match(phoneProblem(n).title, /made up/, n)
  }
})

test('Firebase errors map to clear messages with a next step', () => {
  assert.equal(authError({ code: 'auth/invalid-phone-number' }).action, 'edit')
  assert.equal(authError({ code: 'auth/code-expired' }).action, 'resend')
  assert.equal(authError({ code: 'auth/network-request-failed' }).action, 'retry')
  assert.equal(authError({ code: 'auth/captcha-check-failed' }).action, 'reload')
  assert.match(authError({ code: 'auth/invalid-verification-code' }).title, /didn't match/)
  assert.match(authError({ message: 'Firebase: Error (auth/internal-error).' }).title, /Something went wrong/)
  assert.match(authError(new Error('In demo mode the code is 123456.')).body, /123456/)
})
