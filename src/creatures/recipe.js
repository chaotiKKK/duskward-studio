import { hashString } from './custom/utils.js';
import { detectMood } from './moods.js';

export const HERO_PROMPT = 'a snow leopard with thick winter fur, pale eyes and a long tail';

export const SUGGESTIONS = [
  'a snow leopard with thick winter fur, pale eyes and a long tail',
  'make me a tiny field mouse',
  'a fluffy grey cat with white socks and blue eyes',
  'a dragon with dark red wings',
  'a rusty robot dog',
  'a praying mantis',
  'make me a northern pike with golden spots',
  'a monarch butterfly',
  'a red panda',
  'build me a forest path through ruined stone arches at sunset',
  'a gleaming flying saucer with glowing lights',
  'an alien queen with violet skin',
  'a rose-gold gynoid',
  'a pink dragon with silver horns',
];

const W = (s) => new RegExp(`\\b(?:${s})\\b`, 'i');

const LEVEL_PRESETS = [
  { id: 'sunset', name: 'Sunset ruins', re: W('sunset|dusk|golden hour|evening|warm light'), summary: 'Forest path with ruined stone arches in low golden sun.' },
  { id: 'moonlit', name: 'Moonlit ruins', re: W('night|moon|moonlit|midnight|starlight|starry'), summary: 'Forest path under a cold moon with fireflies and blue fog.' },
  { id: 'snow', name: 'Frostbound ruins', re: W('snow|snowy|winter|frozen|frost|ice|icy'), summary: 'Snow-covered forest path winding through frost-bitten arches.' },
  { id: 'autumn', name: 'Autumn ruins', re: W('autumn|fall|maple|amber|october|november'), summary: 'Forest path through russet autumn canopy and fallen leaves.' },
  { id: 'dawn', name: 'Dawn ruins', re: W('dawn|sunrise|morning|daybreak'), summary: 'Forest path with misty pink light breaking through ancient arches.' },
];

// ------------------------------------------------------------------ custom showpieces
const CUSTOM_NAMES = {
  dragon: {
    crimson: 'Dragon', obsidian: 'Obsidian dragon', azure: 'Azure dragon', frost: 'Frost dragon',
    emerald: 'Emerald dragon', gold: 'Golden dragon', violet: 'Violet dragon', copper: 'Copper dragon', ivory: 'Ivory dragon',
    rose: 'Rose dragon', storm: 'Storm dragon',
  },
  robot: {
    rust: 'Rusty robot dog', steel: 'Steel robot dog', gold: 'Golden robot dog',
    copper: 'Copper robot dog', obsidian: 'Obsidian robot dog', ivory: 'Ivory robot dog',
    crimson: 'Crimson robot dog', jade: 'Jade robot dog',
  },
  mantis: {
    jade: 'Praying mantis', orchard: 'Amber praying mantis', orchid: 'Orchid praying mantis', teal: 'Teal praying mantis',
    crimson: 'Crimson praying mantis', obsidian: 'Obsidian praying mantis', frost: 'Frost praying mantis',
    gold: 'Golden praying mantis', violet: 'Violet praying mantis',
  },
  butterfly: {
    monarch: 'Monarch butterfly', morpho: 'Blue morpho butterfly', swallowtail: 'Tiger swallowtail butterfly',
    glass: 'Glasswing butterfly', ivory: 'Ivory ghost butterfly', violet: 'Violet emperor butterfly',
    crimson: 'Crimson swallowtail butterfly', emerald: 'Emerald birdwing butterfly',
    amber: 'Amber butterfly', ocean: 'Ocean blue butterfly',
  },
  android: {
    steel: 'Android', gold: 'Golden android', obsidian: 'Obsidian android', ivory: 'Ivory android',
    rose: 'Rose-gold gynoid', jade: 'Jade gynoid', copper: 'Copper android', crimson: 'Crimson android',
    violet: 'Violet android', cobalt: 'Cobalt android',
  },
  alien: {
    grey: 'Grey alien', green: 'Green alien', violet: 'Violet alien', crimson: 'Crimson alien', obsidian: 'Shadow alien',
    gold: 'Golden alien', azure: 'Azure alien', ivory: 'Ivory alien', rose: 'Rose alien',
  },
  ufo: {
    chrome: 'Flying saucer', gold: 'Golden saucer', emerald: 'Emerald saucer', violet: 'Violet saucer',
    crimson: 'Crimson saucer', obsidian: 'Obsidian saucer', azure: 'Azure saucer', copper: 'Copper saucer',
    rose: 'Rose saucer', pearl: 'Pearl saucer',
  },
};

function customName(kind, palette) {
  return (CUSTOM_NAMES[kind] && CUSTOM_NAMES[kind][palette]) || 'Procedural creature';
}

function pickDragonPalette(p) {
  if (W('crimson|red|scarlet|ruby|blood').test(p) && !W('black|obsidian|onyx|midnight|void').test(p)) return 'crimson';
  if (W('pink|rose|blossom|sakura|cherry|flamingo|peach').test(p)) return 'rose';
  if (W('black|obsidian|onyx|midnight|void|shadow|charcoal|dark').test(p)) return 'obsidian';
  if (W('copper|bronze|rust|rusty|brown|chocolate').test(p)) return 'copper';
  if (W('violet|purple|lavender|plum|magenta|amethyst|orchid').test(p)) return 'violet';
  if (W('ivory|cream|bone|parchment').test(p)) return 'ivory';
  if (W('storm|thunder|lightning|slate|grey|gray|smoke|ash').test(p)) return 'storm';
  if (W('white|frost|ice|icy|snow|snowy|pale|arctic|silver').test(p)) return 'frost';
  if (W('blue|azure|sapphire|sky|ocean|cobalt|teal|cyan|turquoise').test(p)) return 'azure';
  if (W('green|emerald|forest|jade|moss|lime').test(p)) return 'emerald';
  if (W('gold|golden|yellow|brass|gilded|amber|orange|honey').test(p)) return 'gold';
  return 'crimson';
}
function pickRobotPalette(p) {
  if (W('ivory|cream|white|pale|snow|frost').test(p)) return 'ivory';
  if (W('obsidian|black|onyx|midnight|dark|shadow|void').test(p)) return 'obsidian';
  if (W('crimson|red|scarlet|ruby').test(p)) return 'crimson';
  if (W('jade|green|emerald|mint').test(p)) return 'jade';
  if (W('copper|bronze|orange|brown').test(p)) return 'copper';
  if (W('chrome|silver|steel|polished|clean|blue|grey|gray').test(p) && !W('rust|rusty|rusted|corroded').test(p)) return 'steel';
  if (W('gold|golden|brass|gilded|yellow').test(p)) return 'gold';
  return 'rust';
}
function pickMantisPalette(p) {
  if (W('crimson|red|scarlet|ruby').test(p)) return 'crimson';
  if (W('obsidian|black|onyx|midnight|dark|shadow').test(p)) return 'obsidian';
  if (W('frost|white|pale|ivory|snow|ice|icy|silver|grey|gray').test(p)) return 'frost';
  if (W('violet|purple|plum|lavender|indigo').test(p)) return 'violet';
  if (W('pink|orchid|magenta|rose|blossom').test(p)) return 'orchid';
  if (W('gold|golden|yellow|brass|gilded|honey|sun').test(p)) return 'gold';
  if (W('orange|amber|brown|desert|rust').test(p)) return 'orchard';
  if (W('blue|teal|cyan|turquoise|aqua').test(p)) return 'teal';
  return 'jade';
}
function pickButterflyPalette(p) {
  if (W('firefly|lightning\\s*bug').test(p)) return 'amber';
  if (W('ocean|sea|teal|cyan|turquoise|aqua').test(p)) return 'ocean';
  if (W('blue|morpho|sapphire|azure|cobalt').test(p)) return 'morpho';
  if (W('swallowtail|tiger|yellow').test(p)) return 'swallowtail';
  if (W('amber|orange|gold|golden|honey|sun').test(p)) return 'amber';
  if (W('glass|clear|transparent|glasswing').test(p)) return 'glass';
  if (W('white|ivory|cream|ghost|pale').test(p)) return 'ivory';
  if (W('purple|violet|lavender|pink|rose|magenta|orchid|plum').test(p)) return 'violet';
  if (W('red|crimson|scarlet|ruby|ember').test(p)) return 'crimson';
  if (W('green|emerald|jade|moss').test(p)) return 'emerald';
  return 'monarch';
}
function pickAndroidPalette(p) {
  if (W('rose|rose-?gold|pink').test(p)) return 'rose';
  if (W('ivory|cream|white|pale|snow|pearl').test(p)) return 'ivory';
  if (W('obsidian|black|onyx|midnight|dark|shadow').test(p)) return 'obsidian';
  if (W('crimson|red|scarlet|ruby|ember').test(p)) return 'crimson';
  if (W('violet|purple|lavender|orchid|plum').test(p)) return 'violet';
  if (W('cobalt|blue|azure|sapphire|teal|cyan|turquoise').test(p)) return 'cobalt';
  if (W('copper|bronze|rust|rusty|orange|brown').test(p)) return 'copper';
  if (W('gold|golden|brass|gilded|yellow').test(p)) return 'gold';
  if (W('jade|green|emerald|mint').test(p)) return 'jade';
  if (W('female|girl|woman|gynoid|fembot').test(p)) return 'rose';
  return 'steel';
}
function pickAlienPalette(p) {
  if (W('green|lime|emerald|slime').test(p)) return 'green';
  if (W('rose|pink|magenta|blossom').test(p)) return 'rose';
  if (W('violet|purple|lavender|orchid|plum').test(p)) return 'violet';
  if (W('crimson|red|scarlet|ruby|ember').test(p)) return 'crimson';
  if (W('obsidian|black|dark|shadow|void|onyx').test(p)) return 'obsidian';
  if (W('gold|golden|yellow|amber|honey').test(p)) return 'gold';
  if (W('azure|blue|cobalt|sapphire|teal|cyan|turquoise|aqua').test(p)) return 'azure';
  if (W('ivory|white|bone|pale|pearl|cream').test(p)) return 'ivory';
  return 'grey';
}
function pickUfoPalette(p) {
  if (W('gold|golden|brass|yellow').test(p)) return 'gold';
  if (W('emerald|green|jade').test(p)) return 'emerald';
  if (W('rose|pink|magenta|blossom').test(p)) return 'rose';
  if (W('violet|purple|lavender|orchid|plum').test(p)) return 'violet';
  if (W('crimson|red|scarlet|ruby|ember').test(p)) return 'crimson';
  if (W('obsidian|black|dark|shadow|stealth|onyx').test(p)) return 'obsidian';
  if (W('azure|blue|cobalt|sapphire|cyan|teal|turquoise').test(p)) return 'azure';
  if (W('copper|bronze|rust|rusty|orange|brown').test(p)) return 'copper';
  if (W('pearl|ivory|white|cream|bone').test(p)) return 'pearl';
  return 'chrome';
}

function customRecipe(kind, prompt, p, hash) {
  const seed = (hash % 500) + 1;
  if (kind === 'dragon') {
    const palette = pickDragonPalette(p);
    const queen = W('dragoness|she-dragon|she\\s*dragon|dragon\\s*queen|queen\\s*dragon|mother\\s*dragon|female\\s*dragon').test(p);
    const base = customName('dragon', palette);
    return {
      kind: 'creature', source: 'custom', custom: 'dragon', name: queen ? `${base} queen` : base, latin: 'Draco proceduralis',
      prompt, palette, seed, options: { seed, palette },
      blurb: 'Hand-built in code: a deformable spline spine, scalloped wing membranes and a live fire-breath emitter.',
    };
  }
  if (kind === 'dinosaur') {
    let name = 'Dinosaur', latin = 'Dinosauria';
    if (W('t-?rex|tyrannosaurus|trex').test(p)) { name = 'Tyrannosaurus rex'; latin = 'Tyrannosaurus rex'; }
    else if (W('raptor|velociraptor|deinonychus').test(p)) { name = 'Velociraptor'; latin = 'Velociraptor mongoliensis'; }
    else if (W('stegosaurus').test(p)) { name = 'Stegosaurus'; latin = 'Stegosaurus stenops'; }
    else if (W('triceratops').test(p)) { name = 'Triceratops'; latin = 'Triceratops horridus'; }
    else if (W('brachiosaurus|diplodocus|apatosaurus|sauropod').test(p)) { name = 'Brachiosaurus'; latin = 'Brachiosaurus altithorax'; }
    else if (W('spinosaurus').test(p)) { name = 'Spinosaurus'; latin = 'Spinosaurus aegyptiacus'; }
    else if (W('ankylosaurus').test(p)) { name = 'Ankylosaurus'; latin = 'Ankylosaurus magniventris'; }
    else if (W('pterodactyl|pteranodon|pterosaur').test(p)) { name = 'Pteranodon'; latin = 'Pteranodon longiceps'; }
    const picked = pickDragonPalette(p);
    const palette = picked === 'crimson' ? 'emerald' : picked;
    return {
      kind: 'creature', source: 'custom', custom: 'dragon', name, latin,
      prompt, palette, seed, options: { seed, palette },
      blurb: 'Built in code on the dragon rig: a spline spine, heavy jaws, scalloped wing membranes and a live fire-breath emitter.',
    };
  }
  if (kind === 'phoenix') {
    const palette = W('blue|azure|frost|white|silver').test(p) ? 'frost' : W('emerald|green').test(p) ? 'emerald' : W('violet|purple|pink').test(p) ? 'violet' : 'gold';
    return {
      kind: 'creature', source: 'custom', custom: 'dragon', name: 'Phoenix', latin: 'Phoenix proceduralis',
      prompt, palette, seed, options: { seed, palette },
      blurb: 'A fire bird built in code on the dragon rig, with glowing embers, ember wings and a live fire-breath emitter.',
    };
  }
  if (kind === 'robot') {
    const palette = pickRobotPalette(p);
    return {
      kind: 'creature', source: 'custom', custom: 'robot', name: customName('robot', palette), latin: 'Canis mechanicus',
      prompt, palette, seed, options: { seed, palette },
      blurb: 'Hand-built in code: riveted plates, brass hydraulics and glowing lens eyes, animated by procedural joint rigs.',
    };
  }
  if (kind === 'mantis') {
    let name = null, latin = 'Mantis religiosa', blurb = 'Hand-built in code: a glossy clearcoat exoskeleton, spined raptorial forelegs and animated leaf wing cases.';
    if (W('grasshopper').test(p)) { name = 'Grasshopper'; latin = 'Caelifera'; blurb = 'A leaping insect built in code on the mantis rig, with folded wings, big eyes and a hopping display.'; }
    else if (W('cricket').test(p)) { name = 'Cricket'; latin = 'Gryllidae'; blurb = 'A singing insect built in code on the mantis rig, with folded wings, long antennae and a hopping display.'; }
    else if (W('locust').test(p)) { name = 'Locust'; latin = 'Locusta migratoria'; blurb = 'A swarming insect built in code on the mantis rig, with folded wings, big eyes and a hopping display.'; }
    else if (W('stick\\s*insect|stick\\s*bug').test(p)) { name = 'Stick insect'; latin = 'Phasmatodea'; blurb = 'A twig-like insect built in code on the mantis rig, with folded wings and slow swaying motion.'; }
    else if (W('leaf\\s*insect').test(p)) { name = 'Leaf insect'; latin = 'Phylliidae'; blurb = 'A leaf-like insect built in code on the mantis rig, with folded wings and slow swaying motion.'; }
    const palette = pickMantisPalette(p);
    return {
      kind: 'creature', source: 'custom', custom: 'mantis', name: name || customName('mantis', palette), latin,
      prompt, palette, seed, options: { seed, palette }, blurb,
    };
  }
  if (kind === 'butterfly') {
    let name = null, latin = 'Lepidoptera proceduralis', blurb = 'Hand-built in code: painted wing membranes on a flapping rig, with drifting pollen motes.';
    if (W('dragonfly').test(p)) { name = 'Dragonfly'; latin = 'Anisoptera'; blurb = 'A fast flying insect built in code on the butterfly wing rig, with long painted wings and big compound eyes.'; }
    else if (W('firefly|lightning\\s*bug').test(p)) { name = 'Firefly'; latin = 'Lampyridae'; blurb = 'A glowing night insect built in code on the butterfly wing rig, with lantern light and drifting glowing motes.'; }
    else if (W('moth').test(p)) { name = 'Moth'; latin = 'Lepidoptera'; blurb = 'A dusty-winged night insect built in code on the butterfly wing rig, with painted wings and drifting dust motes.'; }
    else if (W('honey\\s*bee|honeybee|bumblebee|bee').test(p)) { name = W('bumblebee').test(p) ? 'Bumblebee' : 'Honey bee'; latin = 'Anthophila'; blurb = 'A busy pollinator built in code on the butterfly wing rig, with painted wings and drifting pollen motes.'; }
    else if (W('wasp|hornet').test(p)) { name = W('hornet').test(p) ? 'Hornet' : 'Wasp'; latin = 'Vespidae'; blurb = 'A stinging insect built in code on the butterfly wing rig, with painted wings and drifting motes.'; }
    let palette = pickButterflyPalette(p);
    if (name === 'Dragonfly' && palette === 'monarch') palette = 'ocean';
    return {
      kind: 'creature', source: 'custom', custom: 'butterfly', name: name || customName('butterfly', palette), latin,
      prompt, palette, seed, options: { seed, palette }, blurb,
    };
  }
  if (kind === 'android') {
    const palette = pickAndroidPalette(p);
    const gynoid = W('gynoid|fembot|female\\s*(?:robot|android)|woman\\s*robot|female|she').test(p);
    const base = customName('android', palette);
    return {
      kind: 'creature', source: 'custom', custom: 'android',
      name: gynoid ? (palette === 'rose' ? 'Rose-gold gynoid' : base.replace(/android/i, 'gynoid')) : base,
      latin: 'Automa humanoidale', prompt, palette, seed, options: { seed, palette },
      blurb: 'Hand-built in code: a poseable humanoid frame with brushed plates, joint rings and a glowing visor, animated by a procedural joint rig.',
    };
  }
  if (kind === 'alien') {
    const palette = pickAlienPalette(p);
    const queen = W('queen|empress|mother|brood|female\\s*alien').test(p);
    return {
      kind: 'creature', source: 'custom', custom: 'alien', name: queen ? 'Alien queen' : customName('alien', palette),
      latin: queen ? 'Regina extraterrestris' : 'Extraterrestrial', prompt, palette, seed,
      options: { seed, palette, ...(queen ? { queen: true } : {}) },
      blurb: queen
        ? 'A towering alien queen built in code: a crested crown, long claws, heavy tail and a piercing shriek.'
        : 'Hand-built in code: a big-headed alien with glossy black eyes, long fingers, a whip tail and glowing psi nodes.',
    };
  }
  if (kind === 'ufo') {
    const palette = pickUfoPalette(p);
    let name = customName('ufo', palette), size = null;
    if (W('mothership|mother\\s*ship|flagship|carrier').test(p)) { name = W('mothership|mother\\s*ship').test(p) ? 'Mothership' : 'Flagship saucer'; size = 1.45; }
    else if (W('scout|probe|mini').test(p)) { name = `Scout ${name.toLowerCase()}`; size = 0.7; }
    return {
      kind: 'creature', source: 'custom', custom: 'ufo', name, latin: 'Navis volans', prompt, palette, seed,
      options: { seed, palette, ...(size ? { size } : {}) },
      blurb: 'Hand-built in code: a spinning saucer with a glass dome, glowing rim lights, landing struts and a shimmering tractor beam.',
    };
  }
  const palette = pickButterflyPalette(p);
  return {
    kind: 'creature', source: 'custom', custom: 'butterfly', name: customName('butterfly', palette), latin: 'Lepidoptera proceduralis',
    prompt, palette, seed, options: { seed, palette },
    blurb: 'Hand-built in code: painted wing membranes on a flapping rig, with drifting pollen motes.',
  };
}

