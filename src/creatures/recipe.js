import { hashString } from './custom/utils.js';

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
];

const W = (s) => new RegExp(`\\b(?:${s})\\b`, 'i');
const has = (text, re) => re.test(text);

const LEVEL_PRESETS = [
  { id: 'sunset', name: 'Sunset ruins', re: W('sunset|dusk|golden hour|evening|warm light'), summary: 'Forest path with ruined stone arches in low golden sun.' },
  { id: 'moonlit', name: 'Moonlit ruins', re: W('night|moon|moonlit|midnight|starlight|starry'), summary: 'Forest path under a cold moon with fireflies and blue fog.' },
  { id: 'snow', name: 'Frostbound ruins', re: W('snow|snowy|winter|frozen|frost|ice|icy'), summary: 'Snow-covered forest path winding through frost-bitten arches.' },
  { id: 'autumn', name: 'Autumn ruins', re: W('autumn|fall|maple|amber|october|november'), summary: 'Forest path through russet autumn canopy and fallen leaves.' },
  { id: 'dawn', name: 'Dawn ruins', re: W('dawn|sunrise|morning|daybreak'), summary: 'Forest path with misty pink light breaking through ancient arches.' },
];

const DARK_RED = { crimson: 'Crimson', obsidian: 'Obsidian', azure: 'Azure', frost: 'Frost', emerald: 'Emerald', gold: 'Golden' };

function customName(kind, palette, prompt) {
  if (kind === 'dragon') return palette === 'crimson' ? 'Dragon' : `${DARK_RED[palette]} dragon`;
  if (kind === 'robot') return palette === 'rust' ? 'Rusty robot dog' : palette === 'steel' ? 'Steel robot dog' : 'Golden robot dog';
  if (kind === 'mantis') {
    if (palette === 'orchid') return 'Orchid praying mantis';
    if (palette === 'orchard') return 'Amber praying mantis';
    if (palette === 'teal') return 'Teal praying mantis';
    return 'Praying mantis';
  }
  if (kind === 'butterfly') {
    return { monarch: 'Monarch butterfly', morpho: 'Blue morpho butterfly', swallowtail: 'Tiger swallowtail butterfly', glass: 'Glasswing butterfly', ivory: 'Ivory ghost butterfly' }[palette] || 'Monarch butterfly';
  }
  return 'Procedural creature';
}

function pickDragonPalette(p) {
  if (W('black|obsidian|shadow|void|night|charcoal').test(p)) return 'obsidian';
  if (W('white|frost|ice|icy|snow|pale').test(p)) return 'frost';
  if (W('blue|azure|sapphire|sky|ocean|cobalt').test(p)) return 'azure';
  if (W('green|emerald|forest|jade|moss').test(p)) return 'emerald';
  if (W('gold|golden|yellow|brass|gilded').test(p)) return 'gold';
  return 'crimson';
}
function pickRobotPalette(p) {
  if (W('chrome|silver|steel|polished|clean|blue').test(p) && !W('rust|rusty|rusted|corroded').test(p)) return 'steel';
  if (W('gold|golden|brass|gilded|bronze').test(p)) return 'gold';
  return 'rust';
}
function pickMantisPalette(p) {
  if (W('pink|purple|orchid|magenta|violet|rose').test(p)) return 'orchid';
  if (W('orange|amber|gold|yellow|brown|desert').test(p)) return 'orchard';
  if (W('blue|teal|cyan|turquoise|aqua').test(p)) return 'teal';
  return 'jade';
}
function pickButterflyPalette(p) {
  if (W('blue|morpho|sapphire|azure').test(p)) return 'morpho';
  if (W('yellow|swallowtail|tiger').test(p)) return 'swallowtail';
  if (W('glass|clear|transparent|glasswing').test(p)) return 'glass';
  if (W('white|ivory|cream|ghost|pale').test(p)) return 'ivory';
  return 'monarch';
}

