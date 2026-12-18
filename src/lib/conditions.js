export const CONDITIONS = [
  { key: 'clean', label: 'Clean', hi: 'सफ़ाई', help: 'The toilet and floor looked clean.' },
  { key: 'water', label: 'Water', hi: 'पानी', help: 'The tap or flush had running water.' },
  { key: 'lock', label: 'Lock works', hi: 'कुंडी', help: 'The door locked properly from inside.' },
  { key: 'light', label: 'Light', hi: 'रोशनी', help: 'There was enough light inside.' },
  { key: 'pads', label: 'Pad vending', hi: 'पैड मशीन', help: 'A sanitary pad vending machine that works.' },
  { key: 'safe', label: 'Felt safe', hi: 'सुरक्षा', help: 'She felt safe going in and coming out.' },
  { key: 'baby', label: 'Baby care room', hi: 'बेबी केयर रूम', help: 'A clean room or space to feed or change a baby.' },
]

// Pastel tile behind each condition's icon (identity, not status).
export const CONDITION_TILE = {
  clean: 'var(--tile-lilac)',
  water: 'var(--tile-sky)',
  lock: 'var(--tile-butter)',
  light: 'var(--tile-sun)',
  pads: 'var(--tile-pink)',
  safe: 'var(--tile-mint)',
  baby: 'var(--tile-peach)',
}

export const TYPE_ICON = { public: 'pin', railway: 'train', partner: 'store', cafe: 'cup', venue: 'store' }

export const FILTERS = ['clean', 'water', 'lock', 'pads', 'baby']

export const KEY_CONDITIONS = ['water', 'clean', 'lock']

export const VALUE_LABEL = {
  yes: 'Yes',
  no: 'No',
  mixed: 'Mixed reports',
  unknown: 'Not yet checked',
}

export const VALUE_LABEL_HI = {
  yes: 'हाँ',
  no: 'नहीं',
  mixed: 'मिली-जुली रिपोर्ट',
  unknown: 'अभी जाँच नहीं हुई',
}

// One word, for the map and list where space is tight.
export const OVERALL_SHORT = {
  good: 'Good',
  bad: 'Problem',
  mixed: 'Mixed',
  unknown: 'Unchecked',
}

export const OVERALL_LABEL = {
  good: 'Looks good today',
  bad: 'Problem reported',
  mixed: 'Mixed reports',
  unknown: 'Not yet checked',
}

export const TYPE_LABEL = {
  public: 'Public',
  railway: 'Railway / metro',
  partner: 'Partner venue',
  cafe: 'Café / restaurant',
  venue: 'Shop / mall / hotel',
}

// Shown only when a washroom charges a fee.
export const feeLabel = (w) => (w.fee ? `Paid · ₹${w.fee}` : null)
