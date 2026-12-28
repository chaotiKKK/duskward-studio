import { fmt, clipLabel } from './Adapter.js';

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
  const speciesWord = rec.name.toLowerCase();
  const summary = `${rec.name} measures ${heightCm} cm at the shoulder with ${stats.joints} joints and ${fmt(stats.strands)} strands of ${coverWord(covering)}. ${fmt(stats.triangles)} triangles, native IK locomotion (${gaitSummary}) and a full action set — ready to animate or drop into a level.`;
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
        ...(rec.moodLabel ? [`Mood: ${rec.moodLabel}`] : []),
        ...(rec.sizeLabel ? [`Size: ${rec.sizeLabel} (${rec.sizeMul}×)`] : []),
      ],
    },
  };
}

function customRowsFor(custom, adapter) {
  const info = adapter.info, stats = adapter.stats;
  const tris = fmt(stats.triangles);
  if (custom === 'dragon') {
    return {
      rows: [
        { label: 'Measurements', value: '4.6 m span', detail: '6.0 m nose to tail' },
        { label: 'Skeleton', value: `${stats.joints} joints`, detail: 'Spline spine · 2 wings · 4 legs' },
        { label: 'Volume', value: 'Deforming tube', detail: '64-ring spline trunk' },
        { label: 'Rigging', value: 'Wings · spine · jaw', detail: 'Procedural pose rigs' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All geometry generated in code' },
        { label: 'Plating', value: 'Scutes · spikes', detail: 'Dorsal spines & belly plates' },
        { label: 'Details', value: 'Horns · fangs · eyes', detail: 'Emissive slit-pupil eyes' },
        { label: 'Fire', value: 'Breath emitter', detail: '280 additive embers + point light' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Fly · Fire Breath · Wing Buffet' },
      ],
      stages: [
        { id: 'skeleton', label: 'Skeleton', rep: 'skeleton', dur: 0.6, reveal: 2 },
        { id: 'volume', label: 'Volume', rep: 'volume', dur: 0.5, reveal: 3 },
        { id: 'rigging', label: 'Rigging', rep: 'weights', dur: 0.55, reveal: 4 },
        { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.55, reveal: 5 },
        { id: 'plating', label: 'Plating', rep: 'final', dur: 0.55, reveal: 7 },
        { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 9 },
      ],
      summary: `${/dragon/i.test(adapter.recipe.name) ? `A ${adapter.recipe.palette === 'crimson' ? 'dark crimson' : adapter.recipe.palette} dragon` : `A ${adapter.recipe.name}`} with a hand-rolled spline spine, ${stats.joints} rig joints and scalloped wing membranes. ${tris} triangles, five clips including live fire breath.`,
    };
  }
  if (custom === 'robot') {
    return {
      rows: [
        { label: 'Measurements', value: '1.4 m long', detail: '0.9 m at the shoulder' },
        { label: 'Rigging', value: `${stats.joints} joints`, detail: 'Neck, jaw, tail, 4 × 4 leg' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Chassis', value: 'Riveted hull', detail: 'Rusted metal panels' },
        { label: 'Actuators', value: 'Hydraulic pistons', detail: 'Brass sleeves · chrome rods' },
        { label: 'Plating', value: 'Armour plates', detail: 'Hand-placed rivets & vents' },
        { label: 'Finish', value: `${stats.parts} parts`, detail: 'Glowing lenses & status bar' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Gallop · Attack' },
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
      summary: `A rusty clockwork hound assembled from ${stats.parts} hand-coded parts — riveted plates, brass hydraulics and glowing lens eyes. ${stats.joints} joints, ${tris} triangles, four clips with steam exhaust and a sparking attack.`,
    };
  }
  if (custom === 'mantis') {
    return {
      rows: [
        { label: 'Measurements', value: '1.4 m tall', detail: 'Including antennae' },
        { label: 'Skeleton', value: `${stats.joints} joints`, detail: 'Head, neck, wings, 2 + 4 legs' },
        { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
        { label: 'Exoskeleton', value: 'Clearcoat shell', detail: 'Jade-green chitin layers' },
        { label: 'Forelegs', value: 'Raptorial spines', detail: '16 razor spines per strike' },
        { label: 'Wing cases', value: 'Leaf veins', detail: 'Painted canvas wing texture' },
        { label: 'Details', value: 'Compound eyes', detail: 'Amber eyes · ocelli · antennae' },
        { label: 'Motion', value: 'Idle', detail: 'Walk · Strike · Display' },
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
      summary: `A praying mantis with a glossy clearcoat exoskeleton, folded raptorial forelegs lined with razor spines and leaf-veined wing cases. ${stats.joints} joints, ${tris} triangles, four clips including a snapping strike and a wing-fanning display.`,
    };
  }
  return {
    rows: [
      { label: 'Measurements', value: '1.9 m wingspan', detail: 'Hovering display pose' },
      { label: 'Rig', value: `${stats.joints} joints`, detail: 'Body, antennae, 2 × 5 wing joints' },
      { label: 'Wireframe', value: `${tris} tris`, detail: 'All parts generated in code' },
      { label: 'Wings', value: 'Painted membranes', detail: 'Procedural canvas wing pattern' },
      { label: 'Body', value: 'Fuzz · antennae', detail: 'Clubbed antennae · curled proboscis' },
      { label: 'Details', value: 'Veins · eye spots', detail: 'Marginal dots & gradient cells' },
      { label: 'Motion', value: 'Idle', detail: 'Glide · Flutter · pollen motes' },
    ],
    stages: [
      { id: 'skeleton', label: 'Rig', rep: 'skeleton', dur: 0.6, reveal: 2 },
      { id: 'wireframe', label: 'Wireframe', rep: 'wireframe', dur: 0.5, reveal: 3 },
      { id: 'wings', label: 'Wings', rep: 'volume', dur: 0.55, reveal: 4 },
      { id: 'body', label: 'Body', rep: 'weights', dur: 0.5, reveal: 5 },
      { id: 'details', label: 'Details', rep: 'final', dur: 0.55, reveal: 6 },
      { id: 'motion', label: 'Motion', rep: 'final', dur: 0.55, reveal: 7 },
    ],
    summary: `A monarch butterfly with hand-painted procedural wing membranes, a fuzzy body and clubbed antennae. ${stats.joints} joints, ${tris} triangles, hovering idle, a flat glide and a fast flutter with drifting pollen motes.`,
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
