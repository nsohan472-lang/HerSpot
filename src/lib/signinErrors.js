// Sign-in messages: what went wrong, in plain words, and the one thing she can do next.
// Each message is { title, body, action } where action is 'edit' | 'retry' | 'resend' | 'reload' | null.
//
// No app can tell whether a number is in use before sending an SMS (that needs a paid carrier lookup).
// So we catch it in three layers: the number's shape (here), Firebase rejecting it (authError), and
// "no SMS arrived" on the code screen (NO_SMS).

const PLACEHOLDERS = new Set(['9876543210', '9999999999', '9123456789', '9012345678', '6789012345'])

function isSequence(d) {
  const up = '01234567890123456789'
  const down = '98765432109876543210'
  return up.includes(d) || down.includes(d)
}

// Shown while she types: only the problems that are already certain.
export function typingHint(phone) {
  if (phone.length > 0 && !/^[6-9]/.test(phone)) {
    return { title: "That's not a mobile number", body: 'Indian mobile numbers start with 6, 7, 8 or 9.', action: null }
  }
  return null
}

// Checked when she taps Send code.
export function phoneProblem(phone) {
  const hint = typingHint(phone)
  if (hint) return hint
  if (phone.length !== 10) {
    return { title: 'A few digits are missing', body: `Mobile numbers have 10 digits. You've entered ${phone.length}.`, action: null }
  }
  if (/^(\d)\1{9}$/.test(phone) || isSequence(phone) || PLACEHOLDERS.has(phone)) {
    return { title: 'This number looks made up', body: "Please enter your own mobile number. We'll send a code to it.", action: 'edit' }
  }
  return null
}

export const NO_SMS = {
  title: 'No SMS yet?',
  body: "If the number is wrong or not in use, the code can't reach you. Check it, or ask for a new code.",
  action: 'edit',
}

const GENERIC = { title: 'Something went wrong', body: 'Please try again in a moment.', action: 'retry' }

// Firebase Auth errors, turned into words she can act on.
export function authError(e) {
  const code = e?.code || ''
  const map = [
    [['invalid-phone-number', 'missing-phone-number'], { title: "We couldn't reach this number", body: 'Please check the 10 digits and try again.', action: 'edit' }],
    [['too-many-requests'], { title: 'Too many tries', body: "For your safety we've paused codes for this number. Please try again in a few minutes.", action: null }],
    [['network-request-failed'], { title: "You're offline", body: 'Check your internet connection and try again.', action: 'retry' }],
    [['quota-exceeded', 'billing'], { title: "We couldn't send the SMS", body: 'Our message service is busy. Please try again in a minute.', action: 'retry' }],
    [['captcha-check-failed', 'invalid-app-credential', 'recaptcha'], { title: "We couldn't check this device", body: 'Please reload the page and try again.', action: 'reload' }],
    [['invalid-verification-code'], { title: "That code didn't match", body: 'Check the 6 digits in the SMS from HerSpot and type them again.', action: null }],
    [['code-expired', 'session-expired'], { title: 'That code has expired', body: 'Codes only work for a few minutes. Ask for a new one.', action: 'resend' }],
    [['user-disabled'], { title: 'This account is paused', body: 'Please contact us if you think this is a mistake.', action: null }],
  ]
  for (const [keys, msg] of map) if (keys.some((k) => code.includes(k))) return msg
  // Demo mode throws plain errors with a readable message.
  if (e?.message && !e.message.startsWith('Firebase')) return { title: 'Please check', body: e.message, action: null }
  return GENERIC
}
