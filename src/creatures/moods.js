// Moods recognised in prompts. A mood selects a signature action or posture the
// creature shows after its build replay and when the player presses Space in play mode.

const W = (s) => new RegExp(`\\b(?:${s})\\b`, 'i');

export const MOODS = [
  {
    id: 'playful', label: 'Playful',
    re: W('playful|happy|cheerful|joyful|excited|bouncy|energetic|lively|jolly|merry|frisky|silly|goofy|funny|clumsy|derpy|frolicking'),
    library: ['playbow', 'frolic', 'binky', 'jump', 'pounce', 'thump', 'greet', 'attack'],
    custom: ['bark', 'wave', 'spin', 'clean', 'flutter', 'buffet', 'display'],
  },
  {
    id: 'friendly', label: 'Friendly',
    re: W('friendly|gentle|sweet|affectionate|peaceful|serene|tame|kind|docile|loving|cuddly|social|calm|content'),
    library: ['greet', 'slowblink', 'groom', 'nuzzle', 'bleat', 'loaf', 'frolic', 'jump'],
    custom: ['wave', 'bark', 'clean', 'psi', 'flutter', 'display', 'buffet', 'spin'],
  },
  {
    id: 'fierce', label: 'Fierce',
    re: W('fierce|angry|mad|aggressive|ferocious|savage|wild|dangerous|vicious|mean|grumpy|hostile|deadly|furious|raging|predator|hunting|snarling'),
    library: ['attack', 'roar', 'rear', 'strike', 'pounce', 'jump'],
    custom: ['roar', 'shriek', 'threat', 'attack', 'fire', 'strike', 'beam', 'bark', 'buffet', 'spin'],
  },
  {
    id: 'sleepy', label: 'Sleepy',
    re: W('sleepy|tired|lazy|drowsy|snoozy|dreamy|sluggish|weary|relaxed|asleep|sleeping|snoozing'),
    library: ['sleep', 'lie', 'loaf', 'yawn', 'slowblink', 'sit'],
    custom: ['rest'],
  },
  {
    id: 'curious', label: 'Curious',
    re: W('curious|inquisitive|alert|watchful|nosy|shy|timid|nervous|wary|cautious|scared|startled|wide-eyed'),
    library: ['sniff', 'listen', 'alert', 'periscope', 'stalk', 'slowblink', 'jump'],
    custom: ['scan', 'psi', 'bark', 'clean', 'flutter', 'spin', 'display', 'buffet'],
  },
  {
    id: 'proud', label: 'Proud',
    re: W('proud|majestic|regal|royal|noble|elegant|heroic|brave|fearless|mighty|stately|dignified|kingly|queenly'),
    library: ['roar', 'rear', 'standup', 'display', 'alert', 'stomp', 'neigh', 'bleat', 'moo', 'strike'],
    custom: ['roar', 'shriek', 'beam', 'wave', 'threat', 'display', 'fire', 'buffet', 'spin'],
  },
  {
    id: 'spooky', label: 'Spooky',
    re: W('spooky|scary|creepy|eerie|haunted|ghostly|menacing|sinister|ominous|mysterious'),
    library: ['stalk', 'attack', 'roar', 'strike', 'hit', 'sniff'],
    custom: ['shriek', 'psi', 'threat', 'beam', 'roar', 'strike', 'attack', 'flutter'],
  },
];

// Default action priority when no mood clip applies (Play mode Space key).
export const ACTION_PREFERENCE = ['attack', 'fire', 'strike', 'roar', 'shriek', 'beam', 'wave', 'scan', 'flutter', 'bark', 'buffet', 'spin', 'rest', 'psi', 'threat', 'display', 'clean'];

export function pickActionClip(clips) {
  const list = clips || [];
  for (const id of ACTION_PREFERENCE) {
    const c = list.find((x) => x.kind === 'action' && x.id === id);
    if (c) return c;
  }
  return list.find((x) => x.kind === 'action') || null;
}

export function detectMood(text) {
  const t = String(text || '').toLowerCase();
  for (const m of MOODS) if (m.re.test(t)) return m;
  return null;
}

export function moodById(id) {
  return MOODS.find((m) => m.id === id) || null;
}

/** First mood clip/action the built creature can play, or null when none match. */
export function pickMoodAction(adapter, recipe) {
  if (!adapter || !recipe || !recipe.mood) return null;
  const mood = moodById(recipe.mood);
  if (!mood) return null;
  if (adapter.kind === 'custom') {
    for (const id of mood.custom) if (adapter.clipMap && adapter.clipMap.has(id)) return id;
    return null;
  }
  const actions = adapter.animal?.actions || [];
  for (const name of mood.library) if (actions.includes(name)) return name;
  if (actions.includes('jump')) return 'jump';
  if (actions.includes('attack')) return 'attack';
  return null;
}
