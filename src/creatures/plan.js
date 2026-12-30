import { fmt, clipLabel } from './Adapter.js';
import { normalizeAssembly, partItemLabel, resolveHornColor, resolveEyeColor } from './parts.js';

export const withArticle = (name) => {
  const s = String(name || 'Creature').trim();
  const article = /^[aeiou]/i.test(s) ? 'An' : 'A';
  return `${article} ${s.charAt(0).toLowerCase()}${s.slice(1)}`;
};
const coverLabel = (c) => ({ fur: 'Fur', feathers: 'Feathers', scales: 'Scales', hide: 'Hide', skin: 'Skin', chitin: 'Chitin' }[c] || 'Coat');
const coverWord = (c) => ({ fur: 'fur', feathers: 'feathers', scales: 'scales', hide: 'hide', skin: 'skin' }[c] || 'coat');

const LIB_TITLES = {
  snowleopard: 'Snow leopard', lion: 'Lion', cheetah: 'Cheetah', rat: 'Field mouse', fox: 'Red fox', cat: 'Cat', fish: 'Fish', shark: 'Shark',
  dog: 'Dog', wolf: 'Wolf', bear: 'Bear', deer: 'Deer', horse: 'Horse', cow: 'Cow', sheep: 'Sheep', goat: 'Goat', pig: 'Pig', boar: 'Boar',
  rabbit: 'Rabbit', frog: 'Frog', chicken: 'Chicken', crow: 'Crow', eagle: 'Eagle', snake: 'Snake', spider: 'Spider',
};

function libraryDetails(covering) {
  if (covering === 'fur') return 'Eyes · nose · whiskers';
  if (covering === 'feathers') return 'Beak · eyes · feet';
  if (covering === 'scales') return 'Fins · eyes · gills';
  return 'Eyes · skin detail';
}
function librarySkinValue(covering) {
  if (covering === 'fur') return 'Albedo + skin';
  if (covering === 'feathers') return 'Feather cards';
  if (covering === 'scales') return 'Vermiculated scales';
  return 'Albedo map';
}

export function buildPlan(adapter) {
  const rec = adapter.recipe;
  if (adapter.kind === 'library') return buildLibraryPlan(adapter, rec);
  return buildCustomPlan(adapter, rec);
}

function buildLibraryPlan(adapter, rec) {
  const a = adapter.animal;
  const sp = a.species;
  const covering = sp.covering || 'fur';
  const info = adapter.info, stats = adapter.stats;
  const gaits = a.gaits;
  const gaitSummary = gaits.slice(0, 3).map(clipLabel).join(' · ');
  const heightCm = Math.max(1, Math.round(info.heightCm));
  const cover = coverLabel(covering);
  const rows = [
    { label: 'Measurements', value: `${heightCm} cm`, detail: `${Math.round(info.lengthCm)} cm long` },
    { label: 'Skeleton', value: `${stats.joints} joints`, detail: 'Articulated bone hierarchy' },
    { label: 'Volume', value: 'Closed SDF mesh', detail: 'Signed-distance sculpt' },
    { label: 'Rigging', value: `${stats.joints} bones`, detail: 'Spine, limbs, head, tail' },
    { label: 'Skin weights', value: `${fmt(stats.vertices)} verts`, detail: 'Dual-quaternion skinning' },
    { label: 'Wireframe', value: `${fmt(stats.triangles)} tris`, detail: 'Adaptive SDF tessellation' },
    { label: 'Skin', value: librarySkinValue(covering), detail: 'Procedural pigment map' },
    { label: 'Details', value: libraryDetails(covering), detail: 'Eyes, nose, extremities' },
    { label: cover, value: `${fmt(stats.strands)} strands`, detail: `${a.render.tier} quality · layered shells` },
    { label: 'Motion', value: 'Idle', detail: `Gaits: ${gaitSummary}` },
  ];
  const stages = [
    { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.65, reveal: 2 },
    { id: 'volume', label: 'Volume', rep: 'volume', dur: 0.45, reveal: 3 },
    { id: 'rigging', label: 'Rigging', rep: 'rigging', dur: 0.45, reveal: 4 },
    { id: 'weights', label: 'Skin weights', rep: 'weights', dur: 0.75, reveal: 5 },
    { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.55, reveal: 6 },
    { id: 'skin', label: 'Skin', rep: 'skin', dur: 0.45, reveal: 7 },
    { id: 'details', label: 'Details', rep: 'details', dur: 0.45, reveal: 8 },
    { id: 'coat', label: cover, rep: 'coat', dur: 0.6, reveal: 9 },
    { id: 'motion', label: 'Motion', rep: 'final', dur: 0.5, reveal: 10 },
  ];
  const approx = rec.approximate ? ` Approximation build: ${rec.name} uses the ${sp.name} rig and keeps its proportions.` : '';
  const summary = `${rec.name} measures ${heightCm} cm at the shoulder with ${stats.joints} joints and ${fmt(stats.strands)} strands of ${coverWord(covering)}. ${fmt(stats.triangles)} triangles, native IK locomotion (${gaitSummary}) and a full action set — ready to animate or drop into a level.${approx}`;
  const totalClips = adapter.totalClips;
  const exportLabel = `${stats.joints} joints / ${totalClips} clips`;
  return {
    rows, stages, summary, exportLabel,
    checklistTitle: 'Build checklist',
    recipeName: rec.name,
    motionLine: `Idle · ${gaitSummary}`,
    meta: {
      source: 'three.js Procedural Animals (MIT) · custom tuned individual',
      facts: [
        `Species: ${sp.name}${sp.latin ? ` (${sp.latin})` : ''}`,
        `${fmt(stats.vertices)} vertices · ${fmt(stats.triangles)} triangles`,
        `${stats.joints} bones · ${totalClips} clips`,
        ...(rec.approximate ? [`Approximation: built on the ${sp.name} rig`] : []),
        ...(rec.moodLabel ? [`Mood: ${rec.moodLabel}`] : []),
        ...(rec.sizeLabel ? [`Size: ${rec.sizeLabel} (${rec.sizeMul}×)`] : []),
      ],
    },
  };
}

