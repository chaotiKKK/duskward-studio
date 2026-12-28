// Snow leopard (Panthera uncia) — a custom species for Duskward Studio, adapted from the MIT-licensed
// lion species of three.js Procedural Animals. Stocky high-altitude cat with a thick winter coat,
// rosettes, pale eyes, big paws and a long, heavy tail.
import { snowLeopardRig, HEAD_O } from './rig.js';
import { sculptLion as sculptCat, EYE } from './sculpt.js';
import { lionRegions as catRegions, EYE_CENTRES } from './regions.js';
import { lionCoat } from './coat.js';
import { motion } from './motion.js';
import { lionWhiskers } from './whiskers.js';

const EYE_LOOK = {
  pupil: 'round',
  lids: 'mammal',
  iris: { inner: [0.2, 0.27, 0.21], mid: [0.4, 0.5, 0.4], hi: [0.67, 0.76, 0.64], outer: [0.1, 0.14, 0.11] },
  sclera: { color: [0.22, 0.24, 0.22], visible: false },
  lidColor: [0.013, 0.012, 0.011],
  pupilSize: [0.16, 0.46],
};

export default {
  id: 'snowleopard',
  name: 'Snow leopard',
  latin: 'Panthera uncia',
  group: 'paws',
  plan: 'quadruped',
  covering: 'fur',
  variants: ['snow'],

  variation(R, o) {
    const g = () => R() + R() - 1;
    // A compact, stocky build: shorter legs, broader head, a very long thick tail.
    const size = 0.7 * (1 + 0.035 * g());
    const legs = 0.95 + 0.03 * g();
    const head = 1.05 * (1 + 0.025 * g());
    const prime = R();
    return {
      sex: 'female', age: 'adult', size, variant: 'snow', juv: 0, mane: 0, maneDark: 0,
      noseDark: Math.min(1, Math.max(0, 0.2 + 0.3 * prime)),
      legSpots: 1, spots: 1, thickFur: 1,
      coatWarmth: 0, coatLightness: 0.05 * g(),
      coatSeed: Math.floor(R() * 1e6),
      minThick: 0.005,
      warps: [
        { type: 'legs', k: legs, top: 0.55 },
        { type: 'length', k: 1 + 0.035 * g(), z0: -0.55, z1: 0.4 },
        { type: 'scaleAbout', c: HEAD_O, k: head, r0: 0.14, r1: 0.32 },
      ],
      earDark: 0.85 + 0.15 * R(),
      belly: 0.65 + 0.5 * R(),
    };
  },
  rig: () => snowLeopardRig(),
  sculpt: (m, rig, params) => sculptCat(m, rig, params),
  regions: catRegions,
  coat: lionCoat,
  eyeSpecs: (params) => [1, -1].map((side) => ({ side, spec: EYE, headOrigin: HEAD_O, bone: 'head', look: EYE_LOOK })),
  motion,
  surfaces: lionWhiskers,
  render: {
    markColor: [0.015, 0.013, 0.011],
    strandDensity: 880,
    finMinLen: 0.019,
    strandBlend: 0.35,
    clumpDensity: 0.8,
    leatherTint: 1,
  },
};
