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
    re: W('proud|majestic|regal|royal|noble|elegant|heroic|brave|fearless|mighty|stately|dignified|kingly|queenly|king|queen|emperor|empress|prince|princess|imperial|sovereign|monarch|crowned|crown'),
    library: ['roar', 'rear', 'standup', 'display', 'alert', 'stomp', 'neigh', 'bleat', 'moo', 'strike'],
    // Signature showpiece actions first: dragon roar, mantis threat, alien shriek, saucer spin.
    custom: ['roar', 'threat', 'shriek', 'spin', 'beam', 'wave', 'display', 'fire', 'buffet'],
  },
  {
    id: 'spooky', label: 'Spooky',
    re: W('spooky|scary|creepy|eerie|haunted|ghostly|menacing|sinister|ominous|mysterious'),
    library: ['stalk', 'attack', 'roar', 'strike', 'hit', 'sniff'],
    custom: ['shriek', 'psi', 'threat', 'beam', 'roar', 'strike', 'attack', 'flutter'],
  },
];

import { pickActionClip, clipDuration } from './clips.js';
export { ACTION_PREFERENCE, pickActionClip } from './clips.js';

export function detectMood(text) {
  const t = String(text || '').toLowerCase();
  for (const m of MOODS) if (m.re.test(t)) return m;
  return null;
}

export function moodById(id) {
  return MOODS.find((m) => m.id === id) || null;
}

/** First mood clip/action the built creature can play, or null when none match. */
export function pickPlayAction(adapter, recipe) {
  if (!adapter) return null;
  const moodClip = pickMoodAction(adapter, recipe);
  if (adapter.kind === 'custom') {
    const clips = adapter.clips || [];
    const def = pickActionClip(clips);
    const id = moodClip || (def && def.id);
    if (!id) return null;
    const c = clips.find((x) => x.id === id) || adapter.clipMap?.get(id);
    if (!c) return null;
    return { id, label: c.label || id, duration: clipDuration(clips, id, 1.75), custom: true };
  }
  const clips = adapter.clips || [];
  if (moodClip) {
    const c = adapter.clipMap?.get(moodClip) || clips.find((x) => x.action === moodClip);
    const duration = ['sleep', 'lie', 'loaf', 'sit'].includes(moodClip) ? 4.0 : 1.75;
    return { id: moodClip, label: c?.label || moodClip, duration, custom: false };
  }
  const acts = adapter.animal?.actions || [];
  const c = clips.find((x) => x.kind === 'action' && x.action === 'attack') || clips.find((x) => x.kind === 'action');
  if (c) return { id: c.action || c.id, label: c.label, duration: 1.75, custom: false };
  if (acts.includes('jump')) return { id: 'jump', label: 'Jump', duration: 1.75, custom: false };
  return null;
}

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