function customRowsFor(custom, adapter) {
  const info = adapter.info, stats = adapter.stats;
  const tris = fmt(stats.triangles);
  if (custom === 'photo' || custom === 'glb') {
    const photo = custom === 'photo';
    const opts = adapter.recipe.options || {};
    return {
      rows: [
        { label: 'Measurements', value: `${(info.heightCm || 0).toFixed(0)} cm tall`, detail: `${(info.widthCm || 0).toFixed(0)} cm wide` },
        { label: 'Source', value: photo ? 'Local photo' : 'Local GLB file', detail: photo ? 'Processed on this device only' : 'Imported by the user' },
        { label: 'Surface', value: photo ? 'Textured 3D relief' : 'GLB materials', detail: photo ? 'Front and back volume, not a flat card' : 'Original GLB textures' },
        { label: 'Rig', value: `${stats.joints} joints`, detail: photo ? 'Head · arms · legs · body pivot joints' : 'GLB animation clips' },
        { label: photo ? 'Hidden areas' : 'Animations', value: photo ? 'Estimated' : `${adapter.clips.length} clips`, detail: photo ? (opts.sideUsed ? 'Thickness refined by side view' : 'Back and sides estimated from the silhouette') : 'Played through AnimationMixer' },
        { label: 'Mesh', value: `${tris} tris`, detail: `${stats.parts} textured parts` },
        { label: 'Motion', value: 'Idle', detail: photo ? 'Walk · Run · Jump · Attack · Wave · Rest' : 'GLB clips' },
      ],
      stages: [
        { id: 'skeleton', label: 'Rig', rep: 'skeleton', dur: 0.5, reveal: 2 },
        { id: 'volume', label: 'Volume', rep: 'volume', dur: 0.5, reveal: 3 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 4 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 7 },
      ],
      summary: photo
        ? `${adapter.recipe.name} — a textured 3D model built on this device from a photo mask. Front and back relief form a real volume with pivot joints for head, arms, legs and body. Hidden areas behind the visible silhouette are estimated and marked as estimated. ${tris} triangles, ${stats.joints} rig joints, ${adapter.clips.length} clips.`
        : `${adapter.recipe.name} — imported from a local GLB file. ${tris} triangles, ${adapter.clips.length} clips.`,
    };
  }
  if (custom === 'modular') {
    const a = normalizeAssembly(adapter.recipe.options || {});
    const legLine = `${a.legs} × ${partItemLabel('legsType', a.legsType)}`;
    const armLine = a.arms > 0 ? `${a.arms} × ${partItemLabel('armsType', a.armsType)}` : 'None';
    return {
      rows: [
        { label: 'Measurements', value: `${(info.heightCm || 0).toFixed(0)} cm tall`, detail: `${(info.lengthCm || 0).toFixed(0)} cm long` },
        { label: 'Body', value: partItemLabel('body', a.body), detail: `${partItemLabel('surface', a.surface)} coat · ${partItemLabel('pattern', a.pattern)} pattern · ${a.bodyLength.toFixed(2)}× length` },
        { label: 'Head', value: partItemLabel('head', a.head), detail: `Eyes: ${partItemLabel('eyes', a.eyes)} · Ears: ${partItemLabel('ears', a.ears)}${a.extras !== 'none' ? ` · Extras: ${partItemLabel('extras', a.extras)}` : ''}` },
        { label: 'Horns', value: partItemLabel('horns', a.horns), detail: `Size ${a.bodySize.toFixed(2)}×` },
        { label: 'Legs', value: legLine, detail: `Arms: ${armLine}` },
        { label: 'Wings', value: partItemLabel('wings', a.wings), detail: `Tail: ${partItemLabel('tail', a.tail)}` },
        { label: 'Back & extras', value: partItemLabel('back', a.back), detail: 'Drag & drop assembly' },
        { label: 'Colours', value: `${partItemLabel('surface', a.surface)} · ${a.color}`, detail: `Accent ${a.accent} · Horn ${resolveHornColor(a)} · Eyes ${resolveEyeColor(a)}` },
        { label: 'Wireframe', value: `${tris} tris`, detail: `${stats.parts} hand-assembled parts` },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Run · Jump · Fly · Attack · Roar' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.55, reveal: 2 },
        { id: 'volume', label: 'Body', rep: 'volume', dur: 0.5, reveal: 3 },
        { id: 'rigging', label: 'Rigging', rep: 'weights', dur: 0.5, reveal: 4 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 5 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 9 },
      ],
      summary: `${adapter.recipe.name} — assembled by hand from the part library: ${partItemLabel('body', a.body).toLowerCase()} body, ${partItemLabel('head', a.head).toLowerCase()} head, ${legLine.toLowerCase()} legs and ${partItemLabel('wings', a.wings).toLowerCase()} wings. ${tris} triangles, ${stats.parts} parts, ${adapter.clips.length} clips.`,
    };
  }
  if (custom === 'dragon') {
    return {
      rows: [
        { label: 'Measurements', value: `${(info.widthCm / 100).toFixed(1)} m span`, detail: `${(info.lengthCm / 100).toFixed(1)} m nose to tail` },
        { label: 'Skeleton', value: `${stats.joints} joints`, detail: 'Spline spine · 2 wings · 4 legs' },
        { label: 'Volume', value: 'Deforming tube', detail: '64-ring spline trunk' },
        { label: 'Rigging', value: 'Wings · spine · jaw', detail: 'Procedural pose rigs' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All geometry generated in code' },
        { label: 'Plating', value: 'Scutes · spikes', detail: 'Dorsal spines & belly plates' },
        { label: 'Details', value: 'Horns · fangs · eyes', detail: 'Emissive slit-pupil eyes' },
        { label: 'Fire', value: 'Breath emitter', detail: '280 additive embers + point light' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Fly · Fire · Buffet · Roar' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'volume', label: 'Volume', rep: 'volume', dur: 0.5, reveal: 3 },
        { id: 'rigging', label: 'Rigging', rep: 'weights', dur: 0.55, reveal: 4 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.55, reveal: 5 },
        { id: 'plating', label: 'Plating', rep: 'final', dur: 0.55, reveal: 7 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 9 },
      ],
      summary: `${withArticle(adapter.recipe.name)} with a hand-rolled spline spine, ${stats.joints} rig joints and scalloped wing membranes. ${tris} triangles, ${adapter.clips.length} clips including live fire breath and a roaring display.`,
    };
  }
  if (custom === 'robot') {
    return {
      rows: [
        { label: 'Measurements', value: `${(info.lengthCm / 100).toFixed(1)} m long`, detail: `${(info.heightCm / 100).toFixed(1)} m tall with antennae` },
        { label: 'Rigging', value: `${stats.joints} joints`, detail: 'Neck, jaw, tail, 4 × 4 leg' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Chassis', value: 'Riveted hull', detail: adapter.recipe.palette === 'rust' ? 'Rusted metal panels' : 'Painted armour panels' },
        { label: 'Actuators', value: 'Hydraulic pistons', detail: 'Brass sleeves · chrome rods' },
        { label: 'Plating', value: 'Armour plates', detail: 'Hand-placed rivets & vents' },
        { label: 'Finish', value: `${stats.parts} parts`, detail: 'Glowing lenses & status bar' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Gallop · Attack · Bark' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.55, reveal: 3 },
        { id: 'chassis', label: 'Chassis', rep: 'volume', dur: 0.55, reveal: 4 },
        { id: 'actuators', label: 'Actuators', rep: 'weights', dur: 0.55, reveal: 5 },
        { id: 'plating', label: 'Plating', rep: 'final', dur: 0.55, reveal: 6 },
        { id: 'finish', label: 'Finish', rep: 'final', dur: 0.5, reveal: 7 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 8 },
      ],
      summary: `${withArticle(adapter.recipe.name)} assembled from ${stats.parts} hand-coded parts — riveted plates, brass hydraulics and glowing lens eyes. ${stats.joints} joints, ${tris} triangles, ${adapter.clips.length} clips with steam exhaust, a sparking attack and a barking alert.`,
    };
  }
  if (custom === 'mantis') {
    return {
      rows: [
        { label: 'Measurements', value: `${(info.heightCm / 100).toFixed(1)} m tall`, detail: 'Including antennae' },
        { label: 'Skeleton', value: `${stats.joints} joints`, detail: 'Head, neck, wings, 2 + 4 legs' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Exoskeleton', value: 'Clearcoat shell', detail: 'Glossy chitin layers' },
        { label: 'Forelegs', value: 'Raptorial spines', detail: '16 razor spines per strike' },
        { label: 'Wing cases', value: 'Leaf veins', detail: 'Painted canvas wing texture' },
        { label: 'Details', value: 'Compound eyes', detail: 'Amber eyes · ocelli · antennae' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Strike · Display · Clean · Threat' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 3 },
        { id: 'exoskeleton', label: 'Exoskeleton', rep: 'volume', dur: 0.5, reveal: 4 },
        { id: 'forelegs', label: 'Forelegs', rep: 'weights', dur: 0.55, reveal: 5 },
        { id: 'wings', label: 'Wing cases', rep: 'final', dur: 0.55, reveal: 6 },
        { id: 'details', label: 'Details', rep: 'final', dur: 0.45, reveal: 7 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 8 },
      ],
      summary: `A praying mantis with a glossy clearcoat exoskeleton, folded raptorial forelegs lined with razor spines and leaf-veined wing cases. ${stats.joints} joints, ${tris} triangles, ${adapter.clips.length} clips including a snapping strike, a wing-fanning display, a grooming clean and a threat pose.`,
    };
  }
  if (custom === 'android') {
    return {
      rows: [
        { label: 'Measurements', value: `${(info.heightCm / 100).toFixed(1)} m tall`, detail: 'Poseable humanoid frame' },
        { label: 'Rigging', value: `${stats.joints} joints`, detail: 'Neck, spine, 2 arms, 2 legs' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Chassis', value: 'Brushed plates', detail: 'Layered shells, seams & rivets' },
        { label: 'Actuators', value: 'Ball & hinge rings', detail: 'Shoulders, elbows, hips, knees' },
        { label: 'Details', value: 'Visor · chest core', detail: 'Glowing lenses, reactor & antennae' },
        { label: 'Finish', value: `${stats.parts} parts`, detail: 'Articulated fingers & toe plates' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Run · Wave · Scan' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.55, reveal: 3 },
        { id: 'chassis', label: 'Chassis', rep: 'volume', dur: 0.55, reveal: 4 },
        { id: 'actuators', label: 'Actuators', rep: 'weights', dur: 0.55, reveal: 5 },
        { id: 'details', label: 'Details', rep: 'final', dur: 0.5, reveal: 6 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 7 },
      ],
      summary: `A poseable humanoid android built from ${stats.parts} hand-coded parts — brushed plates, joint rings and a glowing visor. ${stats.joints} joints, ${tris} triangles, ${adapter.clips.length} clips with a wave and a scanning sweep.`,
    };
  }
  if (custom === 'alien') {
    const queen = adapter.recipe.options?.queen;
    return {
      rows: [
        { label: 'Measurements', value: `${(info.heightCm / 100).toFixed(1)} m tall`, detail: queen ? 'Crest crown · tall frame' : 'Tall slender frame' },
        { label: 'Skeleton', value: `${stats.joints} joints`, detail: 'Head, jaw, 2 arms, 2 legs, tail' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Skin', value: 'Smooth hide', detail: 'Mottled gradients · belly plates' },
        { label: 'Head', value: queen ? 'Crest crown' : 'Crest ridges', detail: 'Huge glossy almond eyes' },
        { label: 'Hands', value: 'Three long fingers', detail: 'Claws & knuckle ridges' },
        { label: 'Tail', value: 'Whip tail', detail: 'Four segments with dorsal spines' },
        { label: 'Psi node', value: 'Glowing chest core', detail: 'Emissive node & forehead gem' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Stalk · Shriek · Psi Pulse' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 3 },
        { id: 'skin', label: 'Skin', rep: 'volume', dur: 0.55, reveal: 4 },
        { id: 'details', label: 'Details', rep: 'final', dur: 0.55, reveal: 6 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 7 },
      ],
      summary: `${queen ? 'A towering alien queen' : 'A big-headed alien'} with a smooth hide, huge glossy eyes, long fingers, a whip tail and glowing psi nodes. ${stats.joints} joints, ${tris} triangles, ${adapter.clips.length} clips with a stalking walk, a piercing shriek and a levitating psi pulse.`,
    };
  }
  if (custom === 'ufo') {
    return {
      rows: [
        { label: 'Measurements', value: `${(info.widthCm / 100).toFixed(1)} m across`, detail: 'Glass dome & landing struts' },
        { label: 'Rig', value: `${stats.joints} joints`, detail: 'Hull, dome, rim, emitter, antenna' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Hull', value: 'Spun metal disc', detail: 'Brushed hull, seams & rivets' },
        { label: 'Dome', value: 'Glass canopy', detail: 'Glowing core & tiny pilot' },
        { label: 'Lamps', value: 'Twelve rim lights', detail: 'Chasing lamps & side panels' },
        { label: 'Beam', value: 'Tractor emitter', detail: 'Additive light cone' },
        { label: 'Motion', value: 'Hover', detail: 'Fly · Spin · Tractor Beam' },
      ],
      stages: [
        { id: 'skeleton', label: 'Rig', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 3 },
        { id: 'hull', label: 'Hull', rep: 'volume', dur: 0.55, reveal: 4 },
        { id: 'lights', label: 'Lamps', rep: 'final', dur: 0.55, reveal: 6 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 7 },
      ],
      summary: `A spinning flying saucer with a brushed hull, glass dome, twelve rim lamps, landing struts and a shimmering tractor beam. ${stats.joints} rig joints, ${tris} triangles, ${adapter.clips.length} clips with a fast fly, a two-turn spin and a pulsing beam.`,
    };
  }
  return {
    rows: [
      { label: 'Measurements', value: `${(info.widthCm / 100).toFixed(1)} m wingspan`, detail: 'Hovering display pose' },
      { label: 'Rig', value: `${stats.joints} joints`, detail: 'Body, antennae, 2 × 5 wing joints' },
      { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
      { label: 'Wings', value: 'Painted membranes', detail: 'Procedural canvas wing pattern' },
      { label: 'Body', value: 'Fuzz · antennae', detail: 'Clubbed antennae · curled proboscis' },
      { label: 'Details', value: 'Veins · tails · spots', detail: 'Swift tails, eyespots & collar' },
      { label: 'Motion', value: 'Idle', detail: 'Glide · Flutter · Rest · pollen motes' },
    ],
    stages: [
      { id: 'skeleton', label: 'Rig', rep: 'skeleton', dur: 0.6, reveal: 2 },
      { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 3 },
      { id: 'wings', label: 'Wings', rep: 'volume', dur: 0.55, reveal: 4 },
      { id: 'body', label: 'Body', rep: 'weights', dur: 0.5, reveal: 5 },
      { id: 'details', label: 'Details', rep: 'final', dur: 0.55, reveal: 6 },
      { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 7 },
    ],
    summary: `${withArticle(adapter.recipe.name || 'Butterfly')} with hand-painted procedural wing membranes, wing tails, eyespots and clubbed antennae. ${stats.joints} joints, ${tris} triangles, ${adapter.clips.length} clips: hovering idle, a flat glide, a fast flutter and a resting pose with drifting pollen motes.`,
  };
}

function buildCustomPlan(adapter, rec) {
  const data = customRowsFor(rec.custom, adapter);
  const totalClips = adapter.clips.length;
  return {
    rows: data.rows, stages: data.stages, summary: data.summary,
    exportLabel: `${adapter.stats.joints} joints / ${totalClips} clips`,
    checklistTitle: 'Build checklist',
    recipeName: rec.name,
    motionLine: adapter.clips.map((c) => c.label).join(' · '),
    meta: {
      source: 'Hand-coded three.js geometry & rigs · zero external models',
      facts: [
        `Class: ${adapter.creature.constructor.name}`,
        `${fmt(adapter.stats.triangles)} triangles · ${adapter.stats.joints} rig joints`,
        `${totalClips} clips: ${adapter.clips.map((c) => c.label).join(', ')}`,
        ...(rec.moodLabel ? [`Mood: ${rec.moodLabel}`] : []),
        ...(rec.sizeLabel ? [`Size: ${rec.sizeLabel} (${rec.sizeMul}×)`] : []),
      ],
    },
  };
}

// ------------------------------------------------------------------ level plan
export function buildLevelPlan(adapterLike, recipe) {
  const rows = adapterLike.rows;
  return adapterLike;
}
