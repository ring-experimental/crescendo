/**
 * 세계의 배치. 좌표는 m, +x 동쪽, +z 남쪽, y=0이 호수면.
 * 굽기 도구(tools/world/bake-terrain.ts)와 게임이 함께 읽는다.
 */
export const WORLD = { size: 1638.4, half: 819.2, n: 1025, cell: 1.6, hMin: -24, hMax: 600 };

/** 호수를 이루는 타원들: 중심 x, z, 반지름 x, z */
export const LAKE = [
  [-50, -10, 215, 170], [95, 95, 160, 118], [95, -130, 135, 112], [-215, 105, 105, 78],
];
export const ISLAND = { x: 10, z: 12, r: 40, y: 4.2 };

/** 도시: 호숫가에서 동쪽으로 오르는 다섯 단 */
export const TOWN = {
  x0: 246, x1: 486, z0: -78, z1: 206, cz: 62,
  /** 단마다 서쪽 끝 x, 동쪽 끝 x, 높이 */
  tiers: [[246, 292, 2.4], [297, 340, 11], [345, 388, 20], [393, 436, 30], [441, 484, 41]] as [number, number, number][],
};
export const CASTLE = { x: 332, z: -345, rx: 74, rz: 58, y: 94 };
export const GLACIER = { x: -70, z: -570, rx: 190, rz: 92, y: 150 };
export const OBSERVATORY = { x: 78, z: -596, y: 172 };
export const VALKYRIE = { x: -150, z: -580, r: 34, y: 152 };
export const TROLL = { x: -612, z: -70, r: 34, y: 46 };
export const LOOKOUT = { x: -468, z: 176, y: 44 };
export const WINDMILL = { x: -128, z: 396, y: 36 };
export const START = { x: -26, z: 540, y: 21, yaw: Math.PI };
/** 검은 백조의 무대: 도시 북쪽, 성 아래의 얕은 물 */
export const ODILE = { x: 205, z: -78, r: 32 };

/** 협곡의 물길: x, z, 바닥 높이 */
export const RAVINE = [[-424, -330, 40], [-392, -210, 20], [-404, -90, 9], [-372, 20, 3], [-306, 92, -2]];
/** 초원에 솟은 바위 언덕: x, z, 반지름, 높이 */
export const MESAS = [[128, 418, 19, 27], [-318, 402, 24, 31], [196, 520, 26, 38], [-560, 250, 24, 62]];
export const RIVER = [[-196, 168, -2.5], [-236, 262, -2.2], [-214, 352, -2.2], [-262, 470, -2.4], [-300, 600, -2.6], [-286, 819, -3]];

/** 초원 길이 물을 건너 남문으로 드는 돌다리: 길 쪽 머리, 문 쪽 머리, 폭. 땅은 길 쪽 머리까지 돋운다 */
export const GATE_BRIDGE: { a: [number, number, number]; b: [number, number, number]; w: number } = { a: [220, 3.35, 216.5], b: [246, 2.46, 193.5], w: 6.4 };
/** 성으로 가는 길이 나서는 북문 */
export const NORTH_GATE = { x: 418, z: TOWN.z0, y: TOWN.tiers[3][2] };

/** 협곡 흔들다리의 두 끝 (x, z). 협곡길이 이 위를 지난다 */
export const SWING = [[-415, -60.33], [-381.6, -63.6]];

