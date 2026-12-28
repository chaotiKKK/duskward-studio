// Snow leopard skeleton in bind pose (metres). Adapted from the lion rig, with a longer, heavier tail.
import { buildRig } from '../../core/rig/rig.js';
import { quadrupedBones, quadrupedLimbs, tailChain } from '../../core/rig/quadruped.js';
import { WHISKER_BASE_F, WHISKER_TIP_F } from './whiskers.js';

export const TAIL_SEGS = 10;
export const SH = 1.07;
export const HEAD_O = [0, 0.95, 0.8];
export const HS = 1.11;
export const hl = (v) => [HEAD_O[0] + v[0] * HS, HEAD_O[1] + v[1] * HS, HEAD_O[2] + v[2] * HS];
export const FACE = { E: 0.112, X: 0.1, EY: 0.047, EZ: 0.05 };
export const fe = (X, Y, Z, hw = 1.12) => hl([X * FACE.X * hw, FACE.EY + Y * FACE.E, FACE.EZ + Z * FACE.E]);
export const toFace = (h) => [h[0] / FACE.X, (h[1] - FACE.EY) / FACE.E, (h[2] - FACE.EZ) / FACE.E];

export function lionJoints() {
  const J = {
    nose: fe(0, -1.0, 1.2),
    occiput: hl([0, 0.02, -0.135]),
    neckMid: [0, 0.949, 0.575],
    neckBase: [0, 0.915, 0.4],
    chestMid: [0, 0.895, 0.22],
    thoraxRear: [0, 0.915, -0.03],
    lumbarMid: [0, 0.925, -0.28],
    lumbosacral: [0, 0.915, -0.52],
    tailBase: [0, 0.915, -0.765],
    scapTopL: [0.065, 0.93, 0.29],
    shoulderL: [0.105, 0.7, 0.43],
    elbowL: [0.1, 0.46, 0.225],
    wristL: [0.08, 0.14, 0.27],
    mcpL: [0.078, 0.05, 0.315],
    ftoeL: [0.078, 0.024, 0.39],
    hipL: [0.09, 0.8, -0.6],
    kneeL: [0.11, 0.46, -0.45],
    hockL: [0.09, 0.215, -0.66],
    mtpL: [0.086, 0.05, -0.62],
    htoeL: [0.086, 0.024, -0.548],
    jawHinge: hl([0, -0.062, -0.04]),
    jawTip: fe(0, -1.42, 0.78),
    earBaseL: hl([0.106, 0.1, -0.068]),
    earTipL: hl([0.154, 0.178, -0.095]),
    whiskerBaseL: fe(...WHISKER_BASE_F),
    whiskerTipL: fe(...WHISKER_TIP_F),
    lipBaseL: fe(0.42, -1.4, 0.3),
    lipTipL: fe(0.52, -1.4, -0.1),
  };
  // Longer tail (about 1.05 m at the reference size) — snow leopards carry a tail nearly as long as
  // their body. It hangs behind the hind legs in the bind pose.
  tailChain(
    J, 'tailBase',
    [-18, -30, -41, -50, -56, -60, -62, -61, -57, -50],
    [0.112, 0.112, 0.111, 0.11, 0.108, 0.106, 0.104, 0.102, 0.1, 0.098],
  );
  return J;
}

export { lionJoints as snowLeopardJoints };

export function snowLeopardRig() {
  const J = lionJoints();
  return buildRig({
    joints: J,
    unit: SH / 0.76,
    headOrigin: HEAD_O,
    bones: quadrupedBones({
      tailSegs: TAIL_SEGS, ears: true, jaw: true,
      extra: [
        ['whisker{S}', 'whiskerBase{S}', 'whiskerTip{S}', 'head', { region: 'head', group: 'whisk{S}' }],
        ['lip{S}', 'lipBase{S}', 'lipTip{S}', 'head', { region: 'head', group: 'lip{S}' }],
      ],
    }),
    axial: {
      points: ['nose', 'occiput', 'neckMid', 'neckBase', 'chestMid', 'thoraxRear', 'lumbarMid', 'lumbosacral', 'tailBase', ...Array.from({ length: TAIL_SEGS }, (_, i) => 'tail' + (i + 1))],
      bones: ['head', 'neck2', 'neck1', 'chest', 'spine3', 'spine2', 'spine1', 'pelvis', ...Array.from({ length: TAIL_SEGS }, (_, i) => 'tail' + i)],
      blend: { 1: [-0.09, 0.2, 2.6] },
      bodyTail: 0,
    },
    limbs: quadrupedLimbs({
      front: { tCore: 0.55, aCore: 0.05, aBody: -0.12, midX: 0.0 },
      hind: { tCore: 0.52, aCore: 0.035, aBody: -0.11, midX: 0.008 },
    }),
    appendages: [
      { group: 'earL', bone: 'earL', blend: [-0.008, 0.022] },
      { group: 'earR', bone: 'earR', blend: [-0.008, 0.022] },
      { group: 'lipL', bone: 'lipL', blend: [-0.0213, -0.0043] },
      { group: 'lipR', bone: 'lipR', blend: [-0.0213, -0.0043] },
    ],
    webTags: ['flankfold', 'thighfront', 'scapmuscle', 'elbowtuft'],
  });
}