// ------------------------------------------------------------------ library rules
function lib(over) {
  return {
    kind: 'creature', source: 'library', species: 'fox', quality: 'high', name: 'Fox', blurb: '', options: {}, ...over,
  };
}

const SONGBIRDS = [
  [/woodpecker/, 'Woodpecker', 'Picidae', 0.68],
  [/kingfisher/, 'Kingfisher', 'Alcedinidae', 0.58],
  [/hummingbird/, 'Hummingbird', 'Trochilidae', 0.3],
  [/swallow/, 'Swallow', 'Hirundinidae', 0.48],
  [/cardinal/, 'Northern cardinal', 'Cardinalis cardinalis', 0.5],
  [/bluebird|blue\s*bird/, 'Bluebird', 'Sialia', 0.48],
  [/goldfinch/, 'Goldfinch', 'Carduelis carduelis', 0.42],
  [/robin/, 'Robin', 'Erithacus rubecula', 0.54],
  [/sparrow/, 'Sparrow', 'Passer domesticus', 0.5],
  [/finch/, 'Finch', 'Fringillidae', 0.45],
  [/canary/, 'Canary', 'Serinus canaria', 0.45],
  [/wren/, 'Wren', 'Troglodytidae', 0.4],
  [/starling/, 'Starling', 'Sturnus vulgaris', 0.56],
  [/thrush/, 'Thrush', 'Turdus philomelos', 0.62],
  [/nightingale/, 'Nightingale', 'Luscinia megarhynchos', 0.5],
  [/mockingbird/, 'Mockingbird', 'Mimus polyglottos', 0.62],
  [/oriole/, 'Oriole', 'Oriolidae', 0.52],
  [/lark/, 'Lark', 'Alaudidae', 0.55],
  [/bunting/, 'Bunting', 'Emberiza', 0.45],
  [/warbler/, 'Warbler', 'Sylviidae', 0.4],
  [/chickadee/, 'Chickadee', 'Poecile', 0.4],
];

