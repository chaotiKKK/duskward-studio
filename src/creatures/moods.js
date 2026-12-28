// Moods recognised in prompts. A mood selects a signature action or posture the
// creature shows after its build replay and when the player presses Space in play mode.

const W = (s) => new RegExp(`\\b(?:${s})\\b`, 'i');

export const MOODS = [
  {
    id: 'playful', label: 'Playful',
    re: W('playful|happy|cheerful|joyful|excited|bouncy|energetic|lively|jolly|merry|frisky|silly|goofy|funny|clumsy|derpy|frolicking'),
    library: ['playbow', 'frolic', 'binky', 'jump', 'pounce', 'thump', 'greet', 'attack'],
    custom: ['flutter', 'buffet', 'display', 'attack', 'strike'],
  },
  {
    id: 'friendly', label: 'Friendly',
    re: W('friendly|gentle|sweet|affectionate|peaceful|serene|tame|kind|docile|loving|cuddly|social|calm|content'),
    library: ['greet', 'slowblink', 'groom', 'nuzzle', 'bleat', 'loaf', 'frolic', 'jump'],
    custom: ['flutter', 'display', 'buffet'],
  },
  {
    id: 'fierce', label: 'Fierce',
    re: W('fierce|angry|mad|aggressive|ferocious|savage|wild|dangerous|vicious|mean|grumpy|hostile|deadly|furious|raging|predator|hunting|snarling'),
    library: ['attack', 'roar', 'rear', 'strike', 'pounce', 'jump'],
    custom: ['fire', 'attack', 'strike', 'buffet'],
  },
  {
    id: 'sleepy', label: 'Sleepy',
    re: W('sleepy|tired|lazy|drowsy|snoozy|dreamy|sluggish|weary|relaxed|asleep|sleeping|snoozing'),
    library: ['sleep', 'lie', 'loaf', 'yawn', 'slowblink', 'sit'],
    custom: [],
  },
  {
    id: 'curious', label: 'Curious',
    re: W('curious|inquisitive|alert|watchful|nosy|shy|timid|nervous|wary|cautious|scared|startled|wide-eyed'),
    library: ['sniff', 'listen', 'alert', 'periscope', 'stalk', 'slowblink', 'jump'],
    custom: ['display', 'flutter', 'buffet'],
  },
  {
    id: 'proud', label: 'Proud',
    re: W('proud|majestic|regal|royal|noble|elegant|heroic|brave|fearless|mighty|stately|dignified|kingly|queenly'),
    library: ['roar', 'rear', 'standup', 'display', 'alert', 'stomp', 'neigh', 'bleat', 'moo', 'strike'],
    custom: ['display', 'fire', 'buffet'],
  },
  {
    id: 'spooky', label: 'Spooky',
    re: W('spooky|scary|creepy|eerie|haunted|ghostly|menacing|sinister|ominous|mysterious'),
    library: ['stalk', 'attack', 'roar', 'strike', 'hit', 'sniff'],
    custom: ['fire', 'strike', 'attack', 'flutter'],
  },
];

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
