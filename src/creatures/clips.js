// Single source of truth for clip lookup. Creatures may name their idle clip
// differently (for example the saucer's `hover`), so never hard-code `idle`.

export const ACTION_PREFERENCE = ['attack', 'fire', 'strike', 'roar', 'shriek', 'beam', 'wave', 'scan', 'flutter', 'bark', 'buffet', 'spin', 'rest', 'psi', 'threat', 'display', 'clean'];

export function idleClipId(clips) {
  const list = clips || [];
  const idle = list.find((c) => c.kind === 'idle') || list.find((c) => c.id === 'idle');
  return idle ? idle.id : 'idle';
}

export function clipById(clips, id) {
  return (clips || []).find((c) => c.id === id) || null;
}

export function clipDuration(clips, id, fallback = 1.75) {
  const c = clipById(clips, id);
  return c && Number.isFinite(c.duration) && c.duration > 0 ? c.duration : fallback;
}

export function pickActionClip(clips) {
  const list = clips || [];
  for (const id of ACTION_PREFERENCE) {
    const c = list.find((x) => x.kind === 'action' && x.id === id);
    if (c) return c;
  }
  return list.find((x) => x.kind === 'action') || null;
}