const RULES = [
  // ---- lizards and crocodilians: snake rig with a shorter, heavier body
  {
    re: W('lizard|gecko|iguana|chameleon|skink|anole|komodo|monitor\\s*lizard|bearded\\s*dragon|crocodile|croc|alligator|gator|caiman|gila\\s*monster|turtle|tortoise|terrapin'),
    make: (prompt, p) => {
      const base = { seed: 8, quality: 'high', variant: 'corn' };
      const juv = W('baby|hatchling|juvenile|young').test(p);
      if (W('turtle|tortoise|terrapin').test(p)) {
        const sea = W('sea\\s*turtle|seaturtle').test(p);
        const name = W('tortoise').test(p) ? 'Tortoise' : sea ? 'Sea turtle' : 'Turtle';
        const rec = lib({ species: 'snake', name: juv ? `${name} hatchling` : name, latin: 'Testudines', options: { ...base, age: juv ? 'juvenile' : 'adult', overrides: { size: sea ? 1.35 : 0.7, shape: { length: 0.62, girth: sea ? 1.85 : 1.6, head: 1.12, tail: 0.45 } } }, blurb: 'A reptile built on the snake rig with a short body, stout head and slow crawl — an approximation without a shell.' });
        rec.approximate = true; rec.approximateSpecies = 'snake';
        return rec;
      }
      if (W('crocodile|croc|alligator|gator|caiman').test(p)) {
        const name = W('alligator|gator').test(p) ? 'Alligator' : W('caiman').test(p) ? 'Caiman' : 'Crocodile';
        return lib({ species: 'snake', name: juv ? `${name} hatchling` : name, latin: 'Crocodylia', options: { ...base, age: juv ? 'juvenile' : 'adult', overrides: { size: 1.45, shape: { length: 1.05, girth: 2.35, head: 1.85, tail: 1.05 } } }, blurb: 'A scaled reptile built on the snake rig with a heavy body, broad jaws and a long tail.' });
      }
      if (W('komodo|monitor').test(p)) return lib({ species: 'snake', name: 'Komodo dragon', latin: 'Varanus komodoensis', options: { ...base, overrides: { size: 1.0, shape: { length: 0.9, girth: 1.45, head: 1.35, tail: 1.05 } } }, blurb: 'A big monitor lizard built on the snake rig with a heavier body and a broad head.' });
      if (W('gecko').test(p)) return lib({ species: 'snake', name: W('leopard').test(p) ? 'Leopard gecko' : 'Gecko', latin: 'Gekkota', options: { ...base, overrides: { size: 0.34, shape: { length: 0.58, girth: 1.18, head: 1.3, tail: 0.9 } } }, blurb: 'A small wall-climbing lizard built on the snake rig with a compact body and wide head.' });
      if (W('iguana').test(p)) return lib({ species: 'snake', name: 'Iguana', latin: 'Iguana iguana', options: { ...base, overrides: { size: 0.85, shape: { length: 0.82, girth: 1.25, head: 1.18, tail: 1.15 } } }, blurb: 'A large plant-eating lizard built on the snake rig with a deep body and a long tail.' });
      if (W('chameleon').test(p)) return lib({ species: 'snake', name: 'Chameleon', latin: 'Chamaeleonidae', options: { ...base, overrides: { size: 0.45, shape: { length: 0.55, girth: 1.38, head: 1.28, tail: 0.85 } } }, blurb: 'A slow-climbing lizard built on the snake rig with a tall body and a curled tail.' });
      return lib({ species: 'snake', name: 'Lizard', latin: 'Lacertilia', options: { ...base, overrides: { size: 0.55, shape: { length: 0.72, girth: 1.16, head: 1.22, tail: 1.05 } } }, blurb: 'A scaled reptile built on the snake rig with a shorter body, a stronger jaw and a long tail.' });
    },
  },
  // ---- relatives: pachyderms, primates, islanders, night flyers, sea folk and more insects
  // These map a requested species onto the closest library rig. Each record is flagged
  // `approximate`, so the toast, plan facts and summary say it is an approximation.
  {
    re: W('elephant|mammoth|mastodon|giraffe|zebra|hippo|hippopotamus|rhino|rhinoceros|tapir|camel|dromedary|camel\\s*spider|capybara|kangaroo|wallaby|koala|wombat|sloth(?!\\s*bear)|raccoon|skunk|hedgehog|porcupine|bat[-\\s]?eared\\s*fox|bat|seal(?!\\s*point)|sea\\s*lion|walrus|lemur|monkey|gorilla|chimpanzee|chimp|baboon|orangutan|ostrich|emu|rhea|kiwi|toucan|hornbill|hoopoe|dodo|eel|moray|manta\\s*ray|stingray|seahorse|jellyfish|starfish|sea\\s*urchin|armadillo|pangolin|sabertooth|saber-toothed|smilodon|megalodon|ant\\s*lion|antlion|ant|(?:elephant|rhino|rhinoceros|stag|dung|tiger|jewel|click|hercules|scarlet)\\s+beetle|termite|beetle|ladybug|ladybird'),
    make: (prompt, p) => {
      const juv = W('baby|cub|joey|piglet|pup|kitten|hatchling|juvenile|young').test(p);
      const age = juv ? 'juvenile' : 'adult';
      const mk = (species, name, latin, variant, overrides, blurb) => {
        const rec = lib({ species, name, latin, options: { seed: 8, quality: 'high', age, ...(variant ? { variant } : {}), ...(overrides ? { overrides } : {}) }, blurb });
        rec.approximate = true; rec.approximateSpecies = species;
        return rec;
      };
      // compounds must be recognised before their first word
      if (W('seal\\s*point|colorpoint|colourpoint').test(p)) return null;
      if (W('camel\\s*spider|wind\\s*scorpion|sun\\s*spider').test(p)) return mk('spider', 'Camel spider', 'Solifugae', 'tarantula', { size: 0.7, legK: 1.15, abdK: 1.35, coatWarmth: 0.55 }, 'A desert arachnid built on the spider rig with long legs, big jaws and a quick scuttle.');
      if (W('ant\\s*lion|antlion').test(p)) return mk('spider', 'Antlion', 'Myrmeleontidae', 'wolf', { size: 0.45, legK: 0.7, abdK: 1.7, coatWarmth: 0.2 }, 'A winged insect built on the spider rig with four long wings and a short adult life.');
      if (W('elephant\\s*beetle').test(p)) return mk('spider', 'Elephant beetle', 'Megasoma elephas', 'tarantula', { size: 0.75, legK: 0.55, abdK: 1.9, coatWarmth: 0.35 }, 'A heavy beetle built on the spider rig with six legs and a broad rounded body.');
      if (W('(?:rhino|rhinoceros)\\s*beetle').test(p)) return mk('spider', 'Rhinoceros beetle', 'Dynastinae', 'tarantula', { size: 0.7, legK: 0.58, abdK: 1.9, coatWarmth: -0.1 }, 'A large beetle built on the spider rig with six legs and a glossy rounded body.');
      if (W('stag\\s*beetle').test(p)) return mk('spider', 'Stag beetle', 'Lucanidae', 'tarantula', { size: 0.58, legK: 0.6, abdK: 1.8, coatWarmth: -0.2 }, 'A beetle built on the spider rig with six legs and large jaw-like mandibles.');
      if (W('tiger\\s*beetle').test(p)) return mk('spider', 'Tiger beetle', 'Cicindelidae', 'tarantula', { size: 0.36, legK: 0.7, abdK: 1.6, coatWarmth: 0.7 }, 'A fast ground beetle built on the spider rig with six legs and long running limbs.');
      if (W('hercules\\s*beetle').test(p)) return mk('spider', 'Hercules beetle', 'Dynastes hercules', 'tarantula', { size: 0.9, legK: 0.55, abdK: 2.0, coatWarmth: 0.45 }, 'A very large horned beetle built on the spider rig with six legs and a broad rounded body.');
      if (W('dung\\s*beetle').test(p)) return mk('spider', 'Dung beetle', 'Scarabaeinae', 'tarantula', { size: 0.4, legK: 0.65, abdK: 1.8, coatWarmth: -0.2 }, 'A sturdy beetle built on the spider rig with six legs and a rounded body.');
      if (W('jewel\\s*beetle').test(p)) return mk('spider', 'Jewel beetle', 'Buprestidae', 'tarantula', { size: 0.38, legK: 0.62, abdK: 1.75, coatWarmth: 0.35 }, 'A slim beetle built on the spider rig with six legs and a glossy rounded body.');
      if (W('click\\s*beetle').test(p)) return mk('spider', 'Click beetle', 'Elateridae', 'tarantula', { size: 0.34, legK: 0.64, abdK: 2.0, coatWarmth: 0.1 }, 'A long-bodied beetle built on the spider rig with six legs and a rounded body.');
      if (W('scarlet\\s*beetle').test(p)) return mk('spider', 'Scarlet beetle', 'Scarabaeidae', 'tarantula', { size: 0.36, legK: 0.62, abdK: 1.8, coatWarmth: 1.1 }, 'A bright beetle built on the spider rig with six legs and a rounded body.');
      if (W('bat[-\\s]?eared\\s*fox').test(p)) return mk('fox', 'Bat-eared fox', 'Otocyon megalotis', 'silver', { size: 0.72, ear: 1.55, tailBrush: 0.85, coatWarmth: 0.4 }, 'A small fox built on the fox rig with very large ears and a grizzled coat.');
      if (W('elephant\\s*seal').test(p)) return mk('shark', 'Elephant seal', 'Mirounga', 'blacktip', { size: 0.95, girthK: 1.35 }, 'A large sea creature built on the shark rig with a heavy body and a gentle swim.');
      if (W('elephant\\s*shrew').test(p)) return mk('rat', 'Elephant shrew', 'Macroscelididae', 'agouti', { size: 1.1, tail: 1.15, tailThick: 0.8, ear: 0.75, muzzle: 1.25, coatWarmth: 0.35 }, 'A small insect hunter built on the rat rig with a long flexible snout and quick feet.');
      if (W('elephant|mammoth|mastodon').test(p)) {
        if (W('mammoth').test(p)) return mk('cow', 'Woolly mammoth', 'Mammuthus primigenius', 'highland', { size: 1.9 }, 'A giant shaggy relative of the elephant built on the highland cow rig with a long coat and heavy build.');
        return mk('cow', 'Elephant', 'Elephantidae', 'angus', { size: 1.9, horns: null, udder: 0 }, 'A huge grazer built on the cattle rig with a heavy body, thick legs and a slow walk — an approximation with no trunk or tusks.');
      }
      if (W('giraffe').test(p)) return mk('deer', 'Giraffe', 'Giraffa camelopardalis', 'summer', { size: 1.78 }, 'A tall browser built on the deer rig with long legs and a short coat — an approximation without a giraffe\'s long neck.');
      if (W('zebra').test(p)) return mk('horse', 'Zebra', 'Equus quagga', 'black', { size: 1.0 }, 'A wild horse built on the horse rig with a stocky build and upright mane — an approximation without stripes.');
      if (W('hippo|hippopotamus').test(p)) return mk('cow', 'Hippopotamus', 'Hippopotamus amphibius', 'angus', { size: 1.35, horns: null, udder: 0 }, 'A massive river grazer built on the cattle rig with a barrel body and short legs — an approximation without a hippo\'s huge mouth.');
      if (W('rhino|rhinoceros').test(p)) return mk('cow', 'Rhinoceros', 'Rhinocerotidae', 'angus', { size: 1.68, horns: null, udder: 0 }, 'A huge plant-eater built on the cattle rig with a heavy body and thick legs — an approximation without a horn.');
      if (W('tapir').test(p)) return mk('boar', 'Tapir', 'Tapiridae', null, { size: 0.95 }, 'A forest browser built on the boar rig with a stout body, short legs and a rounded snout.');
      if (W('camel|dromedary').test(p)) return mk('horse', 'Camel', 'Camelus dromedarius', 'dun', { size: 1.3 }, 'A desert trekker built on the horse rig with a tall stance and a sandy coat — an approximation without a hump.');
      if (W('capybara').test(p)) return mk('rat', 'Capybara', 'Hydrochoerus hydrochaeris', 'agouti', { size: 5.0, tail: 0.08, tailThick: 0.2, ear: 0.55, muzzle: 0.95, coatWarmth: 0.35 }, 'A giant semi-aquatic rodent built on the rat rig with a barrel body, blunt snout and almost no tail.');
      if (W('kangaroo').test(p)) return mk('rabbit', 'Kangaroo', 'Macropus giganteus', 'fawn', { size: 4.2, ear: 1.1 }, 'A hopping giant built on the rabbit rig with powerful hind legs and a short tail — a scaled approximation.');
      if (W('wallaby').test(p)) return mk('rabbit', 'Wallaby', 'Notamacropus', 'fawn', { size: 2.4, ear: 1.05 }, 'A small hopper built on the rabbit rig with strong hind legs and a short tail.');
      if (W('koala').test(p)) return mk('bear', 'Koala', 'Phascolarctos cinereus', 'eurasian', { size: 0.7 }, 'A sleepy tree climber built on the bear rig with a round body and a soft grey coat.');
      if (W('wombat').test(p)) return mk('bear', 'Wombat', 'Vombatus ursinus', 'black', { size: 0.45 }, 'A stocky burrower built on the bear rig with a squat body, short legs and coarse fur.');
      if (W('sloth').test(p)) return mk('bear', 'Sloth', 'Bradypus tridactylus', 'eurasian', { size: 0.55 }, 'A slow tree climber built on the bear rig with a gentle face and a shaggy coat.');
      if (W('raccoon').test(p)) return mk('fox', 'Raccoon', 'Procyon lotor', 'silver', { size: 0.72, tail: 0.9, tailBrush: 0.9, ear: 0.9, muzzle: 0.92 }, 'A masked night forager built on the fox rig with a grey coat, bushy tail and nimble paws.');
      if (W('skunk').test(p)) return mk('fox', 'Skunk', 'Mephitis mephitis', 'urban', { size: 0.75, tail: 1.05, tailBrush: 1.1, ruff: 0.6 }, 'A night forager built on the fox rig with a high plume tail and short legs.');
      if (W('hedgehog').test(p)) return mk('rat', 'Hedgehog', 'Erinaceus europaeus', 'agouti', { size: 1.8, tail: 0.3, tailThick: 0.45, ear: 0.6, muzzle: 0.9, coatWarmth: 0.3, coatLightness: 0.15 }, 'A small night forager built on the rat rig with a round body, small ears and a short tail — an approximation without spines.');
      if (W('porcupine').test(p)) return mk('rat', 'Porcupine', 'Hystrix cristata', 'dark', { size: 2.2, tail: 0.6, tailThick: 0.8, ear: 0.75, coatWarmth: 0.15 }, 'A stout rodent built on the rat rig with a short tail — an approximation without quills.');
      if (W('bat').test(p)) return mk('crow', 'Bat', 'Chiroptera', 'carrion', { size: 0.42, tailK: 0.35 }, 'A small night flyer built on the crow rig with dark wings and a quick flutter.');
      if (W('sea\\s*lion').test(p)) return mk('shark', 'Sea lion', 'Otariidae', 'white', { size: 0.7, girthK: 1.1 }, 'A playful sea creature built on the shark rig with a sleek body and a gentle swim — an approximation without flippers.');
      if (W('walrus').test(p)) return mk('shark', 'Walrus', 'Odobenus rosmarus', 'blacktip', { size: 0.88, girthK: 1.4 }, 'A heavy sea creature built on the shark rig with a bulky body — an approximation without tusks.');
      if (W('seal').test(p)) return mk('shark', 'Seal', 'Phocidae', 'blacktip', { size: 0.9, girthK: 1.2 }, 'A sleek sea creature built on the shark rig with a rounded body and a gentle swim — an approximation without flippers.');
      if (W('ring-?tailed\\s*lemur|lemur').test(p)) return mk('cat', W('ring-?tailed').test(p) ? 'Ring-tailed lemur' : 'Lemur', W('ring-?tailed').test(p) ? 'Lemur catta' : 'Lemuriformes', 'grey', { longhair: true, tail: 1.35, coatWarmth: 0.1, size: 0.85 }, 'A bright-eyed climber built on the cat rig with a thick coat, long tail and nimble paws.');
      if (W('gorilla').test(p)) return mk('bear', 'Gorilla', 'Gorilla gorilla', 'black', { size: 1.05 }, 'A powerful ape built on the bear rig with broad shoulders, heavy arms and a dark coat.');
      if (W('chimpanzee|chimp').test(p)) return mk('bear', 'Chimpanzee', 'Pan troglodytes', 'black', { size: 0.78 }, 'A clever ape built on the bear rig with a sturdy body, long arms and a dark coat.');
      if (W('baboon').test(p)) return mk('bear', 'Baboon', 'Papio', 'eurasian', { size: 0.78 }, 'A sturdy ape built on the bear rig with a warm coat.');
      if (W('orangutan').test(p)) return mk('bear', 'Orangutan', 'Pongo', 'eurasian', { size: 0.9 }, 'A red-haired ape built on the bear rig with a shaggy coat and a slow climb.');
      if (W('monkey').test(p)) return mk('fox', 'Monkey', 'Primates', 'red', { size: 0.85, slim: 0.82, tail: 1.6, tailBrush: 0.55, ear: 1.05, muzzle: 0.85, coatWarmth: 0.25, ruff: 0.4 }, 'A clever climber built on the fox rig with a slim body and a long tail.');
      if (W('ostrich').test(p)) return mk('chicken', 'Ostrich', 'Struthio camelus', 'australorp', { size: 2.4 }, 'A large flightless bird built on the chicken rig — an approximation without a long neck or long legs.');
      if (W('emu').test(p)) return mk('chicken', 'Emu', 'Dromaius novaehollandiae', 'buff', { size: 2.0 }, 'A large flightless bird built on the chicken rig — an approximation without a long neck or long legs.');
      if (W('rhea').test(p)) return mk('chicken', 'Rhea', 'Rhea americana', 'barred', { size: 1.8 }, 'A large flightless bird built on the chicken rig with a soft grey coat — an approximation.');
      if (W('kiwi').test(p)) return mk('chicken', 'Kiwi', 'Apteryx', 'buff', { size: 0.5 }, 'A small flightless night bird built on the chicken rig with a round body and stout legs.');
      if (W('toucan').test(p)) return mk('crow', 'Toucan', 'Ramphastidae', 'american', { size: 0.82, tailK: 0.95 }, 'A forest bird built on the crow rig with a strong body — an approximation without a toucan\'s huge bill.');
      if (W('hornbill').test(p)) return mk('crow', 'Hornbill', 'Bucerotidae', 'carrion', { size: 0.9, tailK: 1.05 }, 'A forest bird built on the crow rig with a strong body — an approximation without a hornbill\'s casque.');
      if (W('hoopoe').test(p)) return mk('crow', 'Hoopoe', 'Upupa epops', 'carrion', { size: 0.6, tailK: 1.05 }, 'A ground bird built on the crow rig with a slim body — an approximation without a fan crest.');
      if (W('dodo').test(p)) return mk('chicken', 'Dodo', 'Raphus cucullatus', 'buff', { size: 1.35 }, 'A plump flightless bird built on the chicken rig with a heavy body and short legs.');
      if (W('eel|moray').test(p)) return mk('snake', W('moray').test(p) ? 'Moray eel' : 'Eel', 'Anguilliformes', 'corn', { size: 1.25, shape: { length: 1.35, girth: 0.82, head: 0.92, tail: 1.0 } }, 'A long fish built on the snake rig with a slim ribbon body and a smooth swim.');
      if (W('manta\\s*ray|stingray').test(p)) return mk('shark', W('manta').test(p) ? 'Manta ray' : 'Stingray', W('manta').test(p) ? 'Mobula birostris' : 'Myliobatiformes', 'blacktip', { size: 1.15, girthK: 1.5 }, 'A flat gliding ray built on the shark rig with wide fins and a long tail.');
      if (W('seahorse').test(p)) return mk('fish', 'Seahorse', 'Hippocampus', 'goldfish', { size: 0.36 }, 'A tiny fish built on the fish rig with a golden coat and drifting fins — an approximation.');
      if (W('jellyfish').test(p)) return mk('spider', 'Jellyfish', 'Medusozoa', 'wolf', { size: 0.55, legK: 1.25, abdK: 3.0, coatLightness: 0.3, coatWarmth: -0.2 }, 'A drifting sea creature built on the spider rig with a domed body and trailing limbs.');
      if (W('starfish').test(p)) return mk('spider', 'Starfish', 'Asteroidea', 'tarantula', { size: 0.55, legK: 0.5, abdK: 1.25, coatWarmth: 0.5 }, 'A sea creature built on the spider rig with short arms and a rounded body.');
      if (W('sea\\s*urchin').test(p)) return mk('spider', 'Sea urchin', 'Echinoidea', 'wolf', { size: 0.4, legK: 0.45, abdK: 1.8 }, 'A sea creature built on the spider rig with a round body and thin limbs.');
      if (W('armadillo').test(p)) return mk('rat', 'Armadillo', 'Dasypodidae', 'dark', { size: 1.25, tail: 1.0, tailThick: 1.1, ear: 0.7, muzzle: 0.98, coatWarmth: 0.25 }, 'A low digger built on the rat rig with strong claws — an approximation without a shell.');
      if (W('pangolin').test(p)) return mk('rat', 'Pangolin', 'Manis', 'dark', { size: 1.15, tail: 1.05, tailThick: 1.1, ear: 0.5, muzzle: 1.05 }, 'A long-tailed anteater built on the rat rig with strong digging claws.');
      if (W('sabertooth|saber-toothed|smilodon').test(p)) return mk('snowleopard', 'Saber-toothed cat', 'Smilodon fatalis', 'snow', { coatWarmth: 0.85, coatLightness: 0.05, size: 1.2 }, 'A heavy prehistoric cat built on the snow leopard rig with a warm coat — an approximation without saber teeth.');
      if (W('megalodon').test(p)) return mk('shark', 'Megalodon', 'Otodus megalodon', 'white', { size: 2.0 }, 'A giant prehistoric shark built on the shark rig with a massive body and a powerful tail.');
      if (W('ladybug|ladybird').test(p)) return mk('spider', 'Ladybug', 'Coccinellidae', 'tarantula', { size: 0.2, legK: 0.55, abdK: 1.65, coatWarmth: 1.1 }, 'A tiny round beetle built on the spider rig with short legs and a bright rounded body.');
      if (W('beetle').test(p)) return mk('spider', 'Beetle', 'Coleoptera', 'tarantula', { size: 0.5, legK: 0.6, abdK: 1.9, coatWarmth: 0.1 }, 'A small insect built on the spider rig with six legs and a rounded body.');
      if (W('termite').test(p)) return mk('spider', 'Termite', 'Isoptera', 'wolf', { size: 0.16, legK: 0.65, abdK: 2.0, coatLightness: 0.25 }, 'A tiny wood-eating insect built on the spider rig with a soft body and six legs.');
      return mk('spider', 'Ant', 'Formicidae', 'wolf', { size: 0.16, legK: 0.7, abdK: 1.8 }, 'A small social insect built on the spider rig with six legs and a busy scuttle.');
    },
  },
  // ---- big cats
  {
    re: W('snow\\s*leopard|snowleopard|leopard|leopardess|panther|ounce|tiger|tigress|jaguar|ocelot'),
    make: (prompt, p) => {
      const juv = W('cub|baby|kit|juvenile|young').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('tiger|tigress').test(p)) {
        const white = W('white|snow|pale|ivory').test(p);
        const tigress = W('tigress').test(p) || (W('female|she').test(p) && !W('male').test(p));
        return lib({ species: 'snowleopard', name: juv ? 'Tiger cub' : white ? 'White tiger' : tigress ? 'Tigress' : 'Tiger', latin: 'Panthera tigris', options: { seed: 14, quality: 'high', age, variant: 'snow', overrides: { coatWarmth: 1.0, coatLightness: white ? 0.4 : 0.18, size: 1.12 } }, blurb: 'A big striped cat built on the snow leopard rig with a heavier build and a warm orange coat.' });
      }
      if (W('leopardess').test(p)) return lib({ species: 'snowleopard', name: juv ? 'Leopard cub' : 'Leopardess', latin: 'Panthera pardus', options: { seed: 19, quality: 'high', age, variant: 'snow', overrides: { coatWarmth: 0.85, coatLightness: 0.1, size: 1.0 } }, blurb: 'A sleek spotted cat built on the snow leopard rig with a warm coat and a long ringed tail.' });
      if (W('jaguar').test(p)) return lib({ species: 'snowleopard', name: juv ? 'Jaguar cub' : 'Jaguar', latin: 'Panthera onca', options: { seed: 15, quality: 'high', age, variant: 'snow', overrides: { coatWarmth: 0.8, coatLightness: -0.2, size: 1.05 } }, blurb: 'A stocky spotted cat built on the snow leopard rig with a broad head and a warm coat.' });
      if (W('panther').test(p)) {
        const black = W('black|dark|obsidian|shadow|night|midnight').test(p);
        return lib({ species: 'snowleopard', name: juv ? 'Panther cub' : black ? 'Black panther' : 'Panther', latin: black ? 'Panthera pardus (melanistic)' : 'Panthera pardus', options: { seed: 16, quality: 'high', age, variant: 'snow', overrides: { coatWarmth: black ? -0.6 : 0.2, coatLightness: black ? -0.55 : 0, size: 1.02 } }, blurb: 'A sleek big cat built on the snow leopard rig with a long tail and quiet footfalls.' });
      }
      if (W('ocelot').test(p)) return lib({ species: 'snowleopard', name: 'Ocelot', latin: 'Leopardus pardalis', options: { seed: 17, quality: 'high', age, variant: 'snow', overrides: { coatWarmth: 0.9, coatLightness: 0.1, size: 0.78 } }, blurb: 'A small spotted wild cat built on the snow leopard rig with a warm coat and ringed tail.' });
      if (W('leopard').test(p) && W('white|snow|pale').test(p) && !W('snow\\s*leopard|snowleopard').test(p)) {
        return lib({ species: 'snowleopard', name: 'White leopard', latin: 'Panthera pardus', options: { seed: 18, quality: 'high', age, variant: 'snow', overrides: { coatLightness: 0.4 } }, blurb: 'A pale leopard built on the snow leopard rig with a light winter coat.' });
      }
      return lib({
        species: 'snowleopard', name: 'Snow leopard', latin: 'Panthera uncia',
        options: { seed: 1, quality: 'high', sex: /female|lioness|she$/.test(p) && !/male/.test(p) ? 'female' : 'female', age },
        blurb: 'A custom fork of the lion rig with a longer, heavier tail, thicker winter coat, rosettes and pale eyes.',
      });
    },
  },
  {
    re: W('lion|lioness|cougar|puma|mountain\\s*lion'),
    make: (prompt, p) => {
      if (W('cougar|puma|mountain\\s*lion').test(p)) {
        const cub = W('cub|baby|kitten|juvenile').test(p);
        return lib({ species: 'lion', name: cub ? 'Cougar cub' : 'Cougar', latin: 'Puma concolor', options: { seed: 21, quality: 'high', sex: 'female', age: cub ? 'juvenile' : 'adult', variant: 'tawny' }, blurb: 'A maneless big cat built on the lion rig with a tawny coat and a long, low prowl.' });
      }
      const female = W('lioness|female|she-lion').test(p);
      const cub = W('cub|baby|whelp|juvenile').test(p);
      const white = W('white|pale|snow|snowy|ivory').test(p);
      return lib({
        species: 'lion', name: cub ? 'Lion cub' : white ? 'White lion' : female ? 'Lioness' : 'Lion', latin: 'Panthera leo',
        options: { seed: 5, quality: 'high', sex: female || cub ? 'female' : 'male', age: cub ? 'juvenile' : 'adult', ...(white ? { variant: 'white' } : {}) },
        blurb: 'SDF-sculpted lion with a full mane, weighted skeleton and IK gaits.',
      });
    },
  },
  {
    re: W('cheetah'),
    make: (prompt, p) => lib({ species: 'cheetah', name: W('cub|baby|juvenile').test(p) ? 'Cheetah cub' : 'Cheetah', latin: 'Acinonyx jubatus', options: { seed: 2, quality: 'high', ...(W('cub|baby|juvenile').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A lean sprint specialist with a flexible spine rig.' }),
  },
  {
    re: W('mouse|mice|vole'),
    make: (prompt, p) => {
      if (W('vole').test(p)) return lib({ species: 'rat', name: 'Vole', latin: 'Microtus', options: { seed: 15, quality: 'high', age: 'adult', variant: W('white|albino').test(p) ? 'albino' : 'agouti', overrides: { size: 0.55, tail: 0.65, tailThick: 0.7, ear: 0.8, muzzle: 0.85 } }, blurb: 'A small burrowing rodent built on the rat rig with a short tail and a blunt snout.' });
      return lib({
        species: 'rat', name: 'Field mouse', latin: 'Apodemus sylvaticus',
        options: { seed: 3, quality: 'high', age: 'juvenile', variant: W('white|albino').test(p) ? 'albino' : W('brown|agouti').test(p) ? 'agouti' : 'wild', overrides: { size: 0.8 } },
        blurb: 'A juvenile rat rig scaled down into a twitchy, tiny field mouse.',
      });
    },
  },
  {
    re: W('red\\s*panda'),
    make: () => lib({ species: 'fox', name: 'Red panda', latin: 'Ailurus fulgens', options: { seed: 12, quality: 'high', variant: 'red', overrides: { ruff: 1.35, tailBrush: 1.25, ear: 0.95, coatWarmth: 0.45, muzzle: 0.9, juv: 0, size: 0.82 } }, blurb: 'A russet, thick-furred musteloid built on the fox template with a fuller ruff and brush.' }),
  },
  {
    re: W('cat|kitten|kitty|feline|tomcat|tabby|lynx|bobcat|caracal|savannah\\s*cat|siamese|tonkinese|colorpoint|colourpoint'),
    make: (prompt, p, hash) => {
      const wildName = W('lynx').test(p) ? 'Lynx' : W('bobcat').test(p) ? 'Bobcat' : W('caracal').test(p) ? 'Caracal' : null;
      if (wildName) {
        const cub = W('kitten|kit|cub|baby|juvenile').test(p);
        const latin = wildName === 'Lynx' ? 'Lynx lynx' : wildName === 'Bobcat' ? 'Lynx rufus' : 'Caracal caracal';
        const overrides = { longhair: true };
        if (wildName === 'Caracal') { overrides.size = 1.22; overrides.tail = 0.85; overrides.coatWarmth = 0.5; overrides.coatLightness = 0.18; }
        else { overrides.tail = 0.42; overrides.size = wildName === 'Lynx' ? 1.3 : 1.12; overrides.coatLightness = 0.12; }
        return lib({ species: 'cat', name: cub ? `${wildName} kitten` : wildName, latin, options: { seed: 23, quality: 'high', age: cub ? 'juvenile' : 'adult', variant: wildName === 'Caracal' ? 'grey' : 'mackerel', overrides }, blurb: 'A wild cat built on the domestic cat rig with a thick coat, tufted ears and a shorter tail.' });
      }
      const kitten = W('kitten|kit|baby|tiny').test(p);
      const colorpoint = W('seal\\s*point|colorpoint|colourpoint|siamese|tonkinese').test(p);
      let variant = colorpoint ? 'grey' : null;
      if (colorpoint) { /* keep grey colorpoint coat */ }
      else if (W('grey|gray|silver|blue\\s*(cat|russian)|blue\\s*point').test(p)) variant = 'grey';
      else if (W('tuxedo|suit').test(p)) variant = 'tuxedo';
      else if (W('calico|tortie|tortoiseshell').test(p)) variant = 'calico';
      else if (W('ginger|orange|red|marmalade|cream|gold|golden|yellow|sandy').test(p)) variant = 'ginger';
      else if (W('black|midnight|void').test(p) && !W('white|socks').test(p)) variant = 'black';
      else if (W('white|snow|ivory').test(p)) variant = 'tuxedo';
      else if (W('tabby|striped|mackerel|brown').test(p)) variant = 'mackerel';
      else if (W('classic|swirl').test(p)) variant = 'classic';
      const longhair = W('fluffy|long|longhair|plush|persian|ragdoll|maine|siberian|norwegian|angora').test(p);
      const overrides = {};
      if (longhair) overrides.longhair = true;
      if (colorpoint) overrides.eye = 'blue';
      if (W('blue eyes|blue-eyed').test(p)) overrides.eye = 'blue';
      else if (W('green eyes|green-eyed').test(p)) overrides.eye = 'green';
      else if (W('amber eyes|gold eyes|yellow eyes').test(p)) overrides.eye = 'gold';
      else if (W('odd eyes|heterochromia').test(p)) overrides.eye = 'odd';
      if (W('socks|mittens|white paws|white boots|tuxedo').test(p)) {
        overrides.white = 0.62; overrides.sockF = 0.075; overrides.sockH = 0.06; overrides.blaze = W('blaze|white face|white nose').test(p) ? 0.6 : 0.25;
      }
      let name = 'Cat';
      const pre = [];
      if (longhair) pre.push('Fluffy');
      if (variant === 'grey') pre.push('grey'); else if (variant === 'ginger') pre.push('ginger'); else if (variant === 'black') pre.push('black'); else if (variant === 'calico') pre.push('calico'); else if (variant === 'tuxedo') pre.push('tuxedo');
      if (kitten) pre.push('kitten');
      if (pre.length) name = pre.join(' ').replace(/^\w/, (c) => c.toUpperCase()) + ' cat';
      name = name.replace('Fluffy kitten cat', 'Fluffy kitten').replace('Fluffy grey kitten cat', 'Fluffy grey kitten');
      if (kitten) name = name.replace(/ cat$/, '') || 'Kitten';
      if (/kitten/.test(name) && !/cat$/.test(name) && pre[0] !== 'Kitten') name = name + '';
      if (colorpoint) name = kitten ? 'Seal point kitten' : 'Seal point cat';
      return lib({
        species: 'cat', name: kitten && name === 'Cat' ? 'Kitten' : name, latin: 'Felis catus',
        options: { seed: 9, quality: 'high', age: kitten ? 'juvenile' : 'adult', ...(variant ? { variant } : {}), ...(Object.keys(overrides).length ? { overrides } : {}) },
        blurb: colorpoint ? 'A domestic cat on the cat rig with a pale grey coat and blue eyes.' : 'A seeded domestic cat with painted tabby or solid coat, big slit-pupil eyes and an expressive tail.',
      });
    },
  },
  {
    re: W('pike|fish|trout|salmon|goldfish|koi|clownfish|bluegill|carp|bass|minnow|sardine|sharkling|tuna|mackerel|herring|anchovy|cod|catfish|angelfish|guppy|betta|tetra|pufferfish|puffer|sunfish'),
    make: (prompt, p) => {
      let variant = 'trout', name = 'Trout', latin = 'Oncorhynchus mykiss';
      let size = null;
      if (W('goldfish|koi').test(p)) { variant = 'goldfish'; name = W('koi').test(p) ? 'Koi carp' : 'Goldfish'; latin = 'Carassius auratus'; }
      else if (W('clownfish').test(p)) { variant = 'clownfish'; name = 'Clownfish'; latin = 'Amphiprion ocellaris'; }
      else if (W('bluegill|sunfish').test(p)) { variant = 'bluegill'; name = 'Bluegill'; latin = 'Lepomis macrochirus'; }
      else if (W('pike').test(p)) { name = 'Northern pike'; latin = 'Esox lucius'; variant = 'trout'; }
      else if (W('salmon').test(p)) { name = 'Salmon'; latin = 'Salmo salar'; variant = 'trout'; }
      else if (W('tuna').test(p)) { name = 'Bluefin tuna'; latin = 'Thunnus thynnus'; variant = 'trout'; size = 1.4; }
      else if (W('mackerel').test(p)) { name = 'Mackerel'; latin = 'Scomber scombrus'; variant = 'trout'; size = 0.75; }
      else if (W('sardine|anchovy|herring').test(p)) { name = W('herring').test(p) ? 'Herring' : W('anchovy').test(p) ? 'Anchovy' : 'Sardine'; latin = 'Clupeiformes'; variant = 'trout'; size = 0.55; }
      else if (W('cod').test(p)) { name = 'Cod'; latin = 'Gadus morhua'; variant = 'trout'; size = 1.2; }
      else if (W('catfish').test(p)) { name = 'Catfish'; latin = 'Siluriformes'; variant = 'trout'; size = 1.15; }
      else if (W('carp').test(p)) { name = 'Carp'; latin = 'Cyprinus carpio'; variant = 'trout'; size = 1.2; }
      else if (W('bass').test(p)) { name = 'Bass'; latin = 'Micropterus'; variant = 'trout'; size = 1.0; }
      else if (W('minnow').test(p)) { name = 'Minnow'; latin = 'Phoxinus phoxinus'; variant = 'trout'; size = 0.45; }
      else if (W('betta').test(p)) { name = 'Betta'; latin = 'Betta splendens'; variant = W('blue').test(p) ? 'bluegill' : 'goldfish'; size = 0.55; }
      else if (W('guppy').test(p)) { name = 'Guppy'; latin = 'Poecilia reticulata'; variant = W('blue').test(p) ? 'bluegill' : 'goldfish'; size = 0.45; }
      else if (W('tetra').test(p)) { name = 'Neon tetra'; latin = 'Paracheirodon innesi'; variant = 'bluegill'; size = 0.35; }
      else if (W('angelfish').test(p)) { name = 'Angelfish'; latin = 'Pterophyllum'; variant = 'bluegill'; size = 0.72; }
      else if (W('pufferfish|puffer').test(p)) { name = 'Pufferfish'; latin = 'Tetraodontidae'; variant = 'bluegill'; size = 0.65; }
      else if (W('gold|golden|yellow|orange|red').test(p)) { variant = 'goldfish'; name = W('orange|red').test(p) ? 'Goldfish' : 'Golden fish'; latin = 'Carassius auratus'; }
      else if (W('blue|neon|cyan').test(p)) { variant = 'bluegill'; name = 'Bluegill'; latin = 'Lepomis macrochirus'; }
      return lib({ species: 'fish', name, latin, options: { seed: 4, quality: 'high', variant, ...(size ? { overrides: { size } } : {}) }, blurb: 'An SDF-sculpted swimmer with procedural vermiculated scales and a travelling-wave spine.' });
    },
  },
  {
    re: W('shark|great\\s*white|hammerhead|blacktip|reef\\s*shark'),
    make: (prompt, p) => lib({ species: 'shark', name: W('hammerhead').test(p) ? 'Hammerhead shark' : W('blacktip|reef').test(p) ? 'Blacktip reef shark' : 'Great white shark', latin: W('hammerhead').test(p) ? 'Sphyrna mokarran' : 'Carcharodon carcharias', options: { seed: 4, quality: 'high', variant: W('blacktip|reef').test(p) ? 'blacktip' : 'white', ...(W('pup|baby|juvenile').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A cartilaginous predator driven by a undulating spine and its own water surface.' }),
  },
  {
    re: W('dolphin|whale|orca|porpoise|beluga|narwhal|manatee|dugong'),
    make: (prompt, p) => {
      const juv = W('calf|baby|pup|juvenile').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('orca|killer\\s*whale').test(p)) return lib({ species: 'shark', name: juv ? 'Orca calf' : 'Orca', latin: 'Orcinus orca', options: { seed: 11, quality: 'high', age, variant: 'white', overrides: { size: 1.4 } }, blurb: 'A black-and-white ocean hunter built on the shark rig with a tall dorsal fin and a powerful tail.' });
      if (W('dolphin').test(p)) return lib({ species: 'shark', name: juv ? 'Dolphin calf' : 'Dolphin', latin: 'Delphinidae', options: { seed: 11, quality: 'high', age, variant: 'white', overrides: { size: 0.58, girthK: 1.05 } }, blurb: 'A sleek ocean swimmer built on the shark rig with a curved back, dorsal fin and beak.' });
      if (W('porpoise').test(p)) return lib({ species: 'shark', name: juv ? 'Porpoise calf' : 'Porpoise', latin: 'Phocoenidae', options: { seed: 11, quality: 'high', age, variant: 'blacktip', overrides: { size: 0.38 } }, blurb: 'A small, shy ocean swimmer built on the shark rig.' });
      if (W('beluga|narwhal').test(p)) return lib({ species: 'shark', name: W('narwhal').test(p) ? 'Narwhal' : 'Beluga whale', latin: 'Monodontidae', options: { seed: 11, quality: 'high', age, variant: 'white', overrides: { size: 0.9 } }, blurb: 'A pale Arctic whale built on the shark rig with a rounded head and a strong tail.' });
      if (W('manatee|dugong').test(p)) return lib({ species: 'shark', name: W('dugong').test(p) ? 'Dugong' : 'Manatee', latin: 'Sirenia', options: { seed: 11, quality: 'high', age, variant: 'blacktip', overrides: { size: 0.68, girthK: 1.25 } }, blurb: 'A slow plant-eating sea mammal built on the shark rig with a rounded body.' });
      return lib({ species: 'shark', name: juv ? 'Whale calf' : 'Humpback whale', latin: 'Megaptera novaeangliae', options: { seed: 11, quality: 'high', age, variant: 'white', overrides: { size: 2.5, girthK: 1.15 } }, blurb: 'A giant ocean swimmer built on the shark rig with a broad body and a powerful tail.' });
    },
  },
  // ---- foxes and mustelids
  {
    re: W('fox|vixen|tod|otter|ferret|weasel|stoat|polecat|marten|mink|fisher|sable|badger|wolverine|meerkat|mongoose'),
    make: (prompt, p) => {
      const juv = W('kit|pup|cub|baby|juvenile|young').test(p);
      const age = juv ? 'juvenile' : undefined;
      const mk = (name, latin, variant, overrides, blurb) => lib({ species: 'fox', name, latin, options: { seed: 8, quality: 'high', ...(variant ? { variant } : {}), ...(age ? { age } : {}), overrides }, blurb });
      if (W('otter').test(p)) return mk(W('sea\\s*otter').test(p) ? 'Sea otter' : 'River otter', 'Lontra canadensis', 'urban', { ear: 0.5, muzzle: 0.88, tail: 1.2, tailBrush: 0.5, ruff: 0.5, slim: 0.86, coatWarmth: -0.4, coatLightness: -0.15, bib: 2.1 }, 'A sleek swimmer built on the fox rig with a long body, small ears and a thick rudder tail.');
      if (W('ferret').test(p)) return mk('Ferret', 'Mustela furo', 'cross', { ear: 0.72, muzzle: 0.85, tail: 1.12, tailBrush: 0.55, ruff: 0.45, slim: 0.82, coatLightness: 0.18, coatWarmth: 0.35, bib: 0.6 }, 'A playful mustelid built on the fox rig with a long body, short legs and a pale mask.');
      if (W('weasel|stoat|polecat|mink|sable|marten|fisher').test(p)) {
        let name = 'Weasel', latin = 'Mustela nivalis', size = 0.78, light = 0.08;
        if (W('stoat').test(p)) { name = 'Stoat'; latin = 'Mustela erminea'; }
        else if (W('polecat').test(p)) { name = 'Polecat'; latin = 'Mustela putorius'; }
        else if (W('mink').test(p)) { name = 'Mink'; latin = 'Neogale vison'; size = 0.95; }
        else if (W('sable').test(p)) { name = 'Sable'; latin = 'Martes zibellina'; size = 0.92; }
        else if (W('marten').test(p)) { name = 'Pine marten'; latin = 'Martes martes'; size = 0.98; light = 0.0; }
        else if (W('fisher').test(p)) { name = 'Fisher'; latin = 'Pekania pennanti'; size = 1.12; }
        return mk(name, latin, W('white|snow|ermine').test(p) ? 'red' : 'urban', { ear: 0.7, muzzle: 0.84, tail: 1.1, tailBrush: 0.58, ruff: 0.45, slim: 0.8, coatLightness: W('white|snow|ermine').test(p) ? 0.45 : light, coatWarmth: 0.2, size }, 'A slender hunter built on the fox rig with a long body, short legs and a soft coat.');
      }
      if (W('badger').test(p)) return mk('Badger', 'Meles meles', 'urban', { slim: 1.2, ruff: 1.15, ear: 0.75, tail: 0.55, tailBrush: 0.75, headW: 1.04, bib: 1.8, coatWarmth: -0.5, coatLightness: 0.1, size: 0.98 }, 'A stocky digger built on the fox rig with a broad body, strong claws and a striped face.');
      if (W('wolverine').test(p)) return mk('Wolverine', 'Gulo gulo', 'urban', { slim: 1.25, ruff: 1.15, ear: 0.7, tail: 0.6, tailBrush: 0.85, headW: 1.08, coatWarmth: -0.35, coatLightness: -0.1, size: 1.12 }, 'A powerful northern hunter built on the fox rig with a heavy build, thick coat and strong jaws.');
      if (W('meerkat|mongoose').test(p)) {
        const name = W('mongoose').test(p) ? 'Mongoose' : 'Meerkat';
        const latin = W('mongoose').test(p) ? 'Herpestidae' : 'Suricata suricatta';
        return mk(name, latin, 'red', { ear: 0.55, muzzle: 0.9, tail: 1.05, tailBrush: 0.45, ruff: 0.35, slim: 0.85, coatWarmth: 0.2, coatLightness: 0.25, size: 0.68 }, 'A small social forager built on the fox rig with a slim body, small ears and a thin tail.');
      }
      if (W('fennec').test(p)) return mk(juv ? 'Fennec kit' : 'Fennec fox', 'Vulpes zerda', 'red', { ear: 1.75, muzzle: 0.9, headW: 1.08, tailBrush: 1.05, coatLightness: 0.22, coatWarmth: 0.4, size: 0.72 }, 'A tiny desert fox built on the red fox rig with huge ears and a pale sandy coat.');
      if (W('arctic|snow|white|polar|pale').test(p) && W('fox').test(p)) {
        return mk(juv ? 'Arctic fox kit' : 'Arctic fox', 'Vulpes lagopus', 'silver', { coatLightness: 0.5, coatWarmth: -0.8, ruff: 1.2, tailBrush: 1.2, ear: 0.85, muzzle: 0.92, size: 0.92 }, 'A hardy polar fox built on the red fox rig with a thick white coat, small ears and a bushy tail.');
      }
      let variant = null;
      if (W('silver|grey|gray|chrome|white').test(p)) variant = 'silver';
      else if (W('cross').test(p)) variant = 'cross';
      else if (W('urban|dark|black|midnight|charcoal').test(p)) variant = 'urban';
      else if (W('red|orange|rust|fire|scarlet|crimson').test(p)) variant = 'red';
      const vixen = W('vixen|female|she').test(p) && !W('male').test(p);
      const name = variant === 'silver' ? (vixen ? 'Silver vixen' : 'Silver fox') : variant === 'cross' ? 'Cross fox' : juv ? 'Fox kit' : vixen ? 'Vixen' : 'Red fox';
      return lib({ species: 'fox', name, latin: 'Vulpes vulpes', options: { seed: 6, quality: 'high', ...(age ? { age } : {}), ...(variant ? { variant } : {}) }, blurb: 'A light-footed canid with a huge white-tipped brush and a high arcing pounce.' });
    },
  },
  {
    re: W('dog|puppy|pup|labrador|retriever|shepherd|terrier|corgi|husky|mutt|hound(?!\\s*shark)|poodle|bulldog|beagle|dachshund|boxer|dalmatian|pug|schnauzer|chihuahua|rottweiler|doberman|collie|akita|shiba|samoyed|newfoundland|bernese|great\\s*dane|mastiff'),
    make: (prompt, p) => {
      let variant = null, name = 'Dog', size = null;
      if (W('shepherd|alsatian|german|police').test(p)) { variant = 'shepherd'; name = 'German shepherd'; }
      else if (W('husky').test(p)) { variant = 'shepherd'; name = 'Siberian husky'; }
      else if (W('akita').test(p)) { variant = 'shepherd'; name = 'Akita'; size = 1.05; }
      else if (W('shiba').test(p)) { variant = 'terrier'; name = 'Shiba inu'; size = 0.62; }
      else if (W('samoyed').test(p)) { variant = 'retriever'; name = 'Samoyed'; size = 0.95; }
      else if (W('collie').test(p)) { variant = 'shepherd'; name = 'Collie'; }
      else if (W('newfoundland').test(p)) { variant = 'retriever'; name = 'Newfoundland'; size = 1.25; }
      else if (W('bernese').test(p)) { variant = 'retriever'; name = 'Bernese mountain dog'; size = 1.15; }
      else if (W('rottweiler').test(p)) { variant = 'shepherd'; name = 'Rottweiler'; size = 1.05; }
      else if (W('doberman').test(p)) { variant = 'shepherd'; name = 'Doberman'; size = 1.0; }
      else if (W('great\\s*dane|mastiff').test(p)) { variant = 'shepherd'; name = W('mastiff').test(p) ? 'Mastiff' : 'Great Dane'; size = 1.3; }
      else if (W('retriever|labrador|golden').test(p)) { variant = 'retriever'; name = W('labrador').test(p) ? 'Labrador' : 'Golden retriever'; }
      else if (W('beagle').test(p)) { variant = 'terrier'; name = 'Beagle'; size = 0.78; }
      else if (W('dalmatian').test(p)) { variant = 'retriever'; name = 'Dalmatian'; }
      else if (W('poodle').test(p)) { variant = 'retriever'; name = 'Poodle'; size = 0.82; }
      else if (W('bulldog').test(p)) { variant = 'terrier'; name = 'Bulldog'; size = 0.75; }
      else if (W('boxer').test(p)) { variant = 'shepherd'; name = 'Boxer'; size = 0.95; }
      else if (W('pug').test(p)) { variant = 'terrier'; name = 'Pug'; size = 0.48; }
      else if (W('chihuahua').test(p)) { variant = 'terrier'; name = 'Chihuahua'; size = 0.3; }
      else if (W('schnauzer').test(p)) { variant = 'terrier'; name = 'Schnauzer'; size = 0.7; }
      else if (W('corgi').test(p)) { variant = 'terrier'; name = 'Corgi'; size = 0.55; }
      else if (W('dachshund').test(p)) { variant = 'terrier'; name = 'Dachshund'; size = 0.48; }
      else if (W('terrier|jack|bull').test(p)) { variant = 'terrier'; name = 'Terrier'; }
      const juv = W('puppy|pup|baby').test(p);
      if (juv) name = name === 'Dog' ? 'Puppy' : `${name} puppy`;
      return lib({ species: 'dog', name, latin: 'Canis lupus familiaris', options: { seed: 4, quality: 'high', ...(variant ? { variant } : {}), ...(juv ? { age: 'juvenile' } : {}), ...(size ? { overrides: { size } } : {}) }, blurb: 'A friendly procedural dog with wagging tail, greetings and four gaits.' });
    },
  },
  {
    re: W('wolf|wolves|dire\\s*wolf|she-?wolf|coyote|jackal|dingo|hyena'),
    make: (prompt, p) => {
      const juv = W('pup|cub|baby|juvenile').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('coyote').test(p)) return lib({ species: 'wolf', name: 'Coyote', latin: 'Canis latrans', options: { seed: 5, quality: 'high', age, variant: 'tawny', overrides: { size: 0.78, legs: 1.05, muzzle: 0.9, ear: 1.15 } }, blurb: 'A slender wild canid built on the wolf rig with a narrow muzzle and big ears.' });
      if (W('jackal').test(p)) return lib({ species: 'wolf', name: 'Jackal', latin: 'Canis aureus', options: { seed: 6, quality: 'high', age, variant: 'tawny', overrides: { size: 0.82, ear: 1.15, muzzle: 0.92, legs: 1.05 } }, blurb: 'A small clever canid built on the wolf rig with big ears and a lean body.' });
      if (W('dingo').test(p)) return lib({ species: 'wolf', name: 'Dingo', latin: 'Canis dingo', options: { seed: 7, quality: 'high', age, variant: 'tawny', overrides: { size: 0.92 } }, blurb: 'A sandy wild dog built on the wolf rig with a lean body and pricked ears.' });
      if (W('hyena').test(p)) return lib({ species: 'wolf', name: 'Spotted hyena', latin: 'Crocuta crocuta', options: { seed: 9, quality: 'high', age, variant: 'tawny', overrides: { size: 0.95, legs: 0.85, muzzle: 1.05, ear: 0.85 } }, blurb: 'A powerful scavenger built on the wolf rig with a heavy neck and a sloping back.' });
      let variant = null;
      if (W('black|dark|obsidian|midnight').test(p)) variant = 'black';
      else if (W('white|pale|arctic|snow|snowy|ivory').test(p)) variant = 'pale';
      else if (W('brown|tawny|timber|red|sandy|fawn').test(p)) variant = 'tawny';
      else if (W('grey|gray|silver').test(p)) variant = 'grey';
      const dire = W('dire\\s*wolf').test(p);
      const pale = W('white|pale|arctic|snow|snowy').test(p);
      const she = W('she-?wolf|female|she').test(p) && !W('male').test(p);
      const name = dire ? 'Dire wolf' : she ? 'She-wolf' : pale ? 'Arctic wolf' : W('black').test(p) ? 'Black wolf' : 'Wolf';
      return lib({ species: 'wolf', name: juv ? `${name} pup` : name, latin: dire ? 'Aenocyon dirus' : 'Canis lupus', options: { seed: 3, quality: 'high', age, ...(variant ? { variant } : {}), ...(dire ? { overrides: { size: 1.3 } } : {}) }, blurb: 'A pack-hunter rig with four gaits and layered winter coat.' });
    },
  },
  {
    re: W('bear|grizzly|polar\\s*bear|brown\\s*bear|black\\s*bear|panda(?!\\s*red)|sun\\s*bear|sloth\\s*bear|spectacled\\s*bear|moon\\s*bear'),
    make: (prompt, p) => {
      const cub = W('cub|baby|juvenile').test(p);
      const age = cub ? 'juvenile' : 'adult';
      if (W('panda').test(p)) return lib({ species: 'bear', name: cub ? 'Panda cub' : 'Giant panda', latin: 'Ailuropoda melanoleuca', options: { seed: 9, quality: 'high', variant: 'black', age, overrides: { size: 0.85 } }, blurb: 'A bamboo-loving bear built on the black bear rig with a round face and a stocky body.' });
      if (W('sun\\s*bear|moon\\s*bear').test(p)) return lib({ species: 'bear', name: cub ? 'Sun bear cub' : 'Sun bear', latin: 'Helarctos malayanus', options: { seed: 10, quality: 'high', variant: 'black', age, overrides: { size: 0.72 } }, blurb: 'The smallest bear, built on the black bear rig with a compact body and a short dark coat.' });
      if (W('sloth\\s*bear').test(p)) return lib({ species: 'bear', name: 'Sloth bear', latin: 'Melursus ursinus', options: { seed: 11, quality: 'high', variant: 'black', age, overrides: { size: 0.85 } }, blurb: 'A shaggy insect-eating bear built on the black bear rig with a long snout and a rough coat.' });
      if (W('spectacled\\s*bear').test(p)) return lib({ species: 'bear', name: 'Spectacled bear', latin: 'Tremarctos ornatus', options: { seed: 12, quality: 'high', variant: 'black', age, overrides: { size: 0.9 } }, blurb: 'A South American bear built on the black bear rig with a dark coat and a stocky build.' });
      let variant = 'eurasian', name = 'Brown bear';
      if (W('polar|white|snow|snowy|arctic|ice|icy').test(p)) { variant = 'coastal'; name = 'Polar bear'; }
      else if (W('grizzly|golden').test(p)) { variant = 'grizzly'; name = 'Grizzly bear'; }
      else if (W('black|dark|midnight').test(p)) { variant = 'black'; name = 'Black bear'; }
      else if (W('brown|eurasian|forest|kodiak|coastal').test(p)) { variant = 'eurasian'; name = 'Brown bear'; }
      return lib({ species: 'bear', name: cub ? `${name} cub` : name, latin: 'Ursus arctos', options: { seed: 3, quality: 'high', variant, age }, blurb: 'A heavy plantigrade with a rolling amble and a rearing display.' });
    },
  },
  {
    re: W('deer|stag|doe|buck|reindeer|elk|fawn|moose|caribou|antelope|gazelle|impala|oryx|kudu|wildebeest|gnu'),
    make: (prompt, p) => {
      const juv = W('fawn|baby|cub|juvenile|calf').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('moose').test(p)) return lib({ species: 'deer', name: juv ? 'Moose calf' : 'Moose', latin: 'Alces alces', options: { seed: 12, quality: 'high', variant: 'winter', sex: 'male', age, overrides: { size: 1.4 } }, blurb: 'A giant antlered browser built on the deer rig with long legs and a heavy build.' });
      if (W('caribou').test(p)) return lib({ species: 'deer', name: 'Caribou', latin: 'Rangifer tarandus', options: { seed: 13, quality: 'high', variant: 'winter', sex: 'male', age, overrides: { size: 1.1 } }, blurb: 'A northern antlered browser built on the deer rig with a thick winter coat and broad hooves.' });
      if (W('antelope|gazelle|impala|oryx|kudu|wildebeest|gnu').test(p)) {
        let name = 'Antelope', latin = 'Antilopinae', size = 0.92;
        if (W('gazelle').test(p)) { name = 'Gazelle'; latin = 'Eudorcas'; size = 0.78; }
        else if (W('impala').test(p)) { name = 'Impala'; latin = 'Aepyceros melampus'; size = 0.84; }
        else if (W('oryx').test(p)) { name = 'Oryx'; latin = 'Oryx'; size = 1.02; }
        else if (W('kudu').test(p)) { name = 'Kudu'; latin = 'Tragelaphus'; size = 1.02; }
        else if (W('wildebeest|gnu').test(p)) { name = 'Wildebeest'; latin = 'Connochaetes'; size = 1.08; }
        return lib({ species: 'deer', name, latin, options: { seed: 14, quality: 'high', variant: 'summer', sex: 'male', age, overrides: { size } }, blurb: 'A horned grazer built on the deer rig with a slim body, long legs and a short coat.' });
      }
      const winter = W('winter|snow|snowy|christmas|reindeer|arctic|white').test(p);
      const stag = W('stag|buck|antler|reindeer|elk|male|moose|caribou').test(p);
      const doe = W('doe|hind').test(p) || (W('female|she').test(p) && !W('male').test(p));
      const baseName = W('reindeer').test(p) ? 'Reindeer' : W('elk').test(p) ? 'Elk' : juv ? 'Fawn' : stag ? 'Stag' : 'Deer';
      const name = baseName === 'Deer' && doe && !juv ? 'Doe' : baseName;
      return lib({ species: 'deer', name, latin: W('elk').test(p) ? 'Cervus canadensis' : 'Cervus elaphus', options: { seed: 3, quality: 'high', variant: winter ? 'winter' : 'summer', sex: stag ? 'male' : 'female', age }, blurb: 'A delicate hoofed browser with branching antlers and a springy bound.' });
    },
  },
  {
    re: W('horse|pony|foal|mare|filly|stallion|mustang|clydesdale|donkey|jenny|mule|unicorn'),
    make: (prompt, p) => {
      const juv = W('foal|baby|juvenile').test(p);
      if (W('unicorn').test(p)) {
        const variant = W('black|dark|obsidian').test(p) ? 'black' : W('white|snow|ivory|pale|silver').test(p) ? 'grey' : 'palomino';
        return lib({ species: 'horse', name: juv ? 'Unicorn foal' : 'Unicorn', latin: 'Equus unicornis', options: { seed: 17, quality: 'high', variant, age: juv ? 'juvenile' : 'adult' }, blurb: 'A legendary horse built on the horse rig with a long flowing mane, a full tail and a pale golden coat.' });
      }
      if (W('donkey|jenny').test(p)) return lib({ species: 'horse', name: W('jenny').test(p) ? 'Jenny' : juv ? 'Donkey foal' : 'Donkey', latin: 'Equus asinus', options: { seed: 18, quality: 'high', variant: W('white|grey|gray').test(p) ? 'grey' : 'dun', sex: W('jenny').test(p) ? 'female' : undefined, age: juv ? 'juvenile' : 'adult', overrides: { size: 0.78, crest: 0.15, maneLen: 0.07 } }, blurb: 'A sturdy long-eared equine built on the horse rig with a short upright mane and a grey-brown coat.' });
      if (W('mule').test(p)) return lib({ species: 'horse', name: 'Mule', latin: 'Equus mulus', options: { seed: 19, quality: 'high', variant: 'bay', overrides: { size: 0.9, crest: 0.2, maneLen: 0.08 } }, blurb: 'A sure-footed hybrid equine built on the horse rig with a short mane and a bay coat.' });
      let variant = null;
      if (W('palomino|golden|gold|cream').test(p)) variant = 'palomino';
      else if (W('chestnut|chesnut|roan|red|auburn').test(p)) variant = 'chestnut';
      else if (W('buckskin').test(p)) variant = 'buckskin';
      else if (W('dun').test(p)) variant = 'dun';
      else if (W('dark\\s*bay|dark\\s*brown|dark').test(p)) variant = 'darkbay';
      else if (W('bay|brown').test(p)) variant = 'bay';
      else if (W('black|obsidian|ebony').test(p)) variant = 'black';
      else if (W('grey|gray|silver|white|snow|dapple').test(p)) variant = 'grey';
      const mare = W('mare').test(p) || (W('female|she').test(p) && !W('male').test(p));
      const filly = W('filly').test(p);
      const name = filly ? 'Filly' : juv ? 'Foal' : W('pony').test(p) ? 'Pony' : W('stallion|mustang').test(p) ? 'Stallion' : mare ? 'Mare' : 'Horse';
      return lib({ species: 'horse', name, latin: 'Equus caballus', options: { seed: 7, quality: 'high', ...(variant ? { variant } : {}), sex: filly || mare ? 'female' : undefined, ...(juv ? { age: 'juvenile' } : {}), ...(W('pony').test(p) ? { overrides: { size: 0.65 } } : {}) }, blurb: 'A long-legged runner with four gaits, a flowing mane and steerable tack attachments.' });
    },
  },
  {
    re: W('cow|cattle|bull|ox|highland|calf|heifer|yak|buffalo|bison|musk\\s*ox|zebu|longhorn'),
    make: (prompt, p) => {
      const juv = W('calf|baby|juvenile').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('yak').test(p)) return lib({ species: 'cow', name: 'Yak', latin: 'Bos grunniens', options: { seed: 11, quality: 'high', variant: 'highland', age, overrides: { size: 1.12 } }, blurb: 'A shaggy high-altitude ox built on the highland cow rig with a long coat and sweeping horns.' });
      if (W('bison|buffalo').test(p)) {
        const water = W('water\\s*buffalo|water').test(p);
        return lib({ species: 'cow', name: water ? 'Water buffalo' : 'American bison', latin: water ? 'Bubalus bubalis' : 'Bison bison', options: { seed: 12, quality: 'high', variant: water ? 'angus' : 'highland', age, overrides: { size: 1.18 } }, blurb: 'A massive herd grazer built on the cow rig with a heavy hump, thick coat and broad horns.' });
      }
      if (W('musk\\s*ox').test(p)) return lib({ species: 'cow', name: 'Musk ox', latin: 'Ovibos moschatus', options: { seed: 13, quality: 'high', variant: 'highland', age, overrides: { size: 1.05 } }, blurb: 'An Arctic grazer built on the highland cow rig with a shaggy skirt of hair and a stocky frame.' });
      if (W('zebu|longhorn').test(p)) {
        const zebu = W('zebu').test(p);
        return lib({ species: 'cow', name: zebu ? 'Zebu' : 'Texas longhorn', latin: zebu ? 'Bos indicus' : 'Bos taurus', options: { seed: 14, quality: 'high', variant: zebu ? 'jersey' : 'hereford', sex: 'male', age, overrides: { size: 1.0 } }, blurb: 'A hardy grazing cow built on the cattle rig with a lean frame and a prominent shoulder hump.' });
      }
      let variant = 'holstein', name = 'Cow';
      if (W('highland|fluffy|shaggy|scottish|hairy').test(p)) { variant = 'highland'; name = 'Highland cow'; }
      else if (W('hereford|brown|red|tan').test(p)) { variant = 'hereford'; name = 'Hereford cow'; }
      else if (W('angus|black|dark').test(p)) { variant = 'angus'; name = 'Angus cow'; }
      else if (W('jersey|fawn|cream').test(p)) { variant = 'jersey'; name = 'Jersey cow'; }
      else if (W('holstein|white|black\\s*and\\s*white|spotted').test(p)) { variant = 'holstein'; name = 'Holstein cow'; }
      if (W('bull').test(p)) name = name === 'Cow' ? 'Bull' : name.replace(/cow$/, 'bull');
      if (juv) name = 'Calf';
      return lib({ species: 'cow', name, latin: 'Bos taurus', options: { seed: 5, quality: 'high', variant, sex: W('bull|ox').test(p) ? 'male' : 'female', age }, blurb: 'A heavy, patient grazer with a swishing tail and glossy muzzle.' });
    },
  },
  {
    re: W('sheep|ram|ewe|lamb|merino|suffolk|alpaca|llama'),
    make: (prompt, p) => {
      const juv = W('lamb|baby|cria|juvenile').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('alpaca|llama').test(p)) {
        const llama = W('llama').test(p);
        return lib({ species: 'sheep', name: llama ? 'Llama' : 'Alpaca', latin: llama ? 'Lama glama' : 'Vicugna pacos', options: { seed: 13, quality: 'high', variant: llama ? 'shorn' : 'merino', age, overrides: { size: llama ? 1.22 : 1.02 } }, blurb: 'A woolly South American camelid built on the sheep rig with a long neck, soft fleece and a gentle nature.' });
      }
      let variant = null, name = 'Sheep';
      if (W('suffolk').test(p)) { variant = 'suffolk'; name = 'Suffolk sheep'; }
      else if (W('merino').test(p)) { variant = 'merino'; name = 'Merino sheep'; }
      else if (W('black|dark').test(p)) { variant = 'black'; name = 'Black sheep'; }
      else if (W('shorn|sheared|short').test(p)) { variant = 'shorn'; name = 'Shorn sheep'; }
      else if (W('white|cream|snow').test(p)) { variant = 'whiteface'; name = 'White sheep'; }
      else if (W('brown|tan').test(p)) { variant = 'suffolk'; name = 'Brown sheep'; }
      const ewe = W('ewe').test(p);
      if (juv) name = 'Lamb'; else if (ewe && name === 'Sheep') name = 'Ewe';
      return lib({ species: 'sheep', name, latin: 'Ovis aries', options: { seed: 4, quality: 'high', ...(variant ? { variant } : {}), sex: ewe ? 'female' : undefined, age }, blurb: 'A woolly flock animal with thick fleece shells and a bouncy pronk.' });
    },
  },
  {
    re: W('goat|kid|billy|nanny|ibex|markhor'),
    make: (prompt, p) => {
      let variant = null, name = 'Goat';
      if (W('ibex').test(p)) { name = 'Ibex'; variant = 'alpine'; }
      else if (W('markhor').test(p)) { name = 'Markhor'; variant = 'alpine'; }
      else if (W('nubian').test(p)) { variant = 'nubian'; name = 'Nubian goat'; }
      else if (W('boer').test(p)) { variant = 'boer'; name = 'Boer goat'; }
      else if (W('saanen|white|snow').test(p)) { variant = 'saanen'; name = 'Saanen goat'; }
      else if (W('alpine|brown').test(p)) { variant = 'alpine'; name = 'Alpine goat'; }
      else if (W('pied|spotted').test(p)) { variant = 'pied'; name = 'Pied goat'; }
      else if (W('black|dark').test(p)) { variant = 'boer'; name = 'Black goat'; }
      const juv = W('kid|baby|juvenile').test(p);
      const nanny = W('nanny').test(p), billy = W('billy').test(p);
      const finalName = juv ? 'Kid' : nanny ? 'Nanny goat' : billy ? 'Billy goat' : name;
      return lib({ species: 'goat', name: finalName, latin: W('ibex').test(p) ? 'Capra ibex' : 'Capra hircus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}), sex: nanny ? 'female' : billy ? 'male' : undefined, ...(juv ? { age: 'juvenile' } : {}), ...(W('ibex|markhor').test(p) ? { overrides: { size: 1.1 } } : {}) }, blurb: 'A nimble climber with a beard, backswept horns and a mischievous browse.' });
    },
  },
  {
    re: W('boar|warthog|wild\\s*pig|razorback|peccary'),
    make: (prompt, p) => {
      const warthog = W('warthog').test(p);
      return lib({ species: 'boar', name: warthog ? 'Warthog' : 'Wild boar', latin: warthog ? 'Phacochoerus africanus' : 'Sus scrofa', options: { seed: 3, quality: 'high', age: W('piglet|baby').test(p) ? 'juvenile' : 'adult' }, blurb: 'A bristly, tusked forager with a snout built for rooting.' });
    },
  },
  {
    re: W('pig|piglet|hog|swine|porker|sow|gilt'),
    make: (prompt, p) => {
      if (W('guinea\\s*pig|cavy').test(p)) return lib({ species: 'rat', name: 'Guinea pig', latin: 'Cavia porcellus', options: { seed: 10, quality: 'high', variant: W('white|albino|snow').test(p) ? 'albino' : 'agouti', overrides: { tail: 0.04, tailThick: 0.15, ear: 0.7, muzzle: 0.85, coatWarmth: 0.5, size: 1.35 } }, blurb: 'A plump tailless rodent built on the rat rig with a round body, small ears and a soft coat.' });
      let variant = null, name = 'Pig';
      if (W('berkshire').test(p)) { variant = 'berkshire'; name = 'Berkshire pig'; } else if (W('spotted|spotty').test(p)) { variant = 'spotted'; name = 'Spotted pig'; } else if (W('duroc|red').test(p)) { variant = 'duroc'; name = 'Duroc pig'; } else if (W('hampshire').test(p)) { variant = 'hampshire'; name = 'Hampshire pig'; } else if (W('landrace|pink|white').test(p)) { variant = 'landrace'; name = 'Landrace pig'; } else if (W('large\\s*white|yorkshire').test(p)) { variant = 'largewhite'; name = 'Large white pig'; } else if (W('black').test(p)) { variant = 'berkshire'; name = 'Black pig'; }
      const juv = W('piglet|baby|tiny|juvenile').test(p);
      const sow = W('sow').test(p), gilt = W('gilt').test(p);
      return lib({ species: 'pig', name: juv ? 'Piglet' : gilt ? 'Gilt' : sow ? 'Sow' : name, latin: 'Sus domesticus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}), sex: sow || gilt ? 'female' : undefined, ...(juv ? { age: 'juvenile' } : {}) }, blurb: 'A round, curious piglet-rig with a snuffling snout and a curly tail.' });
    },
  },
  {
    re: W('rabbit|bunny|hare|lop|pika'),
    make: (prompt, p) => {
      if (W('pika').test(p)) return lib({ species: 'rabbit', name: 'Pika', latin: 'Ochotona princeps', options: { seed: 9, quality: 'high', variant: 'wild', overrides: { size: 0.72, earLen: 0.55, tail: 0.2 } }, blurb: 'A small mountain hopper built on the rabbit rig with tiny ears and no visible tail.' });
      let variant = null, name = 'Rabbit';
      if (W('lop|lop-eared').test(p)) { variant = 'lop'; name = 'Lop-eared rabbit'; }
      else if (W('dutch').test(p)) { variant = 'dutch'; name = 'Dutch rabbit'; }
      else if (W('spotted|patched').test(p)) { variant = 'dutch'; name = 'Spotted rabbit'; }
      else if (W('white|snow|albino').test(p)) { variant = 'white'; name = 'White rabbit'; }
      else if (W('black|dark').test(p)) { variant = 'black'; name = 'Black rabbit'; }
      else if (W('fawn|tan|ginger|orange').test(p)) { variant = 'fawn'; name = 'Fawn rabbit'; }
      else if (W('grey|gray|brown|agouti|wild').test(p)) { variant = 'agouti-domestic'; name = 'Agouti rabbit'; }
      else if (W('hare').test(p)) { variant = 'wild'; name = 'Hare'; }
      else if (W('domestic|pet').test(p)) { variant = 'domestic'; name = 'Domestic rabbit'; }
      const juv = W('kit|baby|juvenile').test(p);
      return lib({ species: 'rabbit', name: name === 'Rabbit' ? 'Bunny' : name, latin: 'Oryctolagus cuniculus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}), ...(juv ? { age: 'juvenile' } : {}) }, blurb: 'A hopper rig with powerful hind legs, binkies and a twitching nose.' });
    },
  },
  {
    re: W('frog|toad|bullfrog|tree\\s*frog|newt|salamander|axolotl'),
    make: (prompt, p) => {
      const juv = W('tadpole|baby|juvenile|young').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('axolotl').test(p)) return lib({ species: 'frog', name: 'Axolotl', latin: 'Ambystoma mexicanum', options: { seed: 6, quality: 'high', variant: 'common-frog', age, overrides: { size: 0.78, coatGreen: 0.25, coatLightness: 0.25, coatWarmth: 0.2, mottle: 0.25 } }, blurb: 'An aquatic amphibian built on the frog rig with a pale soft-skinned body, small limbs and a long tail-like stance.' });
      if (W('newt|salamander').test(p)) {
        const newt = W('newt').test(p);
        return lib({ species: 'frog', name: newt ? 'Newt' : 'Salamander', latin: newt ? 'Pleurodelinae' : 'Caudata', options: { seed: 7, quality: 'high', variant: 'common-frog', age, overrides: { size: 0.72, coatWarmth: 0.45, coatLightness: -0.08, plump: 0.9, mottle: 0.6 } }, blurb: 'A slim amphibian built on the frog rig with a long body, short legs and soft skin.' });
      }
      if (W('tree\\s*frog').test(p)) return lib({ species: 'frog', name: 'Tree frog', latin: 'Hylidae', options: { seed: 8, quality: 'high', variant: 'common-frog', age, overrides: { size: 0.68, coatGreen: 1.0, coatLightness: 0.12, plump: 0.9 } }, blurb: 'A small climbing frog with a bright green back and a springy hop.' });
      return lib({ species: 'frog', name: W('toad').test(p) ? 'Toad' : W('bullfrog').test(p) ? 'Bullfrog' : 'Frog', latin: 'Lithobates catesbeianus', options: { seed: 3, quality: 'high', age, variant: W('pale|white|albino').test(p) ? 'bullfrog-pale' : W('bullfrog|large').test(p) ? 'bullfrog' : 'common-frog' }, blurb: 'A moist-skinned amphibian with a spring-loaded hop and inflatable vocal sac.' });
    },
  },
  {
    re: W('chicken|rooster|hen|chick|chook|pullet|cockerel|duck|duckling|goose|gosling|swan|turkey|quail|peacock|peahen|flamingo|heron|crane|stork|seagull|gull|albatross|pelican|puffin|penguin|pheasant|partridge|guinea\\s*fowl'),
    make: (prompt, p) => {
      const chick = W('chick|baby|juvenile|duckling|gosling|poult').test(p);
      const age = chick ? 'juvenile' : 'adult';
      const babyName = (n) => n === 'Duck' ? 'Duckling' : n === 'Goose' ? 'Gosling' : n === 'Swan' ? 'Cygnet' : `${n} chick`;
      const bird = (name, latin, variant, size, blurb, extra = {}) => lib({ species: 'chicken', name: chick ? babyName(name) : name, latin, options: { seed: 11, quality: 'high', variant, age, ...extra, ...(size ? { overrides: { size } } : {}) }, blurb });
      if (W('duck|duckling').test(p)) return bird('Duck', W('mallard').test(p) ? 'Anas platyrhynchos' : 'Anas platyrhynchos domesticus', W('white|yellow').test(p) ? 'leghorn' : 'buff', 0.72, 'A waterfowl built on the chicken rig with a plump body, flat bill and dense feathers.', { sex: 'female' });
      if (W('goose|gosling').test(p)) return bird('Goose', 'Anser anser', W('white|snow').test(p) ? 'leghorn' : 'buff', 1.12, 'A large waterfowl built on the chicken rig with a long neck, heavy body and strong bill.');
      if (W('swan').test(p)) return bird('Swan', 'Cygnus olor', 'leghorn', 1.32, 'An elegant white waterfowl built on the chicken rig with a long curved neck and a broad body.');
      if (W('turkey').test(p)) return bird('Turkey', 'Meleagris gallopavo', W('white|snow').test(p) ? 'leghorn' : 'buff', 1.22, 'A big ground bird built on the chicken rig with a heavy body, bare head and fan tail.', { sex: 'male' });
      if (W('peacock|peahen').test(p)) return bird(W('peahen').test(p) ? 'Peahen' : 'Peacock', 'Pavo cristatus', 'australorp', 1.05, 'A showy ground bird built on the chicken rig with a glossy dark body and a long train.', { sex: W('peahen').test(p) ? 'female' : 'male' });
      if (W('flamingo').test(p)) return bird('Flamingo', 'Phoenicopterus roseus', 'buff', 1.1, 'A tall wading bird built on the chicken rig with a long neck, slender legs and soft pink tones.');
      if (W('heron|crane|stork').test(p)) {
        const name = W('heron').test(p) ? 'Heron' : W('crane').test(p) ? 'Crane' : 'Stork';
        const latin = name === 'Heron' ? 'Ardeidae' : name === 'Crane' ? 'Gruidae' : 'Ciconiidae';
        return bird(name, latin, W('white|snow').test(p) ? 'leghorn' : 'barred', name === 'Stork' ? 1.25 : 1.15, 'A tall long-legged wader built on the chicken rig with a long neck and a sharp bill.');
      }
      if (W('seagull|gull').test(p)) return bird('Seagull', 'Laridae', 'leghorn', 0.68, 'A coastal bird built on the chicken rig with a white body, grey-tipped wings and a hooked bill.');
      if (W('albatross').test(p)) return bird('Albatross', 'Diomedea', 'leghorn', 1.1, 'A wide-ranging sea bird built on the chicken rig with long narrow wings and a heavy bill.');
      if (W('pelican').test(p)) return bird('Pelican', 'Pelecanus', 'leghorn', 1.25, 'A big water bird built on the chicken rig with a long bill and a heavy body.');
      if (W('puffin').test(p)) return bird('Puffin', 'Fratercula', 'australorp', 0.52, 'A small sea bird built on the chicken rig with a black-and-white body and a stout bill.');
      if (W('penguin').test(p)) return bird('Penguin', 'Spheniscidae', 'australorp', 1.0, 'A flightless sea bird built on the chicken rig with a black-and-white body and a waddling walk.');
      if (W('quail|partridge|pheasant|guinea\\s*fowl').test(p)) {
        const name = W('quail').test(p) ? 'Quail' : W('partridge').test(p) ? 'Partridge' : W('pheasant').test(p) ? 'Pheasant' : 'Guinea fowl';
        const latin = name === 'Quail' ? 'Coturnix' : name === 'Partridge' ? 'Perdix perdix' : name === 'Pheasant' ? 'Phasianus colchicus' : 'Numida meleagris';
        const size = name === 'Quail' ? 0.5 : name === 'Partridge' ? 0.65 : name === 'Pheasant' ? 0.85 : 0.8;
        return bird(name, latin, name === 'Guinea fowl' ? 'speckled' : 'buff', size, 'A ground-dwelling game bird built on the chicken rig with a plump body and speckled feathers.');
      }
      let variant = null, name = 'Chicken';
      if (W('leghorn|white').test(p)) { variant = 'leghorn'; name = 'Leghorn chicken'; } else if (W('barred|plymouth|grey|gray').test(p)) { variant = 'barred'; name = 'Barred rock chicken'; } else if (W('buff|golden|orange|brown').test(p)) { variant = 'buff'; name = 'Buff orpington'; } else if (W('speckled').test(p)) { variant = 'speckled'; name = 'Speckled chicken'; } else if (W('australorp|black|dark').test(p)) { variant = 'australorp'; name = 'Australorp chicken'; } else if (W('red|rhode').test(p)) { variant = 'red'; name = 'Rhode Island red'; }
      const male = W('rooster|cock|cockerel').test(p) || (!W('hen').test(p) && !W('chick').test(p));
      if (W('rooster|cock|cockerel').test(p)) name = 'Rooster';
      else if (W('hen').test(p)) name = name === 'Chicken' ? 'Hen' : name.replace(/chicken$/, 'hen');
      if (chick) name = 'Chick';
      return lib({ species: 'chicken', name, latin: 'Gallus gallus domesticus', options: { seed: 3, quality: 'high', sex: W('hen|chick').test(p) ? 'female' : male ? 'male' : undefined, age, ...(variant ? { variant } : {}) }, blurb: 'A feathered ground bird with a red comb, wattles and a flapping flight.' });
    },
  },
  {
    re: W('crow|raven|rook|magpie(?!\\s*butterfly)|jay|owl|pigeon|dove|parrot|macaw|cockatoo|cockatiel|budgie|parakeet|sparrow|robin|finch|canary|cardinal|bluebird|blue\\s*bird|wren|woodpecker|kingfisher|hummingbird|swallow|starling|thrush|nightingale|mockingbird|oriole|goldfinch|lark|bunting|warbler|chickadee'),
    make: (prompt, p) => {
      const juv = W('chick|baby|juvenile|fledgling').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('owl').test(p)) return lib({ species: 'crow', name: juv ? 'Owlet' : W('snowy|white|snow').test(p) ? 'Snowy owl' : 'Owl', latin: 'Strix aluco', options: { seed: 9, quality: 'high', age, variant: W('white|snow|pale').test(p) ? 'hooded' : 'carrion', overrides: { size: 1.32, tailK: 0.72 } }, blurb: 'A nocturnal bird of prey built on the crow rig with a rounder build, soft plumage and a silent flight.' });
      if (W('pigeon|dove').test(p)) {
        const dove = W('dove').test(p);
        return lib({ species: 'crow', name: dove ? 'Dove' : 'Pigeon', latin: 'Columba livia', options: { seed: 9, quality: 'high', age, variant: W('white|snow').test(p) ? 'hooded' : 'carrion', overrides: { size: dove ? 0.78 : 0.9, tailK: 1.15 } }, blurb: 'A plump city bird built on the crow rig with a small head, full chest and quick wingbeats.' });
      }
      if (W('parrot|macaw|cockatoo|cockatiel|budgie|parakeet').test(p)) {
        let name = 'Parrot', latin = 'Psittaciformes', size = 0.85, tailK = 1.15;
        if (W('macaw').test(p)) { name = 'Macaw'; latin = 'Ara'; size = 1.0; tailK = 1.8; }
        else if (W('cockatoo').test(p)) { name = 'Cockatoo'; latin = 'Cacatuidae'; size = 0.95; tailK = 0.9; }
        else if (W('cockatiel').test(p)) { name = 'Cockatiel'; latin = 'Nymphicus hollandicus'; size = 0.72; tailK = 1.4; }
        else if (W('budgie|parakeet').test(p)) { name = W('budgie').test(p) ? 'Budgerigar' : 'Parakeet'; latin = 'Melopsittacus undulatus'; size = 0.5; tailK = 1.4; }
        const variant = W('white|snow|yellow|gold').test(p) ? 'hooded' : W('grey|gray|brown').test(p) ? 'carrion' : 'american';
        return lib({ species: 'crow', name, latin, options: { seed: 9, quality: 'high', age, variant, overrides: { size, tailK } }, blurb: 'A hooked-bill bird built on the crow rig with a compact body, long tail and bright plumage.' });
      }
      if (W('magpie|jay').test(p)) {
        const jay = W('jay').test(p);
        return lib({ species: 'crow', name: jay ? 'Jay' : 'Magpie', latin: jay ? 'Garrulus glandarius' : 'Pica pica', options: { seed: 9, quality: 'high', age, variant: 'hooded', overrides: { size: jay ? 0.72 : 0.88, tailK: jay ? 1.1 : 1.6 } }, blurb: 'A clever black-and-white bird built on the crow rig with a long tail and a bold hop.' });
      }
      const song = SONGBIRDS.find(([re]) => re.test(p));
      if (song) {
        const [, name, latin, size] = song;
        const variant = W('red|orange|yellow|gold|brown').test(p) ? 'carrion' : W('white|grey|gray|blue').test(p) ? 'hooded' : 'american';
        return lib({ species: 'crow', name, latin, options: { seed: 9, quality: 'high', age, variant, overrides: { size, tailK: 1.1 } }, blurb: 'A small songbird built on the crow rig with a compact body, quick wingbeats and light hops.' });
      }
      let variant = null, name = 'Crow';
      if (W('raven').test(p)) name = 'Raven';
      else if (W('rook').test(p)) name = 'Rook';
      else if (W('hooded').test(p)) { variant = 'hooded'; name = 'Hooded crow'; } else if (W('carrion').test(p)) { variant = 'carrion'; name = 'Carrion crow'; } else if (W('american').test(p)) { variant = 'american'; name = 'American crow'; } else if (W('grey|gray|brown').test(p)) { variant = 'carrion'; name = 'Carrion crow'; } else if (W('white|pale').test(p)) { variant = 'hooded'; name = 'Hooded crow'; } else if (W('black|dark|glossy').test(p)) { variant = 'american'; name = 'American crow'; }
      return lib({ species: 'crow', name, latin: W('raven').test(p) ? 'Corvus corax' : 'Corvus corone', options: { seed: 3, quality: 'high', age, ...(variant ? { variant } : {}) }, blurb: 'A glossy corvid with layered feather cards and confident hops.' });
    },
  },
  {
    re: W('eagle|hawk|falcon|osprey|raptor|vulture|condor|kite|buzzard|harrier|kestrel'),
    make: (prompt, p) => {
      const juv = W('chick|eaglet|eyas|baby|juvenile').test(p);
      const age = juv ? 'juvenile' : 'adult';
      if (W('vulture|condor').test(p)) {
        const condor = W('condor').test(p);
        return lib({ species: 'eagle', name: condor ? 'Condor' : 'Vulture', latin: condor ? 'Gymnogyps californianus' : 'Gyps fulvus', options: { seed: 8, quality: 'high', age, variant: 'golden', overrides: { size: condor ? 1.25 : 1.15 } }, blurb: 'A soaring scavenger built on the eagle rig with broad wings, a bare head and a heavy hooked bill.' });
      }
      if (W('kite|buzzard|harrier|kestrel').test(p)) {
        const name = W('kite').test(p) ? 'Kite' : W('buzzard').test(p) ? 'Buzzard' : W('harrier').test(p) ? 'Harrier' : 'Kestrel';
        const latin = name === 'Kite' ? 'Milvus' : name === 'Buzzard' ? 'Buteo' : name === 'Harrier' ? 'Circus' : 'Falco tinnunculus';
        return lib({ species: 'eagle', name, latin, options: { seed: 8, quality: 'high', age, variant: 'golden', overrides: { size: name === 'Kestrel' ? 0.62 : name === 'Kite' ? 0.8 : 0.9 } }, blurb: 'A patient hunter built on the eagle rig with broad wings, sharp eyes and a hooked beak.' });
      }
      const golden = W('golden|brown|hawk|falcon').test(p) && !W('bald').test(p);
      const name = W('hawk').test(p) ? 'Hawk' : W('falcon').test(p) ? 'Falcon' : W('osprey').test(p) ? 'Osprey' : golden ? 'Golden eagle' : 'Bald eagle';
      return lib({ species: 'eagle', name: W('white|snow').test(p) && !golden ? 'White-headed eagle' : name, latin: golden ? 'Aquila chrysaetos' : 'Haliaeetus leucocephalus', options: { seed: 3, quality: 'high', age, variant: golden ? 'golden' : 'bald' }, blurb: 'A hooked-beak raptor with spanning wings and a powerful takeoff.' });
    },
  },
  {
    re: W('snake|python|cobra|viper|rattlesnake|rattler|serpent|boa|anaconda|mamba|adder|asp'),
    make: (prompt, p) => {
      const juv = W('hatchling|baby|juvenile|young').test(p);
      const age = juv ? 'juvenile' : 'adult';
      const mk = (name, latin, variant, overrides, blurb) => lib({ species: 'snake', name, latin, options: { seed: 8, quality: 'high', age, variant, ...(overrides ? { overrides } : {}) }, blurb });
      if (W('anaconda').test(p)) return mk(juv ? 'Anaconda hatchling' : 'Green anaconda', 'Eunectes murinus', 'corn', { size: 1.8, shape: { length: 1, girth: 1.5, head: 1.05, tail: 1 } }, 'A giant constrictor built on the snake rig with a thick body and a broad head.');
      if (W('mamba').test(p)) return mk(W('black').test(p) ? 'Black mamba' : 'Mamba', 'Dendroaspis', 'corn', { size: 1.15 }, 'A fast, slender hunter built on the snake rig with a long body and a narrow head.');
      if (W('cobra').test(p)) return mk(W('king').test(p) ? 'King cobra' : 'Cobra', W('king').test(p) ? 'Ophiophagus hannah' : 'Naja', 'corn', { size: 1.1 }, 'A hooded serpent built on the snake rig with a raised head and a warning display.');
      if (W('python').test(p)) return mk('Python', 'Pythonidae', 'corn', { size: 1.25, shape: { length: 1, girth: 1.25, head: 1.02, tail: 1 } }, 'A heavy constrictor built on the snake rig with a thick body and strong coils.');
      if (W('boa').test(p)) return mk('Boa constrictor', 'Boa constrictor', 'corn', { size: 1.1, shape: { length: 1, girth: 1.18, head: 1.02, tail: 1 } }, 'A stout constrictor built on the snake rig with warm blotched scales.');
      if (W('rattler|rattlesnake|viper|adder|asp').test(p)) return mk('Rattlesnake', 'Crotalus', 'rattlesnake', null, 'A venomous viper with a segmented rattle, slit pupils and a fast strike.');
      if (W('serpent').test(p)) return mk('Serpent', 'Serpentes', 'corn', { size: 1.2 }, 'A long scaled serpent built on the snake rig with a smooth slither and coil.');
      return mk('Corn snake', 'Pantherophis guttatus', 'corn', null, 'A scale-covered serpent with slithering spine waves, coil and strike.');
    },
  },
  {
    re: W('spider|tarantula|arachnid|scorpion|crab|lobster|shrimp|prawn|tick|mite|harvestman|octopus|squid|cuttlefish'),
    make: (prompt, p) => {
      const juv = W('baby|juvenile|tiny|spiderling').test(p);
      const age = juv ? 'juvenile' : 'adult';
      const mk = (name, latin, variant, overrides, blurb) => lib({ species: 'spider', name, latin, options: { seed: 9, quality: 'high', age, variant, overrides }, blurb });
      if (W('crab').test(p)) return mk('Crab', 'Brachyura', 'tarantula', { size: 0.55, legK: 0.55, abdK: 1.65, coatWarmth: 0.6 }, 'A side-stepping crustacean built on the spider rig with a broad shell, short legs and raised pincers.');
      if (W('lobster').test(p)) return mk('Lobster', 'Nephropidae', 'tarantula', { size: 0.95, legK: 0.75, abdK: 1.9 }, 'A clawed crustacean built on the spider rig with a long segmented body and a fan tail.');
      if (W('shrimp|prawn').test(p)) return mk(W('prawn').test(p) ? 'Prawn' : 'Shrimp', 'Caridea', 'wolf', { size: 0.32, legK: 0.8, abdK: 1.25 }, 'A small crustacean built on the spider rig with a curved body, thin legs and long antennae.');
      if (W('scorpion').test(p)) return mk('Scorpion', 'Scorpiones', 'wolf', { size: 0.75, legK: 0.85, abdK: 1.35, coatWarmth: 0.5 }, 'An arachnid built on the spider rig with broad pincers, a segmented body and a raised tail.');
      if (W('octopus|squid|cuttlefish').test(p)) {
        const name = W('squid').test(p) ? 'Squid' : W('cuttlefish').test(p) ? 'Cuttlefish' : 'Octopus';
        const latin = name === 'Squid' ? 'Teuthida' : name === 'Cuttlefish' ? 'Sepiida' : 'Octopus vulgaris';
        const size = name === 'Octopus' ? 0.95 : name === 'Squid' ? 0.85 : 0.7;
        return mk(name, latin, 'tarantula', { size, legK: 1.15, abdK: 2.2 }, 'An eight-armed sea creature built on the spider rig with a large soft body and flexible arms.');
      }
      if (W('tick|mite|harvestman').test(p)) {
        const name = W('harvestman').test(p) ? 'Harvestman' : W('mite').test(p) ? 'Mite' : 'Tick';
        return mk(name, 'Arachnida', 'wolf', { size: name === 'Mite' ? 0.18 : 0.24, legK: 0.75, abdK: 1.8 }, 'A tiny eight-legged arachnid built on the spider rig with a round body and thin legs.');
      }
      return mk(W('tarantula').test(p) ? 'Tarantula' : 'Wolf spider', W('tarantula').test(p) ? 'Theraphosidae' : 'Lycosidae', W('tarantula').test(p) ? 'tarantula' : 'wolf', null, 'An eight-legged procedural arachnid with fuzzy body and scuttling gait.');
    },
  },
  // ---- more rodents (rat rig)
  {
    re: W('squirrel|chipmunk|hamster|gerbil|guinea\\s*pig|cavy|beaver|dormouse|shrew|muskrat|groundhog|woodchuck|gopher|mole'),
    make: (prompt, p) => {
      const juv = W('baby|pup|kit|juvenile|young').test(p);
      const age = juv ? 'juvenile' : 'adult';
      const mk = (name, latin, variant, overrides, blurb) => lib({ species: 'rat', name, latin, options: { seed: 10, quality: 'high', age, variant, overrides }, blurb });
      if (W('squirrel').test(p)) return mk(W('grey|gray').test(p) ? 'Grey squirrel' : W('black').test(p) ? 'Black squirrel' : W('red|orange|ginger').test(p) ? 'Red squirrel' : 'Squirrel', 'Sciurus', W('black|dark').test(p) ? 'dark' : 'agouti', { tail: 0.95, tailThick: 2.6, ear: 1.2, coatWarmth: 1.35, coatLightness: 0.12, size: 1.05 }, 'A bushy-tailed tree rodent built on the rat rig with a full tail, tufted ears and a warm coat.');
      if (W('chipmunk').test(p)) return mk('Chipmunk', 'Tamias', 'agouti', { tail: 0.9, tailThick: 1.9, ear: 1.15, coatWarmth: 0.85, coatLightness: 0.12, size: 0.72 }, 'A small striped ground squirrel built on the rat rig with a fluffy tail and quick hops.');
      if (W('hamster').test(p)) return mk(W('golden|syrian').test(p) ? 'Golden hamster' : 'Hamster', 'Mesocricetus auratus', W('white|albino|snow').test(p) ? 'albino' : 'agouti', { tail: 0.22, tailThick: 0.45, ear: 0.9, muzzle: 0.82, coatWarmth: 0.45, size: 0.82 }, 'A round burrowing rodent built on the rat rig with a very short tail, full cheeks and a soft coat.');
      if (W('gerbil').test(p)) return mk('Gerbil', 'Meriones unguiculatus', 'agouti', { tail: 1.45, tailThick: 0.75, ear: 1.05, coatWarmth: 0.35, coatLightness: 0.1, size: 0.78 }, 'A small desert rodent built on the rat rig with a long tufted tail and strong hind legs.');
      if (W('guinea\\s*pig|cavy').test(p)) return mk('Guinea pig', 'Cavia porcellus', W('white|albino|snow').test(p) ? 'albino' : 'agouti', { tail: 0.04, tailThick: 0.15, ear: 0.7, muzzle: 0.85, coatWarmth: 0.5, size: 1.35 }, 'A plump tailless rodent built on the rat rig with a round body, small ears and a soft coat.');
      if (W('beaver').test(p)) return mk('Beaver', 'Castor canadensis', 'dark', { tail: 1.15, tailThick: 3.4, ear: 0.5, muzzle: 0.95, coatWarmth: -0.5, size: 1.95 }, 'A semi-aquatic builder built on the rat rig with a broad flat tail, dense coat and strong jaw.');
      if (W('muskrat').test(p)) return mk('Muskrat', 'Ondatra zibethicus', 'dark', { tail: 1.1, tailThick: 0.9, ear: 0.55, coatWarmth: -0.3, size: 1.15 }, 'A water-loving rodent built on the rat rig with a long thin tail and dense brown coat.');
      if (W('groundhog|woodchuck').test(p)) return mk(W('woodchuck').test(p) ? 'Woodchuck' : 'Groundhog', 'Marmota monax', 'dark', { tail: 0.65, tailThick: 0.85, ear: 0.7, coatWarmth: 0.2, size: 1.5 }, 'A stocky burrowing rodent built on the rat rig with a broad body, short tail and warm coat.');
      if (W('gopher').test(p)) return mk('Gopher', 'Geomyidae', 'agouti', { tail: 0.55, tailThick: 0.6, ear: 0.5, muzzle: 0.85, coatWarmth: 0.4, size: 0.9 }, 'A pocket gopher built on the rat rig with a stout body, tiny ears and short tail.');
      if (W('shrew').test(p)) return mk('Shrew', 'Soricidae', 'dark', { tail: 0.7, tailThick: 0.5, ear: 0.35, muzzle: 1.15, coatWarmth: -0.2, size: 0.58 }, 'A tiny insect hunter built on the rat rig with a pointed snout, tiny eyes and a short tail.');
      if (W('dormouse').test(p)) return mk('Dormouse', 'Gliridae', 'agouti', { tail: 1.2, tailThick: 0.9, ear: 1.15, coatWarmth: 0.65, coatLightness: 0.15, size: 0.68 }, 'A sleepy tree rodent built on the rat rig with a fluffy tail and big round ears.');
      if (W('mole').test(p)) return mk('Mole', 'Talpa europaea', 'dark', { tail: 0.35, tailThick: 0.45, ear: 0.3, muzzle: 1.05, legs: 0, size: 0.8 }, 'A burrowing insect hunter built on the rat rig with a slim body, tiny eyes and strong forefeet.');
      return mk('Rat', 'Rattus norvegicus', 'wild', null, 'A clever rodent with a scaly tail, rearing and grooming behaviours.');
    },
  },
  {
    re: W('rat|rodent'),
    make: (prompt, p) => lib({ species: 'rat', name: W('baby|pup|tiny|juvenile').test(p) ? 'Rat pup' : 'Rat', latin: 'Rattus norvegicus', options: { seed: 4, quality: 'high', age: W('baby|pup|tiny|juvenile').test(p) ? 'juvenile' : 'adult', ...(W('white|albino|pink').test(p) ? { variant: 'albino' } : W('hooded|spotted').test(p) ? { variant: 'hooded' } : W('black|dark').test(p) ? { variant: 'dark' } : W('brown|agouti').test(p) ? { variant: 'agouti' } : {}) }, blurb: 'A clever rodent with a scaly tail, rearing and grooming behaviours.' }),
  },
];

const LEVEL_RE = W('forest\\s*path|forest|woods|woodland|ruins?|ruined|stone\\s*arch(?:es)?|archway|terrain|level|trail|clearing|glade');
const CREATURE_ANY_RE = W('leopard|lion|cheetah|mouse|mice|cat|kitten|pike|fish|trout|dog|puppy|fox|wolf|bear|deer|horse|cow|sheep|goat|pig|boar|rabbit|bunny|frog|chicken|rooster|crow|raven|eagle|hawk|shark|snake|spider|rat|dragon|mantis|butterfly|moth|panda|robot|drake|wyvern|tiger|jaguar|panther|ocelot|cougar|puma|lynx|bobcat|caracal|otter|ferret|weasel|stoat|badger|wolverine|meerkat|mongoose|mink|marten|squirrel|chipmunk|hamster|gerbil|guinea|beaver|vole|dormouse|shrew|muskrat|groundhog|gopher|mole|coyote|jackal|dingo|hyena|donkey|mule|unicorn|zebra|yak|buffalo|bison|moose|caribou|elk|antelope|gazelle|impala|oryx|alpaca|llama|pika|newt|salamander|axolotl|owl|pigeon|dove|parrot|macaw|cockatoo|budgie|parakeet|sparrow|robin|finch|canary|cardinal|bluebird|wren|woodpecker|kingfisher|hummingbird|swallow|starling|thrush|jay|magpie|vulture|condor|kite|buzzard|harrier|kestrel|duck|goose|swan|turkey|quail|peacock|flamingo|heron|crane|stork|seagull|gull|albatross|pelican|puffin|penguin|lizard|gecko|iguana|chameleon|skink|anole|monitor|crocodile|alligator|caiman|python|cobra|viper|rattlesnake|anaconda|mamba|boa|scorpion|crab|lobster|shrimp|tick|mite|octopus|squid|dolphin|whale|orca|porpoise|beluga|manatee|phoenix|dinosaur|dino|raptor|trex|stegosaurus|triceratops|tyrannosaurus|pterodactyl|elephant|giraffe|monkey|gorilla|kangaroo|koala|turtle|tortoise|camel|mammoth|mastodon|hippo|hippopotamus|rhino|rhinoceros|tapir|capybara|wallaby|wombat|sloth|raccoon|skunk|hedgehog|porcupine|bat|seal|sea\\s*lion|walrus|lemur|chimpanzee|chimp|baboon|orangutan|ostrich|emu|rhea|kiwi|toucan|hornbill|hoopoe|dodo|eel|moray|manta\\s*ray|stingray|seahorse|jellyfish|starfish|sea\\s*urchin|armadillo|pangolin|sabertooth|saber-toothed|smilodon|megalodon|ant|termite|beetle|ladybug|ladybird|dragonfly|firefly|bee|honeybee|bumblebee|wasp|hornet|grasshopper|cricket|locust|alien|xenomorph|martian|ufo|saucer|spaceship|starship|spacecraft|mothership|android|gynoid|fembot|cyborg|mech|mecha|droid|she-wolf|vixen|doe|hind|mare|filly|jenny|ewe|sow|gilt|tigress|leopardess|dragoness');

// ------------------------------------------------------------------ prompt-driven novelty
// Colour, aura and body words shape the individual, and brand-new creature names
// turn the prompt into a creature that no fixed rule list contains.
const addK = (v, d) => +(((v ?? 0) + d).toFixed(3));
const mulK = (v, k, d = 1) => +(((v ?? d) * k).toFixed(3));

const COAT_TINTS = [
  { re: W('red|crimson|scarlet|ruby'), warm: 0.9, light: -0.05 },
  { re: W('orange|amber|golden|gold|yellow|honey'), warm: 0.7, light: 0.15 },
  { re: W('white|ivory|cream|pearl|snow|snowy'), warm: -0.5, light: 0.45 },
  { re: W('black|obsidian|onyx|midnight'), warm: -0.4, light: -0.55 },
  { re: W('grey|gray|silver'), warm: -0.15, light: 0.1 },
  { re: W('brown|chocolate|tan|fawn|sandy'), warm: 0.35, light: 0.05 },
  { re: W('blue|azure|cobalt|sapphire'), warm: -0.3, light: 0.05 },
  { re: W('green|emerald|jade|moss'), warm: -0.1, light: -0.05 },
  { re: W('violet|purple|plum|orchid'), warm: 0.1, light: -0.05 },
  { re: W('pink|rose|blush|salmon'), warm: 0.4, light: 0.2 },
];

const NOVEL_TINTS = [
  { re: W('teal|cyan|turquoise|aqua'), label: 'Teal', warm: -0.3, light: 0.05 },
  { re: W('magenta|fuchsia'), label: 'Magenta', warm: 0.3, light: 0.1 },
  { re: W('lavender'), label: 'Lavender', warm: 0.05, light: 0.2 },
  { re: W('mint'), label: 'Mint', warm: -0.2, light: 0.3 },
  { re: W('coral'), label: 'Coral', warm: 0.5, light: 0.2 },
  { re: W('peach'), label: 'Peach', warm: 0.45, light: 0.3 },
  { re: W('maroon|burgundy'), label: 'Maroon', warm: 0.6, light: -0.4 },
  { re: W('olive'), label: 'Olive', warm: 0.25, light: -0.1 },
  { re: W('lime'), label: 'Lime', warm: 0.25, light: 0.25 },
  { re: W('bronze'), label: 'Bronze', warm: 0.5, light: -0.1 },
  { re: W('crystal|crystalline'), label: 'Crystal', warm: -0.9, light: 0.35 },
  { re: W('icy|frozen|glacial'), label: 'Frost', warm: -1.0, light: 0.35 },
  { re: W('neon'), label: 'Neon', warm: 0.5, light: 0.15 },
  { re: W('iridescent'), label: 'Iridescent', warm: 0.1, light: 0.2 },
  { re: W('rainbow'), label: 'Rainbow', warm: 0.4, light: 0.25 },
  { re: W('pastel'), label: 'Pastel', warm: 0.2, light: 0.4 },
  { re: W('arcane'), label: 'Arcane', warm: -0.2, light: 0.1 },
  { re: W('celestial|astral|starry|cosmic'), label: 'Astral', warm: -0.2, light: 0.25 },
  { re: W('spectral|ghostly|ethereal'), label: 'Spectral', warm: -0.5, light: 0.3 },
  { re: W('ember|molten|lava|magma|blazing'), label: 'Ember', warm: 1.4, light: -0.05 },
  { re: W('shadowy|void'), label: 'Shadow', warm: -0.5, light: -0.35 },
  { re: W('storm'), label: 'Storm', warm: -0.1, light: -0.1 },
];

const NOVEL_FEATURES = [
  { re: W('long\\s+ears|pointed\\s+ears|tall\\s+ears'), fn: (ov) => { ov.ear = mulK(ov.ear, 1.45); } },
  { re: W('short\\s+ears|stubby\\s+ears|round\\s+ears'), fn: (ov) => { ov.ear = mulK(ov.ear, 0.72); } },
  { re: W('bushy\\s+tail|fluffy\\s+tail|plumed\\s+tail|feathery\\s+tail'), fn: (ov) => { ov.tailBrush = mulK(ov.tailBrush, 1.45); ov.tail = mulK(ov.tail, 1.08); } },
  { re: W('long\\s+tail|flowing\\s+tail'), fn: (ov) => { ov.tail = mulK(ov.tail, 1.4); } },
  { re: W('short\\s+tail|stubby\\s+tail|bobbed\\s+tail'), fn: (ov) => { ov.tail = mulK(ov.tail, 0.6); } },
  { re: W('fluffy|shaggy|woolly|plush|long[-\\s]?haired'), fn: (ov) => { ov.longhair = true; ov.coatWarmth = addK(ov.coatWarmth, 0.25); } },
  { re: W('thick\\s+(?:winter\\s+)?(?:fur|coat)'), fn: (ov) => { ov.longhair = true; ov.coatWarmth = addK(ov.coatWarmth, 0.5); } },
  { re: W('sleek|smooth|short\\s+(?:fur|coat)'), fn: (ov) => { ov.slim = mulK(ov.slim, 0.9); } },
  { re: W('long\\s+(?:muzzle|snout)|pointed\\s+(?:muzzle|snout)'), fn: (ov) => { ov.muzzle = mulK(ov.muzzle, 1.25); } },
  { re: W('short\\s+(?:muzzle|snout)|blunt\\s+(?:muzzle|snout)|flat\\s+(?:muzzle|snout)'), fn: (ov) => { ov.muzzle = mulK(ov.muzzle, 0.8); } },
  { re: W('long\\s+legs|tall\\s+legs'), fn: (ov) => { ov.legs = mulK(ov.legs, 1.2); } },
  { re: W('short\\s+legs|stubby\\s+legs'), fn: (ov) => { ov.legs = mulK(ov.legs, 0.76); } },
  { re: W('slender|slim|lean|skinny|willowy'), fn: (ov) => { ov.slim = mulK(ov.slim, 0.86); } },
  { re: W('stocky|chunky|bulky|stout|barrel[-\\s]?chested'), fn: (ov) => { ov.slim = mulK(ov.slim, 1.18); } },
];

function applyNovelTraits(rec, p) {
  if (!rec || rec.kind === 'level') return rec;
  const isLib = rec.source === 'library';
  const o = rec.options || (rec.options = {});
  const ov = isLib ? { ...(o.overrides || {}) } : null;
  const labels = [];
  const allowLabel = isLib || rec.novel;
  for (const c of COAT_TINTS) {
    if (!c.re.test(p)) continue;
    if (!isLib) continue;
    if (c.warm != null) ov.coatWarmth = addK(ov.coatWarmth, c.warm);
    if (c.light != null) ov.coatLightness = addK(ov.coatLightness, c.light);
  }
  for (const c of NOVEL_TINTS) {
    if (!c.re.test(p)) continue;
    if (isLib) {
      if (c.warm != null) ov.coatWarmth = addK(ov.coatWarmth, c.warm);
      if (c.light != null) ov.coatLightness = addK(ov.coatLightness, c.light);
    }
    if (allowLabel && c.label) labels.push(c.label);
  }
  if (isLib) {
    for (const f of NOVEL_FEATURES) if (f.re.test(p)) f.fn(ov);
    o.overrides = ov;
  }
  if (allowLabel && labels.length) {
    const missing = labels.filter((l) => !new RegExp(`\\b${l}\\b`, 'i').test(rec.name));
    if (missing.length) rec.name = `${missing.join(' ')} ${rec.name.charAt(0).toLowerCase()}${rec.name.slice(1)}`;
  }
  return rec;
}

// Brand-new creature names. Each one is forged on the closest rig and flagged
// so the studio can say it came straight from the prompt.
function novelRecipe(prompt, p, hash) {
  const seed = (hash % 800) + 1;
  const mk = (species, name, latin, options, blurb) => {
    const rec = lib({ species, name, latin, options: { seed, quality: 'high', ...options }, blurb });
    rec.novel = true;
    return rec;
  };
  const mkCustom = (kind, name, latin, blurb, adjust) => {
    const rec = customRecipe(kind, prompt, p, hash);
    rec.name = name; rec.latin = latin; rec.blurb = blurb; rec.novel = true;
    if (adjust) adjust(rec);
    return rec;
  };
  if (W('griffin|griffon|gryphon').test(p)) return mk('eagle', 'Griffin', 'Gryphus', { variant: 'golden', overrides: { size: 1.4 } }, 'A lion-eagle hybrid built on the eagle rig with broad wings, a hooked beak and a powerful body.');
  if (W('hippogriff|hippogryph').test(p)) return mk('eagle', 'Hippogriff', 'Hippogryphus', { variant: 'golden', overrides: { size: 1.55 } }, 'A proud eagle-horse hybrid built on the eagle rig with wide wings and a heavy body.');
  if (W('thunderbird').test(p)) return mk('eagle', 'Thunderbird', 'Thunderbird', { variant: 'golden', overrides: { size: 1.5 } }, 'A storm spirit built on the eagle rig with broad golden wings and a fierce stare.');
  if (W('pegasus').test(p)) return mk('horse', 'Pegasus', 'Equus pegasus', { variant: 'palomino', overrides: { size: 1.1 } }, 'A winged horse built on the horse rig with a pale golden coat and a proud stance.');
  if (W('jackalope').test(p)) return mk('rabbit', 'Jackalope', 'Lepus cornutus', { variant: 'fawn', overrides: { size: 1.4, ear: 1.5 } }, 'A tall-tale hopper built on the rabbit rig with very long ears and a springy bound.');
  if (W('kitsune').test(p)) return mk('fox', 'Kitsune', 'Vulpes spiritu', { variant: 'red', overrides: { tail: 1.8, tailBrush: 1.6, ear: 1.15 } }, 'A spirit fox built on the fox rig with a huge plumed tail and a soft warm coat.');
  if (W('cerberus').test(p)) return mk('dog', 'Cerberus', 'Canis infernalis', { variant: 'shepherd', overrides: { size: 1.45 } }, 'A hound of the underworld built on the dog rig with a heavy build and a dark coat.');
  if (W('owlbear').test(p)) return mk('bear', 'Owlbear', 'Ursus bubo', { variant: 'eurasian', overrides: { size: 1.1 } }, 'A feathered bear built on the bear rig with a heavy body and a round face.');
  if (W('yeti|abominable\\s+snowman').test(p)) return mk('bear', 'Yeti', 'Ursus niveus', { variant: 'coastal', overrides: { size: 1.25 } }, 'A snow giant built on the bear rig with a pale coat and a heavy stride.');
  if (W('bigfoot|sasquatch').test(p)) return mk('bear', W('sasquatch').test(p) ? 'Sasquatch' : 'Bigfoot', 'Ursus sylvaticus', { variant: 'eurasian', overrides: { size: 1.2 } }, 'A forest legend built on the bear rig with a shaggy coat and a heavy build.');
  if (W('kraken').test(p)) return mk('spider', 'Kraken', 'Architeuthis', { variant: 'tarantula', overrides: { size: 2.2, legK: 1.2, abdK: 2.4 } }, 'A sea monster built on the spider rig with a huge body and long flexible arms.');
  if (W('leviathan').test(p)) return mk('shark', 'Leviathan', 'Leviathan', { variant: 'white', overrides: { size: 2.4, girthK: 1.2 } }, 'An abyss giant built on the shark rig with a massive body and a powerful tail.');
  if (W('manticore').test(p)) return mk('lion', 'Manticore', 'Mantichora', { sex: 'male', overrides: { size: 1.15 } }, 'A fairytale predator built on the lion rig with a heavy mane and a long tail.');
  if (W('chimera').test(p)) return mk('lion', 'Chimera', 'Chimaera', { sex: 'male', overrides: { size: 1.1 } }, 'A mixed beast built on the lion rig with a heavy mane and a long tail.');
  if (W('sphinx').test(p)) return mk('lion', 'Sphinx', 'Sphinx', { sex: 'female', overrides: { size: 1.1 } }, 'A riddle keeper built on the lion rig with a proud stance and a long tail.');
  if (W('mothman').test(p)) return mk('crow', 'Mothman', 'Mothman', { variant: 'carrion', overrides: { size: 1.5 } }, 'A cryptid built on the crow rig with dark wings and a red-eyed stare.');
  if (W('chupacabra').test(p)) return mk('dog', 'Chupacabra', 'Chupacabra', { variant: 'terrier', overrides: { size: 0.9, ear: 1.3, tail: 0.8 } }, 'A night stalker built on the dog rig with big ears and a lean body.');
  if (W('slime|blob').test(p)) return mk('frog', 'Slime', 'Gelatina', { variant: 'common-frog', overrides: { size: 0.9, plump: 1.2 } }, 'A wobbly puddle creature built on the frog rig with a soft round body.');
  if (W('goblin').test(p)) return mkCustom('alien', 'Goblin', 'Goblinus', 'A small sneaky creature built on the alien rig with a green body and big eyes.', (rec) => { if (rec.palette === 'grey') { rec.palette = 'green'; rec.options.palette = 'green'; } });
  if (W('troll').test(p)) return mkCustom('android', 'Troll', 'Trollus', 'A big brutish creature built on the android rig with a heavy frame and a crude finish.', (rec) => { rec.options.size = 1.5; });
  if (W('ogre').test(p)) return mkCustom('android', 'Ogre', 'Ogrus', 'A huge brutish creature built on the android rig with a heavy frame and a crude finish.', (rec) => { rec.options.size = 1.4; });
  if (W('demon|devil').test(p)) return mkCustom('alien', 'Demon', 'Daemon', 'A horned fiend built on the alien rig with a red body and burning eyes.', (rec) => { if (rec.palette === 'grey') { rec.palette = 'crimson'; rec.options.palette = 'crimson'; } });
  if (W('wraith|specter|spectre|phantom|ghost').test(p)) {
    const name = W('wraith').test(p) ? 'Wraith' : W('phantom').test(p) ? 'Phantom' : W('ghost').test(p) ? 'Ghost' : 'Specter';
    return mkCustom('alien', name, 'Spectrum', 'A pale spirit built on the alien rig with a light body and glowing eyes.', (rec) => { if (rec.palette === 'grey') { rec.palette = 'ivory'; rec.options.palette = 'ivory'; } });
  }
  if (W('fairy|pixie|sprite|sylph').test(p)) {
    const name = W('fairy').test(p) ? 'Fairy' : W('pixie').test(p) ? 'Pixie' : W('sylph').test(p) ? 'Sylph' : 'Sprite';
    return mkCustom('butterfly', name, 'Fata', 'A tiny winged spirit built on the butterfly rig with painted wings and drifting motes.');
  }
  if (W('hydra').test(p)) return mkCustom('dragon', 'Hydra', 'Hydra', 'A many-headed serpent beast built on the dragon rig with glowing embers and a heavy tail.');
  if (W('basilisk').test(p)) return mkCustom('dragon', 'Basilisk', 'Basiliscus', 'A crowned reptile built on the dragon rig with a heavy body and a petrifying stare.');
  if (W('cockatrice').test(p)) return mkCustom('dragon', 'Cockatrice', 'Gallus draco', 'A feathered reptile built on the dragon rig with a sharp beak and a sweeping tail.');
  return null;
}

// ------------------------------------------------------------------ random prompt forge
// Builds a fresh prompt from species, colours, auras, body features, size and mood
// so the Surprise button never repeats the same small set of ideas.
const RANDOM_LIB_BASES = [
  'snow leopard', 'lion', 'tiger', 'cheetah', 'cat', 'red fox', 'arctic fox', 'fennec fox', 'wolf', 'coyote',
  'dog', 'brown bear', 'polar bear', 'panda', 'red panda', 'deer', 'moose', 'reindeer', 'horse', 'unicorn',
  'cow', 'sheep', 'goat', 'pig', 'wild boar', 'rabbit', 'hare', 'field mouse', 'rat', 'hamster', 'squirrel',
  'otter', 'badger', 'raccoon', 'meerkat', 'capybara', 'beaver', 'hedgehog', 'elephant', 'giraffe', 'zebra',
  'hippopotamus', 'rhinoceros', 'camel', 'kangaroo', 'koala', 'seal', 'dolphin', 'humpback whale', 'orca',
  'great white shark', 'northern pike', 'goldfish', 'koi', 'salmon', 'frog', 'axolotl', 'turtle', 'crocodile',
  'lizard', 'gecko', 'chameleon', 'cobra', 'python', 'eagle', 'hawk', 'owl', 'falcon', 'crow', 'raven', 'parrot',
  'macaw', 'peacock', 'flamingo', 'penguin', 'duck', 'goose', 'swan', 'chicken', 'rooster', 'pigeon',
  'woodpecker', 'hummingbird', 'tarantula', 'scorpion', 'crab', 'lobster', 'octopus', 'monarch butterfly', 'moth',
  'dragonfly', 'honey bee', 'praying mantis', 'grasshopper', 'ladybug', 'beetle', 'ant', 'griffin', 'kitsune',
  'jackalope', 'yeti', 'kraken', 'leviathan', 'manticore', 'pegasus', 'basilisk', 'hydra', 'chimera',
];
const RANDOM_CUSTOM_BASES = [
  'dragon', 'robot dog', 'android', 'alien', 'flying saucer', 'phoenix', 't-rex', 'triceratops', 'stegosaurus',
  'velociraptor', 'pterodactyl', 'goblin', 'troll', 'demon', 'wraith', 'fairy', 'hydra', 'basilisk', 'cockatrice',
  'griffin', 'kitsune', 'yeti', 'kraken', 'manticore', 'pegasus', 'chimera',
];
const RANDOM_COLORS = [
  'crimson', 'scarlet', 'ruby', 'ember', 'orange', 'amber', 'golden', 'yellow', 'lime', 'emerald', 'jade', 'mint',
  'teal', 'cyan', 'azure', 'cobalt', 'indigo', 'violet', 'lavender', 'magenta', 'orchid', 'rose', 'pink', 'peach',
  'coral', 'ivory', 'silver', 'grey', 'charcoal', 'obsidian', 'black', 'white', 'snowy', 'bronze', 'copper', 'olive',
  'maroon',
];
const RANDOM_AURAS = ['crystal', 'icy', 'neon', 'iridescent', 'rainbow', 'pastel', 'arcane', 'astral', 'spectral', 'ember', 'shadowy'];
const RANDOM_FEATURES = [
  'long ears', 'short ears', 'long tail', 'bushy tail', 'short tail', 'fluffy fur', 'shaggy coat', 'thick winter fur',
  'sleek fur', 'long muzzle', 'short muzzle', 'long legs', 'short legs', 'slender build', 'stocky build', 'woolly coat', 'plush coat',
  'white socks', 'pale eyes', 'dark mane', 'striped coat', 'spotted coat', 'long whiskers', 'spiral horns', 'broad wings',
];
const RANDOM_MOODS = ['playful', 'friendly', 'fierce', 'sleepy', 'curious', 'proud', 'spooky', 'brave', 'sneaky', 'grumpy', 'majestic', 'gentle'];
const RANDOM_LEVEL_PLACES = [
  'forest path through ruined stone arches', 'woodland trail through ancient ruins', 'forest path through overgrown stone arches',
  'ruined stone archway in a forest clearing', 'forest trail through mossy ruins', 'sunken forest path through ruined arches',
  'mossy forest path under broken arches', 'winding forest trail past old stone pillars', 'hidden woodland path through crumbling arches',
  'quiet forest road through ancient gateways', 'overgrown forest track between ruined walls', 'misty woodland path around stone arches',
];
const RANDOM_LEVEL_TIMES = [
  ['at sunset', 'at dusk', 'in warm golden evening light', 'in low amber evening sun'],
  ['under a cold moon', 'on a moonlit night', 'under starry midnight skies', 'in silver moonlight'],
  ['in fresh winter snow', 'in frosty snow', 'in icy winter frost', 'under falling snow'],
  ['in autumn amber light', 'through autumn maples', 'in fall leaves', 'under red autumn trees'],
  ['at dawn', 'at sunrise', 'in misty morning light', 'in pale early sunlight'],
];

export function randomPrompt(mode = 'creature', { avoid = [], rng = Math.random } = {}) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const skip = new Set((avoid || []).filter(Boolean));
  let last = '';
  for (let attempt = 0; attempt < 24; attempt++) {
    let prompt;
    if (mode === 'level') {
      prompt = `build me a ${pick(RANDOM_LEVEL_PLACES)} ${pick(pick(RANDOM_LEVEL_TIMES))}`;
    } else {
      const useCustom = rng() < 0.28;
      const base = useCustom ? pick(RANDOM_CUSTOM_BASES) : pick(RANDOM_LIB_BASES);
      const words = [];
      const hasSize = rng() < 0.32;
      if (hasSize) words.push(pick(['tiny', 'small', 'giant', 'huge']));
      else if (rng() < 0.15) words.push(pick(['baby', 'young']));
      if (rng() < 0.72) words.push(pick(RANDOM_COLORS));
      if (rng() < 0.35) words.push(pick(RANDOM_AURAS));
      words.push(base);
      const phrase = words.join(' ');
      const article = /^[aeiou]/i.test(words[0]) ? 'an' : 'a';
      let tail = '';
      if (!useCustom && rng() < 0.55) tail += ` with ${pick(RANDOM_FEATURES)}`;
      if (rng() < 0.3) tail += `, ${pick(RANDOM_MOODS)}`;
      prompt = `${article} ${phrase}${tail}`;
    }
    last = prompt;
    if (skip.has(prompt)) continue;
    const rec = parsePrompt(prompt);
    if (rec.kind === (mode === 'level' ? 'level' : 'creature')) return prompt;
  }
  return last;
}

// ------------------------------------------------------------------ size and mood traits
const SIZE_TRAITS = [
  { re: W('tiny|teeny|mini|miniature|micro|wee|pocket|pygmy'), mul: 0.68, label: 'Tiny', prefix: 'Tiny' },
  { re: W('small|little'), mul: 0.8, label: 'Small', prefix: 'Small' },
  { re: W('huge|giant|gigantic|massive|colossal|enormous|titan|titanic|large|big'), mul: 1.55, label: 'Giant', prefix: 'Giant' },
];

function detectSize(text) {
  for (const s of SIZE_TRAITS) if (s.re.test(text)) return s;
  return null;
}

function prefixName(name, word) {
  const first = String(name).split(' ')[0].toLowerCase();
  if (first === word.toLowerCase() || first === 'giant' || first === 'tiny' || first === 'small') return name;
  const rest = name.charAt(0).toLowerCase() + name.slice(1);
  return `${word} ${rest}`;
}

// Gender words in prompts. A female word sets the animal's sex and, where the
// species has a common feminine name, gives the creature that name.
const FEMALE_RE = W('female|woman|girl|lady|mother|mom|queen|princess|empress|she|she-[a-z]+|lioness|tigress|leopardess|vixen|doe|hind|mare|filly|jenny|ewe|nanny|sow|gilt|hen|peahen|cow|dragoness|gynoid|fembot|dam');
const MALE_RE = W('male|man|boy|gentleman|father|dad|king|prince|son|brother|stallion|rooster|gobbler|bull');
const FEMALE_NAMES = {
  'lion': 'Lioness', 'tiger': 'Tigress', 'white tiger': 'White tigress', 'leopard': 'Leopardess', 'snow leopard': 'Snow leopardess',
  'jaguar': 'Jaguar female', 'cheetah': 'Cheetah female', 'wolf': 'She-wolf', 'arctic wolf': 'Arctic she-wolf', 'black wolf': 'Black she-wolf',
  'fox': 'Vixen', 'red fox': 'Vixen', 'silver fox': 'Silver vixen', 'deer': 'Doe', 'horse': 'Mare', 'pony': 'Mare', 'donkey': 'Jenny',
  'sheep': 'Ewe', 'goat': 'Nanny goat', 'pig': 'Sow', 'cat': 'Queen cat', 'kitten': 'Queen kitten', 'dog': 'She-dog', 'puppy': 'She-puppy',
  'bear': 'She-bear', 'brown bear': 'She-bear', 'black bear': 'She-bear', 'polar bear': 'She-bear', 'rabbit': 'Doe rabbit', 'bunny': 'Doe bunny',
  'red panda': 'Female red panda', 'chicken': 'Hen', 'duck': 'Female duck', 'goose': 'Female goose', 'turkey': 'Hen turkey',
  'mouse': 'Female mouse', 'field mouse': 'Female field mouse', 'rat': 'Female rat', 'otter': 'Female otter', 'ferret': 'Female ferret',
};

function applyTraits(rec, p) {
  if (!rec || rec.kind === 'level') return rec;
  applyNovelTraits(rec, p);
  const size = detectSize(p);
  if (size) {
    rec.sizeLabel = size.label;
    rec.sizeMul = size.mul;
    if (rec.source === 'custom') {
      rec.options = { ...(rec.options || {}), size: size.mul };
    } else {
      const o = rec.options || (rec.options = {});
      const ov = { ...(o.overrides || {}) };
      const base = ov.size ?? (o.age === 'juvenile' ? 0.55 : 1);
      ov.size = +(base * size.mul).toFixed(3);
      o.overrides = ov;
    }
    rec.name = prefixName(rec.name, size.prefix);
  }
  const mood = detectMood(p);
  if (mood) {
    rec.mood = mood.id;
    rec.moodLabel = mood.label;
  }
  const COLOR_MAP = { red: '#c0392b', blue: '#2980b9', green: '#27ae60', yellow: '#f1c40f', orange: '#e67e22', purple: '#8e44ad', pink: '#e91e8c', white: '#ecf0f1', black: '#2c3e50', grey: '#7f8c8d', gray: '#7f8c8d', brown: '#7a5230', gold: '#d4af37', silver: '#bdc3c7', cyan: '#1abc9c', teal: '#16a085' };
  if (!rec.colorOverride) {
    for (const [w, hex] of Object.entries(COLOR_MAP)) {
      if (new RegExp('\\b' + w + '\\b', 'i').test(p)) { rec.colorOverride = hex; break; }
    }
  }
  const female = FEMALE_RE.test(p) && !MALE_RE.test(p);
  if (female) {
    rec.female = true;
    if (rec.source === 'library') {
      const o = rec.options || (rec.options = {});
      o.sex = 'female';
      const rename = FEMALE_NAMES[rec.name.toLowerCase()];
      if (rename) rec.name = rename;
      else if (/^(tiny|small|giant) /.test(rec.name)) {
        const stripped = rec.name.replace(/^(tiny|small|giant) /i, '').toLowerCase();
        if (FEMALE_NAMES[stripped]) rec.name = `${rec.name.split(' ')[0]} ${FEMALE_NAMES[stripped]}`;
      }
    }
  }
  return rec;
}

export function parsePrompt(rawPrompt) {
  const prompt = (rawPrompt || '').trim();
  const p = prompt.toLowerCase();
  const hash = hashString(p || 'duskward') >>> 0;

  // 1) levels: landscape requests without a creature subject
  if (LEVEL_RE.test(p) && !CREATURE_ANY_RE.test(p)) {
    let preset = LEVEL_PRESETS.find((x) => x.re.test(p)) || LEVEL_PRESETS[0];
    if (W('sunset').test(p)) preset = LEVEL_PRESETS[0];
    return {
      kind: 'level', source: 'level', preset: preset.id, name: preset.name, prompt,
      blurb: preset.summary, seed: (hash % 900) + 1,
    };
  }

  // 2) bespoke hand-coded showpieces
  if (W('dinosaur|dino|t-?rex|tyrannosaurus|trex|raptor|velociraptor|deinonychus|stegosaurus|triceratops|brachiosaurus|diplodocus|apatosaurus|sauropod|spinosaurus|ankylosaurus|pterodactyl|pteranodon|pterosaur').test(p)) return applyTraits(customRecipe('dinosaur', prompt, p, hash), p);
  if (W('phoenix|firebird|fire\\s*bird').test(p)) return applyTraits(customRecipe('phoenix', prompt, p, hash), p);
  if (W('dragon|wyvern|drake|wyrm|dragoness').test(p) && !W('komodo|bearded|water\\s*dragon').test(p)) return applyTraits(customRecipe('dragon', prompt, p, hash), p);
  if (W('mantis|mantid|praying|grasshopper|cricket|locust|stick\\s*insect|stick\\s*bug|leaf\\s*insect').test(p)) return applyTraits(customRecipe('mantis', prompt, p, hash), p);
  if (W('butterfly|moth|monarch|dragonfly|firefly|lightning\\s*bug|honey\\s*bee|honeybee|bumblebee|bee|wasp|hornet').test(p)) return applyTraits(customRecipe('butterfly', prompt, p, hash), p);
  if (W('ufo|flying\\s*saucer|flying\\s*disc|saucer|starship|space\\s*ship|spaceship|spacecraft|mothership|mother\\s*ship|star\\s*cruiser|flagship\\s*saucer|hover\\s*saucer|drone|quadcopter').test(p)) return applyTraits(customRecipe('ufo', prompt, p, hash), p);
  if (W('alien|xenomorph|martian|extraterrestrial|space\\s*creature|star\\s*beast|cosmic\\s*creature|space\\s*invader|invader|grey\\s*alien|gray\\s*alien').test(p)) return applyTraits(customRecipe('alien', prompt, p, hash), p);
  if (W('robot\\s*dog|robot\\s*hound|robot\\s*puppy|robot\\s*wolf|robot\\s*cat|robo[-\\s]?dog|robo[-\\s]?puppy|cyber\\s*hound|cyber\\s*dog|mech\\s*hound|mech\\s*dog|clockwork\\s*hound|robot\\s*pet').test(p)) return applyTraits(customRecipe('robot', prompt, p, hash), p);
  if (W('robot|robotic|mech|mecha|android|gynoid|fembot|droid|automaton|clockwork|bot|cyborg|humanoid|machine\\s*man|man\\s*machine').test(p)) return applyTraits(customRecipe('android', prompt, p, hash), p);

  // 3) prompt-invented creatures (griffins, krakens and other new names)
  const novel = novelRecipe(prompt, p, hash);
  if (novel) { novel.prompt = prompt; return applyTraits(novel, p); }

  // 3b) library species and close relatives
  for (const rule of RULES) {
    if (rule.re.test(p)) {
      const rec = rule.make(prompt, p, hash);
      if (!rec) continue;
      rec.prompt = prompt;
      rec.seed = rec.seed ?? hash % 900 + 1;
      // the full prompt picks the individual, so a new wording forges a new animal
      if (rec.options) rec.options = { ...rec.options, seed: ((rec.options.seed ?? 1) * 131 + (hash >>> 0)) % 997 + 1 };
      return applyTraits(rec, p);
    }
  }

  // 4) generic fallbacks
  if (W('monster|creature|beast|kaiju|leviathan|titan').test(p)) {
    const rec = customRecipe('dragon', prompt, p, hash);
    return applyTraits(rec, p);
  }
  if (W('insect|bug|arthropod').test(p)) {
    const rec = customRecipe('mantis', prompt, p, hash);
    return applyTraits(rec, p);
  }
  const generic = (species, name, latin, over, blurb) => {
    const rec = lib({ species, name, latin, options: { seed: (hash % 800) + 1, quality: 'high', ...over }, blurb });
    rec.prompt = prompt; rec.fallback = true;
    return applyTraits(rec, p);
  };
  if (W('bird|fowl|poultry').test(p)) return generic('crow', 'Crow', 'Corvus brachyrhynchos', { variant: 'american' }, 'Closest match in the procedural bestiary: a crow.');
  if (W('reptile|amphibian').test(p)) return generic('snake', 'Corn snake', 'Pantherophis guttatus', { variant: 'corn' }, 'Closest match in the procedural bestiary: a corn snake.');
  if (W('pet|animal|mammal').test(p)) return generic('dog', 'Dog', 'Canis lupus familiaris', { variant: 'retriever' }, 'Closest match in the procedural bestiary: a dog.');
  let variant = 'red';
  if (W('silver|grey|gray|white|snow|pale|ash|smoke').test(p)) variant = 'silver';
  else if (W('cross').test(p)) variant = 'cross';
  else if (W('dark|black|urban|night|shadow').test(p)) variant = 'urban';
  const words = p.split(/[^a-z]+/).filter(Boolean);
  const noun = words.find((w) => w.length > 2 && !W('a|an|the|make|me|build|create|small|tiny|big|giant|large|huge').test(w)) || 'creature';
  const name = noun.charAt(0).toUpperCase() + noun.slice(1);
  const rec = lib({ species: 'fox', name, latin: 'Vulpes vulpes', options: { seed: (hash % 800) + 1, quality: 'high', variant }, blurb: `Closest match in the procedural bestiary: a ${variant} fox (no exact species matched "${prompt}").` });
  rec.prompt = prompt; rec.fallback = true;
  return applyTraits(rec, p);
}

export function levelFromPreset(preset) {
  const x = LEVEL_PRESETS.find((l) => l.id === preset) || LEVEL_PRESETS[0];
  return { kind: 'level', source: 'level', preset: x.id, name: x.name, prompt: `build me a forest path through ruined stone arches at ${x.id}`, blurb: x.summary, seed: 7 };
}

export function levelPresetSummary(preset) {
  return LEVEL_PRESETS.find((l) => l.id === preset) || LEVEL_PRESETS[0];
}

// ------------------------------------------------------------------ creature creator prompt
export function creatorPrompt(cfg) {
  const c = cfg || {};
  const chemColor = { carbon: '', sulfur: 'yellow', silicon: 'grey', ammonia: 'pale green', phosphorus: 'glowing green' }[c.chemistry] || '';
  const chemWord = { carbon: '', sulfur: 'sulfurous', silicon: 'crystalline', ammonia: 'ammoniac', phosphorus: 'phosphorescent' }[c.chemistry] || '';
  const behaviorMood = { passive: 'calm', friendly: 'friendly', curious: 'curious', aggressive: 'aggressive' }[c.behavior] || '';
  const styleWord = { normal: '', goofy: 'goofy', mutant: 'mutant', tiny: 'tiny', giant: 'giant', undead: 'undead' }[c.style] || '';
  const parts = [];
  const color = c.color || chemColor;
  if (color) parts.push(color);
  if (chemWord) parts.push(chemWord);
  parts.push(c.base || 'fox');
  if (c.coat && c.coat !== 'none') parts.push('with ' + c.coat);
  if (c.horns && c.horns !== 'none') parts.push(c.horns + ' horns');
  if (c.wings && c.wings !== 'none') parts.push(c.wings + ' wings');
  if (c.hooves) parts.push('hooves');
  if (c.legs && c.legs !== '4') parts.push(c.legs + ' legs');
  const sz = Number(c.size);
  if (sz && sz < 0.7) parts.push('tiny');
  else if (sz && sz < 0.9) parts.push('small');
  else if (sz && sz > 1.4) parts.push('giant');
  else if (sz && sz > 1.1) parts.push('large');
  if (styleWord) parts.push(styleWord);
  if (behaviorMood) parts.push(behaviorMood);
  return 'a ' + parts.join(' ');
}
