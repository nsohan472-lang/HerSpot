export const CONDITIONS = [
  { key: 'clean', label: 'Clean', hi: 'सफ़ाई', help: 'The toilet and floor looked clean.' },
  { key: 'water', label: 'Water', hi: 'पानी', help: 'The tap or flush had running water.' },
  { key: 'lock', label: 'Lock works', hi: 'कुंडी', help: 'The door locked properly from inside.' },
  { key: 'light', label: 'Light', hi: 'रोशनी', help: 'There was enough light inside.' },
  { key: 'padBin', label: 'Pad bin', hi: 'पैड डस्टबिन', help: 'A covered bin for sanitary pads.' },
  { key: 'safe', label: 'Felt safe', hi: 'सुरक्षा', help: 'She felt safe going in and coming out.' },
  { key: 'baby', label: 'Baby care room', hi: 'बेबी केयर रूम', help: 'A clean room or space to feed or change a baby.' },
  { key: 'free', label: 'Free to use', hi: 'मुफ़्त', help: '"No" means there is a small fee (pay and use).' },
]

// Pastel tile behind each condition's icon (identity, not status).
export const CONDITION_TILE = {
  clean: 'var(--tile-lilac)',
  water: 'var(--tile-sky)',
  lock: 'var(--tile-butter)',
  light: 'var(--tile-sun)',
  padBin: 'var(--tile-pink)',
  safe: 'var(--tile-mint)',
  baby: 'var(--tile-peach)',
  free: 'var(--tile-lime)',
}

export const TYPE_ICON = { public: 'pin', railway: 'train', partner: 'store' }

export const FILTERS = ['clean', 'water', 'lock', 'padBin', 'baby', 'free']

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
}