/** 길: 폭과 지나는 점 (x, z). 높이는 땅을 따라 매끈하게 */
export const ROADS: { id: string; w: number; pts: number[][] }[] = [
  { id: 'meadow', w: 3.2, pts: [[-26, 552], [-40, 500], [-78, 446], [-70, 386], [-10, 336], [70, 300], [150, 262], [222, 214], [262, 180]] },
  { id: 'mill', w: 2.2, pts: [[-78, 446], [-104, 424], [-122, 408]] },
  { id: 'west', w: 2.8, pts: [[-70, 386], [-140, 356], [-214, 348], [-296, 300], [-360, 236], [-424, 196], [-452, 178]] },
  { id: 'forest', w: 2.4, pts: [[-424, 196], [-470, 110], [-452, 20], [-430, -56], [-486, -72], [-548, -70], [-590, -70]] },
  { id: 'ravine', w: 2.4, pts: [[-430, -56], [SWING[0][0] - 1.5, SWING[0][1] + 0.15], [SWING[1][0] + 1.5, SWING[1][1] - 0.15], [-365.5, -69.3], [-318, -120], [-262, -196], [-250, -268], [-296, -330], [-250, -390], [-316, -436], [-270, -492], [-214, -540], [-160, -572]] },
  { id: 'north', w: 2.6, pts: [[-262, -196], [-150, -232], [-40, -262], [60, -290], [130, -300]] },
  { id: 'glacier', w: 2.4, pts: [[-160, -572], [-80, -588], [10, -584], [66, -590]] },
  { id: 'castle', w: 3.6, pts: [[414, -72], [446, -120], [486, -186], [500, -262], [474, -322], [430, -344], [402, -345]] },
];

/** 평평하게 다지는 자리: x, z, 안쪽 반지름, 바깥 반지름, 높이 */
export const PADS: [number, number, number, number, number][] = [
  [START.x, START.z, 9, 30, START.y], [WINDMILL.x, WINDMILL.z, 13, 38, WINDMILL.y], [LOOKOUT.x, LOOKOUT.z, 12, 34, LOOKOUT.y],
  [TROLL.x, TROLL.z, TROLL.r, TROLL.r + 16, TROLL.y], [VALKYRIE.x, VALKYRIE.z, VALKYRIE.r, VALKYRIE.r + 22, VALKYRIE.y],
  [OBSERVATORY.x, OBSERVATORY.z, 20, 52, OBSERVATORY.y], [-430, -60, 9, 24, 46],
];

/** 침묵에서 되찾는 땅 */
export type RegionId = 'meadow' | 'town' | 'lake' | 'forest' | 'glacier' | 'castle';
export const REGIONS: Record<RegionId, { name: string; sub: string; x: number; z: number; r: number }> = {
  meadow: { name: '꽃의 초원', sub: 'Blumenwiese', x: -40, z: 440, r: 300 },
  town: { name: '호반 도시 젤론도', sub: 'Seelondo', x: 372, z: 62, r: 250 },
  lake: { name: '소리의 호수', sub: 'Klangsee', x: 0, z: 0, r: 230 },
  forest: { name: '가문비 숲', sub: 'Fichtenwald', x: -500, z: 40, r: 300 },
  glacier: { name: '빙하 고원', sub: 'Gletscher', x: -70, z: -540, r: 330 },
  castle: { name: '백조의 성', sub: 'Schwanenburg', x: 360, z: -350, r: 230 },
};

/** 전망대: 소리굽쇠의 자리와 조율로 되찾는 반지름. y는 건물을 지을 때 정해진다 */
export type TowerId = 'mill' | 'belfry' | 'townhall' | 'lookout' | 'observatory' | 'pavilion' | 'keep' | 'aqueduct';
export const TOWERS: Record<TowerId, { name: string; x: number; z: number; r: number; region: RegionId }> = {
  mill: { name: '풍차', x: WINDMILL.x, z: WINDMILL.z, r: 330, region: 'meadow' },
  aqueduct: { name: '수도교 망루', x: 236, z: 330, r: 230, region: 'meadow' },
  belfry: { name: '대성당 종탑', x: 372, z: 62, r: 260, region: 'town' },
  townhall: { name: '시청 시계탑', x: 267, z: 35.6, r: 170, region: 'town' },
  lookout: { name: '숲의 망루', x: LOOKOUT.x, z: LOOKOUT.z, r: 330, region: 'forest' },
  observatory: { name: '빙하 천문대', x: OBSERVATORY.x, z: OBSERVATORY.z, r: 360, region: 'glacier' },
  pavilion: { name: '호수 음악당', x: ISLAND.x, z: ISLAND.z, r: 260, region: 'lake' },
  keep: { name: '성의 주탑', x: 318, z: -376, r: 280, region: 'castle' },
};