function customRecipe(kind, prompt, p, hash) {
  if (kind === 'dragon') {
    const palette = pickDragonPalette(p);
    const seed = (hash % 50) + 1;
    return {
      kind: 'creature', source: 'custom', custom: 'dragon', name: customName('dragon', palette, p), latin: 'Draco proceduralis',
      prompt, palette, seed, options: { seed, palette },
      blurb: 'Hand-built in code: a deformable spline spine, scalloped wing membranes and a live fire-breath emitter.',
    };
  }
  if (kind === 'robot') {
    const palette = pickRobotPalette(p);
    const seed = (hash % 50) + 1;
    return {
      kind: 'creature', source: 'custom', custom: 'robot', name: customName('robot', palette, p), latin: 'Canis mechanicus',
      prompt, palette, seed, options: { seed, palette },
      blurb: 'Hand-built in code: riveted plates, brass hydraulics and glowing lens eyes, animated by procedural joint rigs.',
    };
  }
  if (kind === 'mantis') {
    const palette = pickMantisPalette(p);
    const seed = (hash % 50) + 1;
    return {
      kind: 'creature', source: 'custom', custom: 'mantis', name: customName('mantis', palette, p), latin: 'Mantis religiosa',
      prompt, palette, seed, options: { seed, palette },
      blurb: 'Hand-built in code: a glossy clearcoat exoskeleton, spined raptorial forelegs and animated leaf wing cases.',
    };
  }
  const palette = pickButterflyPalette(p);
  const seed = (hash % 50) + 1;
  return {
    kind: 'creature', source: 'custom', custom: 'butterfly', name: customName('butterfly', palette, p), latin: 'Lepidoptera proceduralis',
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

const RULES = [
  {
    re: W('snow\\s*leopard|snowleopard|leopard|panther|ounce'),
    make: (prompt, p, hash) => lib({
      species: 'snowleopard', name: 'Snow leopard', latin: 'Panthera uncia',
      options: { seed: 1, quality: 'high', sex: /female|lioness|she$/.test(p) && !/male/.test(p) ? 'female' : 'female', age: W('cub|baby|kit|juvenile|young').test(p) ? 'juvenile' : 'adult' },
      blurb: 'A custom fork of the lion rig with a longer, heavier tail, thicker winter coat, rosettes and pale eyes.',
    }),
  },
  {
    re: W('lion|lioness'),
    make: (prompt, p, hash) => {
      const female = W('lioness|female|she-lion').test(p);
      const cub = W('cub|baby|whelp|juvenile').test(p);
      return lib({
        species: 'lion', name: female ? 'Lioness' : cub ? 'Lion cub' : 'Lion', latin: 'Panthera leo',
        options: { seed: 5, quality: 'high', sex: female || cub ? 'female' : 'male', age: cub ? 'juvenile' : 'adult', ...(W('white|pale').test(p) ? { variant: 'white' } : {}) },
        blurb: 'SDF-sculpted lion with a full mane, weighted skeleton and IK gaits.',
      });
    },
  },
  {
    re: W('cheetah'),
    make: () => lib({ species: 'cheetah', name: 'Cheetah', latin: 'Acinonyx jubatus', options: { seed: 2, quality: 'high' }, blurb: 'A lean sprint specialist with a flexible spine rig.' }),
  },
  {
    re: W('mouse|mice'),
    make: (prompt, p, hash) => lib({
      species: 'rat', name: 'Field mouse', latin: 'Apodemus sylvaticus',
      options: { seed: 3, quality: 'high', age: 'juvenile', variant: W('white|albino').test(p) ? 'albino' : W('brown|agouti').test(p) ? 'agouti' : 'wild', overrides: { size: 0.8 } },
      blurb: 'A juvenile rat rig scaled down into a twitchy, tiny field mouse.',
    }),
  },
  {
    re: W('red\\s*panda'),
    make: () => lib({ species: 'fox', name: 'Red panda', latin: 'Ailurus fulgens', options: { seed: 12, quality: 'high', variant: 'red', overrides: { ruff: 1.35, tailBrush: 1.25, ear: 0.95, coatWarmth: 0.45, muzzle: 0.9, juv: 0, size: 0.82 } }, blurb: 'A russet, thick-furred musteloid built on the fox template with a fuller ruff and brush.' }),
  },
  {
    re: W('cat|kitten|kitty|feline|tomcat|tabby'),
    make: (prompt, p, hash) => {
      const kitten = W('kitten|kit|baby|tiny').test(p);
      let variant = null;
      if (W('grey|gray|silver|blue\\s*(cat|russian)').test(p)) variant = 'grey';
      else if (W('tuxedo|suit').test(p)) variant = 'tuxedo';
      else if (W('calico|tortie|tortoiseshell').test(p)) variant = 'calico';
      else if (W('ginger|orange|red|marmalade').test(p)) variant = 'ginger';
      else if (W('black').test(p) && !W('white|socks').test(p)) variant = 'black';
      else if (W('white').test(p)) variant = 'tuxedo';
      else if (W('tabby|striped|mackerel').test(p)) variant = 'mackerel';
      else if (W('classic|swirl').test(p)) variant = 'classic';
      const longhair = W('fluffy|long|longhair|plush|persian|ragdoll|maine').test(p);
      const overrides = {};
      if (longhair) overrides.longhair = true;
      if (W('blue eyes|blue-eyed').test(p)) overrides.eye = 'blue';
      else if (W('green eyes|green-eyed').test(p)) overrides.eye = 'green';
      else if (W('amber eyes|gold eyes|yellow eyes').test(p)) overrides.eye = 'gold';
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
      return lib({
        species: 'cat', name: kitten && name === 'Cat' ? 'Kitten' : name, latin: 'Felis catus',
        options: { seed: 9, quality: 'high', age: kitten ? 'juvenile' : 'adult', ...(variant ? { variant } : {}), ...(Object.keys(overrides).length ? { overrides } : {}) },
        blurb: 'A seeded domestic cat with painted tabby or solid coat, big slit-pupil eyes and an expressive tail.',
      });
    },
  },
  {
    re: W('pike|fish|trout|salmon|goldfish|koi|clownfish|bluegill|carp|bass|minnow|sardine|sharkling'),
    make: (prompt, p, hash) => {
      let variant = 'trout', name = 'Trout', latin = 'Oncorhynchus mykiss';
      if (W('goldfish|koi').test(p)) { variant = 'goldfish'; name = W('koi').test(p) ? 'Koi carp' : 'Goldfish'; latin = 'Carassius auratus'; }
      else if (W('clownfish').test(p)) { variant = 'clownfish'; name = 'Clownfish'; latin = 'Amphiprion ocellaris'; }
      else if (W('bluegill|sunfish').test(p)) { variant = 'bluegill'; name = 'Bluegill'; latin = 'Lepomis macrochirus'; }
      else if (W('pike').test(p)) { name = 'Northern pike'; latin = 'Esox lucius'; variant = 'trout'; }
      else if (W('salmon').test(p)) { name = 'Salmon'; latin = 'Salmo salar'; variant = 'trout'; }
      return lib({ species: 'fish', name, latin, options: { seed: 4, quality: 'high', variant }, blurb: 'An SDF-sculpted swimmer with procedural vermiculated scales and a travelling-wave spine.' });
    },
  },
  {
    re: W('shark|great white|hammerhead|blacktip'),
    make: (prompt, p) => lib({ species: 'shark', name: W('blacktip|reef').test(p) ? 'Blacktip reef shark' : 'Great white shark', latin: 'Carcharodon carcharias', options: { seed: 4, quality: 'high', variant: W('blacktip|reef').test(p) ? 'blacktip' : 'white' }, blurb: 'A cartilaginous predator driven by a undulating spine and its own water surface.' }),
  },
  {
    re: W('fox|vixen|tod'),
    make: (prompt, p, hash) => {
      let variant = null;
      if (W('silver').test(p)) variant = 'silver'; else if (W('cross').test(p)) variant = 'cross'; else if (W('red|orange|rust').test(p)) variant = 'red'; else if (W('urban|dark|black').test(p)) variant = 'urban';
      return lib({ species: 'fox', name: variant === 'silver' ? 'Silver fox' : variant === 'cross' ? 'Cross fox' : 'Red fox', latin: 'Vulpes vulpes', options: { seed: 6, quality: 'high', ...(variant ? { variant } : {}) }, blurb: 'A light-footed canid with a huge white-tipped brush and a high arcing pounce.' });
    },
  },
  {
    re: W('dog|puppy|pup|labrador|retriever|shepherd|terrier|corgi|husky|mutt|hound(?!\\s*shark)'),
    make: (prompt, p, hash) => {
      let variant = null, name = 'Dog';
      if (W('shepherd|alsatian|german|police').test(p)) { variant = 'shepherd'; name = 'German shepherd'; }
      else if (W('retriever|labrador|golden').test(p)) { variant = 'retriever'; name = W('labrador').test(p) ? 'Labrador' : 'Golden retriever'; }
      else if (W('terrier|jack|bull').test(p)) { variant = 'terrier'; name = 'Terrier'; }
      const juv = W('puppy|pup|baby').test(p);
      if (juv) name = name === 'Dog' ? 'Puppy' : `${name} puppy`;
      return lib({ species: 'dog', name, latin: 'Canis lupus familiaris', options: { seed: 4, quality: 'high', ...(variant ? { variant } : {}), ...(juv ? { age: 'juvenile' } : {}) }, blurb: 'A friendly procedural dog with wagging tail, greetings and four gaits.' });
    },
  },
  {
    re: W('wolf|wolves|dire\\s*wolf'),
    make: (prompt, p) => {
      let variant = null;
      if (W('black').test(p)) variant = 'black'; else if (W('white|pale|arctic|snow').test(p)) variant = 'pale'; else if (W('brown|tawny|timber').test(p)) variant = 'tawny';
      return lib({ species: 'wolf', name: 'Wolf', latin: 'Canis lupus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}) }, blurb: 'A pack-hunter rig with four gaits and layered winter coat.' });
    },
  },
  {
    re: W('bear|grizzly|polar\\s*bear|brown\\s*bear|black\\s*bear|panda(?!\\s*red)'),
    make: (prompt, p) => {
      let variant = 'eurasian', name = 'Brown bear';
      if (W('polar').test(p)) { variant = 'coastal'; name = 'Polar bear'; }
      else if (W('grizzly').test(p)) { variant = 'grizzly'; name = 'Grizzly bear'; }
      else if (W('black').test(p)) { variant = 'black'; name = 'Black bear'; }
      else if (W('brown|eurasian|forest').test(p)) { variant = 'eurasian'; name = 'Brown bear'; }
      return lib({ species: 'bear', name, latin: 'Ursus arctos', options: { seed: 3, quality: 'high', variant, ...(W('cub|baby').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A heavy plantigrade with a rolling amble and a rearing display.' });
    },
  },
  {
    re: W('deer|stag|doe|buck|reindeer|elk|fawn'),
    make: (prompt, p) => {
      const winter = W('winter|snow|christmas|reindeer').test(p);
      const stag = W('stag|buck|antler|reindeer|elk|male').test(p);
      return lib({ species: 'deer', name: W('reindeer').test(p) ? 'Reindeer' : stag ? 'Stag' : 'Deer', latin: 'Cervus elaphus', options: { seed: 3, quality: 'high', variant: winter ? 'winter' : 'summer', sex: stag ? 'male' : 'female', ...(W('fawn|baby|cub').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A delicate hoofed browser with branching antlers and a springy bound.' });
    },
  },
  {
    re: W('horse|pony|foal|mare|stallion|mustang|clydesdale'),
    make: (prompt, p) => {
      let variant = null;
      for (const v of ['palomino', 'chesnut', 'chestnut', 'black', 'grey|gray', 'bay', 'dun', 'buckskin', 'white']) {
        const key = v.split('|')[0];
        if (W(v).test(p)) { variant = key === 'chestnut' ? 'chestnut' : key === 'grey' ? 'grey' : key === 'gray' ? 'grey' : key; break; }
      }
      const juv = W('foal|baby').test(p);
      return lib({ species: 'horse', name: W('pony').test(p) ? 'Pony' : juv ? 'Foal' : W('stallion|mustang').test(p) ? 'Stallion' : 'Horse', latin: 'Equus caballus', options: { seed: 7, quality: 'high', ...(variant ? { variant } : {}), ...(juv ? { age: 'juvenile' } : {}) }, blurb: 'A long-legged runner with four gaits, a flowing mane and steerable tack attachments.' });
    },
  },
  {
    re: W('cow|cattle|bull|ox|highland|calf|heifer'),
    make: (prompt, p) => {
      let variant = 'holstein', name = 'Cow';
      if (W('highland|fluffy|shaggy|scottish').test(p)) { variant = 'highland'; name = 'Highland cow'; }
      else if (W('hereford|brown').test(p)) { variant = 'hereford'; name = 'Hereford cow'; }
      else if (W('angus|black').test(p)) { variant = 'angus'; name = 'Angus cow'; }
      else if (W('jersey|tan|fawn').test(p)) { variant = 'jersey'; name = 'Jersey cow'; }
      if (W('bull').test(p)) name = name.replace('cow', 'bull');
      if (W('calf|baby').test(p)) { name = 'Calf'; }
      return lib({ species: 'cow', name, latin: 'Bos taurus', options: { seed: 5, quality: 'high', variant, sex: W('bull|ox').test(p) ? 'male' : 'female', ...(W('calf|baby').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A heavy, patient grazer with a swishing tail and glossy muzzle.' });
    },
  },
  {
    re: W('sheep|ram|ewe|lamb|merino|suffolk'),
    make: (prompt, p) => {
      let variant = null, name = 'Sheep';
      if (W('suffolk').test(p)) { variant = 'suffolk'; name = 'Suffolk sheep'; }
      else if (W('merino').test(p)) { variant = 'merino'; name = 'Merino sheep'; }
      else if (W('black').test(p)) { variant = 'black'; name = 'Black sheep'; }
      else if (W('shorn|sheared').test(p)) { variant = 'shorn'; name = 'Shorn sheep'; }
      if (W('lamb|baby').test(p)) name = 'Lamb';
      return lib({ species: 'sheep', name, latin: 'Ovis aries', options: { seed: 4, quality: 'high', ...(variant ? { variant } : {}), ...(W('lamb|baby').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A woolly flock animal with thick fleece shells and a bouncy pronk.' });
    },
  },
  {
    re: W('goat|kid|billy|nanny|ibex'),
    make: (prompt, p) => {
      let variant = null, name = 'Goat';
      if (W('nubian').test(p)) { variant = 'nubian'; name = 'Nubian goat'; } else if (W('boer').test(p)) { variant = 'boer'; name = 'Boer goat'; } else if (W('saanen|white').test(p)) { variant = 'saanen'; name = 'Saanen goat'; } else if (W('alpine').test(p)) { variant = 'alpine'; name = 'Alpine goat'; } else if (W('pied').test(p)) { variant = 'pied'; name = 'Pied goat'; }
      return lib({ species: 'goat', name, latin: 'Capra hircus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}), ...(W('kid|baby').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A nimble climber with a beard, backswept horns and a mischievous browse.' });
    },
  },
  {
    re: W('boar|warthog|wild\\s*pig|razorback'),
    make: (prompt, p) => lib({ species: 'boar', name: 'Wild boar', latin: 'Sus scrofa', options: { seed: 3, quality: 'high', age: W('piglet|baby').test(p) ? 'juvenile' : 'adult' }, blurb: 'A bristly, tusked forager with a snout built for rooting.' }),
  },
  {
    re: W('pig|piglet|hog|swine|porker'),
    make: (prompt, p) => {
      let variant = null, name = 'Pig';
      if (W('berkshire').test(p)) { variant = 'berkshire'; name = 'Berkshire pig'; } else if (W('spotted|spotty').test(p)) { variant = 'spotted'; name = 'Spotted pig'; } else if (W('duroc|red').test(p)) { variant = 'duroc'; name = 'Duroc pig'; } else if (W('hampshire').test(p)) { variant = 'hampshire'; name = 'Hampshire pig'; } else if (W('landrace|pink|white').test(p)) { variant = 'landrace'; name = 'Landrace pig'; }
      if (W('piglet|baby|tiny').test(p)) name = 'Piglet';
      return lib({ species: 'pig', name, latin: 'Sus domesticus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}), ...(W('piglet|baby|tiny').test(p) ? { age: 'juvenile' } : {}) }, blurb: 'A round, curious piglet-rig with a snuffling snout and a curly tail.' });
    },
  },
  {
    re: W('rabbit|bunny|hare|lop'),
    make: (prompt, p) => {
      let variant = null, name = 'Rabbit';
      if (W('lop|lop-eared').test(p)) { variant = 'lop'; name = 'Lop-eared rabbit'; }
      else if (W('dutch').test(p)) { variant = 'dutch'; name = 'Dutch rabbit'; }
      else if (W('white').test(p)) { variant = 'white'; name = 'White rabbit'; }
      else if (W('black').test(p)) { variant = 'black'; name = 'Black rabbit'; }
      else if (W('fawn|tan').test(p)) { variant = 'fawn'; name = 'Fawn rabbit'; }
      else if (W('brown|agouti').test(p)) { variant = 'agouti-domestic'; name = 'Agouti rabbit'; }
      else if (W('wild|hare').test(p)) { variant = 'wild'; name = 'Hare'; }
      return lib({ species: 'rabbit', name, latin: 'Oryctolagus cuniculus', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}) }, blurb: 'A hopper rig with powerful hind legs, binkies and a twitching nose.' });
    },
  },
  {
    re: W('frog|toad|bullfrog|tree\\s*frog'),
    make: (prompt, p) => lib({ species: 'frog', name: W('toad').test(p) ? 'Toad' : W('bullfrog').test(p) ? 'Bullfrog' : 'Frog', latin: 'Lithobates catesbeianus', options: { seed: 3, quality: 'high', variant: W('pale|white').test(p) ? 'bullfrog-pale' : W('bullfrog|large').test(p) ? 'bullfrog' : 'common-frog' }, blurb: 'A moist-skinned amphibian with a spring-loaded hop and inflatable vocal sac.' }),
  },
  {
    re: W('chicken|rooster|hen|chick|chook|pullet|cockerel'),
    make: (prompt, p) => {
      let variant = null, name = 'Chicken';
      if (W('leghorn|white').test(p)) { variant = 'leghorn'; name = 'Leghorn chicken'; } else if (W('barred|plymouth').test(p)) { variant = 'barred'; name = 'Barred rock chicken'; } else if (W('buff|golden|orange').test(p)) { variant = 'buff'; name = 'Buff orpington'; } else if (W('speckled').test(p)) { variant = 'speckled'; name = 'Speckled chicken'; } else if (W('australorp|black').test(p)) { variant = 'australorp'; name = 'Australorp chicken'; } else if (W('red|rhode').test(p)) { variant = 'red'; name = 'Rhode Island red'; }
      const male = W('rooster|cock|cockerel').test(p) || (!W('hen').test(p) && !W('chick').test(p));
      if (W('rooster|cock|cockerel').test(p)) name = 'Rooster';
      if (W('chick|baby').test(p)) { name = 'Chick'; }
      return lib({ species: 'chicken', name, latin: 'Gallus gallus domesticus', options: { seed: 3, quality: 'high', sex: W('hen|chick').test(p) ? 'female' : male ? 'male' : undefined, age: W('chick|baby').test(p) ? 'juvenile' : 'adult', ...(variant ? { variant } : {}) }, blurb: 'A feathered ground bird with a red comb, wattles and a flapping flight.' });
    },
  },
  {
    re: W('crow|raven|rook|magpie(?!\\s*butterfly)'),
    make: (prompt, p) => {
      let variant = null, name = 'Crow';
      if (W('raven').test(p)) name = 'Raven';
      else if (W('hooded').test(p)) { variant = 'hooded'; name = 'Hooded crow'; } else if (W('carrion').test(p)) { variant = 'carrion'; name = 'Carrion crow'; } else if (W('american').test(p)) { variant = 'american'; name = 'American crow'; }
      return lib({ species: 'crow', name, latin: 'Corvus corone', options: { seed: 3, quality: 'high', ...(variant ? { variant } : {}) }, blurb: 'A glossy corvid with layered feather cards and confident hops.' });
    },
  },
  {
    re: W('eagle|hawk|falcon|osprey|raptor'),
    make: (prompt, p) => {
      const golden = W('golden|brown|hawk|falcon').test(p) && !W('bald').test(p);
      return lib({ species: 'eagle', name: golden ? (W('hawk').test(p) ? 'Hawk' : W('falcon').test(p) ? 'Falcon' : 'Golden eagle') : 'Bald eagle', latin: golden ? 'Aquila chrysaetos' : 'Haliaeetus leucocephalus', options: { seed: 3, quality: 'high', variant: golden ? 'golden' : 'bald' }, blurb: 'A hooked-beak raptor with spanning wings and a powerful takeoff.' });
    },
  },
  {
    re: W('snake|python|cobra|viper|rattlesnake|rattler|serpent|boa'),
    make: (prompt, p) => lib({ species: 'snake', name: W('rattler|rattlesnake|viper').test(p) ? 'Rattlesnake' : W('cobra').test(p) ? 'Cobra' : W('python|boa').test(p) ? 'Python' : 'Corn snake', latin: 'Pantherophis guttatus', options: { seed: 3, quality: 'high', variant: W('rattl|viper').test(p) ? 'rattlesnake' : 'corn' }, blurb: 'A scale-covered serpent with slithering spine waves, coil and strike.' }),
  },
  {
    re: W('spider|tarantula|arachnid'),
    make: (prompt, p) => lib({ species: 'spider', name: W('tarantula').test(p) ? 'Tarantula' : 'Wolf spider', latin: 'Lycosidae', options: { seed: 3, quality: 'high', variant: W('tarantula').test(p) ? 'tarantula' : 'wolf' }, blurb: 'An eight-legged procedural arachnid with fuzzy body and scuttling gait.' }),
  },
  {
    re: W('rat|rodent'),
    make: (prompt, p) => lib({ species: 'rat', name: 'Rat', latin: 'Rattus norvegicus', options: { seed: 4, quality: 'high', age: W('baby|pup|tiny|juvenile').test(p) ? 'juvenile' : 'adult', ...(W('white|albino').test(p) ? { variant: 'albino' } : W('hooded').test(p) ? { variant: 'hooded' } : W('black|dark').test(p) ? { variant: 'dark' } : {}) }, blurb: 'A clever rodent with a scaly tail, rearing and grooming behaviours.' }),
  },
];

const CUSTOM_RULES = [
  { re: W('snow\\s*leopard|leopard'), done: true },
];

const LEVEL_RE = W('forest\\s*path|forest|woods|woodland|ruins?|ruined|stone\\s*arch(?:es)?|archway|terrain|level|trail|clearing|glade');
const CREATURE_ANY_RE = W('leopard|lion|cheetah|mouse|mice|cat|kitten|pike|fish|trout|dog|puppy|fox|wolf|bear|deer|horse|cow|sheep|goat|pig|boar|rabbit|bunny|frog|chicken|rooster|crow|raven|eagle|hawk|shark|snake|spider|rat|dragon|mantis|butterfly|moth|panda|robot|drake|wyvern');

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
  if (W('dragon|wyvern|drake|wyrm').test(p)) return customRecipe('dragon', prompt, p, hash);
  if (W('mantis|mantid|praying').test(p)) return customRecipe('mantis', prompt, p, hash);
  if (W('butterfly|moth').test(p)) return customRecipe('butterfly', prompt, p, hash);
  if (W('robot|robotic|mech|android|droid|automaton|clockwork|bot').test(p)) return customRecipe('robot', prompt, p, hash);

  // 3) library species
  for (const rule of RULES) {
    if (rule.re.test(p)) {
      const rec = rule.make(prompt, p, hash);
      rec.prompt = prompt;
      rec.seed = rec.seed ?? hash % 900 + 1;
      return rec;
    }
  }

  // 4) generic fallbacks
  if (W('monster|creature|beast|kaiju').test(p)) return customRecipe('dragon', prompt, p, hash);
  if (W('insect|bug').test(p)) return customRecipe('mantis', prompt, p, hash);
  if (W('bird|pet|animal').test(p)) {
    const rec = lib({ species: 'fox', name: 'Red fox', latin: 'Vulpes vulpes', options: { seed: (hash % 800) + 1, quality: 'high', variant: 'red' }, blurb: 'Closest match in the procedural bestiary: a red fox.' });
    rec.prompt = prompt; rec.fallback = true; return rec;
  }
  const rec = lib({ species: 'fox', name: 'Red fox', latin: 'Vulpes vulpes', options: { seed: (hash % 800) + 1, quality: 'high', variant: 'red' }, blurb: 'Closest match in the procedural bestiary: a red fox.' });
  rec.prompt = prompt; rec.fallback = true;
  return rec;
}

export function levelFromPreset(preset) {
  const x = LEVEL_PRESETS.find((l) => l.id === preset) || LEVEL_PRESETS[0];
  return { kind: 'level', source: 'level', preset: x.id, name: x.name, prompt: `build me a forest path through ruined stone arches at ${x.id}`, blurb: x.summary, seed: 7 };
}

export function levelPresetSummary(preset) {
  return LEVEL_PRESETS.find((l) => l.id === preset) || LEVEL_PRESETS[0];
}
