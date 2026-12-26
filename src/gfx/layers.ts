/** 질감 배열의 층. 번호는 배열의 순서이고, 키트 부품의 정점에 이 번호가 적힌다 */
export type Layer = { id: string; src: string; mat: RegExp; cut?: boolean };
/** 건물·소품·바위 (불투명) */
export const KIT_LAYERS: Layer[] = [
  { id: 'wood', src: 'T_WoodTrim_BaseColor.png', mat: /^MI_WoodTrim/ },
  { id: 'rocktrim', src: 'T_RockTrim_BaseColor.png', mat: /^MI_RockTrim/ },
  { id: 'plaster', src: 'T_Plaster_BaseColor.png', mat: /^MI_Plaster/ },
  { id: 'uneven', src: 'T_UnevenBrick_BaseColor.png', mat: /^MI_UnevenBrick/ },
  { id: 'brick', src: 'T_Brick_BaseColor.png', mat: /^MI_Brick/ },
  { id: 'redbrick', src: 'T_RedBrick_BaseColor.png', mat: /^MI_RedBrick/ },
  { id: 'tiles', src: 'T_RoundTiles_BaseColor.png', mat: /^MI_RoundTiles/ },
  { id: 'ornament', src: 'T_MetalOrnaments_BaseColor.png', mat: /^MI_MetalOrnaments/ },
  { id: 'metal', src: 'T_Trim_Metal_BaseColor.png', mat: /^MI_Trim_Metal/ },
  { id: 'furniture', src: 'T_Trim_Furniture_BaseColor.png', mat: /^MI_Trim_Furniture/ },
  { id: 'props', src: 'T_Trim_Props_BaseColor.png', mat: /^MI_Trim_Props/ },
  { id: 'cloth', src: 'T_Trim_Cloth_BaseColor.png', mat: /^MI_(Trim_Cloth|Banner)/ },
  { id: 'rocks', src: 'Rocks_Diffuse.png', mat: /^Rocks/ },
  { id: 'pathrocks', src: 'PathRocks_Diffuse.png', mat: /^PathRocks/ },
  { id: 'ashlar', src: 'tex_ashlar.png', mat: /^@ashlar/ },
  { id: 'slate', src: 'tex_slate.png', mat: /^@slate/ },
  { id: 'cobble', src: 'tex_cobble.png', mat: /^@cobble/ },
  { id: 'rockwall', src: 'tex_cliff.png', mat: /^@rock/ },
  { id: 'glass', src: 'T_Plaster_BaseColor.png', mat: /^MI_WindowGlass/ },
  { id: 'straw', src: 'tex_dirt.png', mat: /^@straw/ },
];
/** 잎·풀·나무껍질 (구멍 뚫린 그림) */
export const LEAF_LAYERS: Layer[] = [
  { id: 'bark', src: 'Bark_NormalTree.png', mat: /^Bark_NormalTree/, cut: true },
  { id: 'bark_twist', src: 'Bark_TwistedTree.png', mat: /^Bark_TwistedTree/, cut: true },
  { id: 'bark_dead', src: 'Bark_DeadTree.png', mat: /^Bark_DeadTree/, cut: true },
  { id: 'leaf', src: 'Leaves_NormalTree.png', mat: /^Leaves_NormalTree/, cut: true },
  { id: 'leaf_twist', src: 'Leaves_TwistedTree.png', mat: /^Leaves_TwistedTree/, cut: true },
  { id: 'leaf_pine', src: 'Leaf_Pine.png', mat: /^Leaves_Pine/, cut: true },
  { id: 'plants', src: 'Leaves.png', mat: /^Leaves$/, cut: true },
  { id: 'flowers', src: 'Flowers.png', mat: /^Flowers/, cut: true },
  { id: 'mushroom', src: 'Mushrooms.png', mat: /^Mushrooms/, cut: true },
  { id: 'vine', src: 'T_VineLeaf_png.png', mat: /^MI_Vine/, cut: true },
  { id: 'grass', src: 'Grass.png', mat: /^Grass/, cut: true },
];
export const KIT = Object.fromEntries(KIT_LAYERS.map((l, i) => [l.id, i])) as Record<string, number>;
export const LEAF = Object.fromEntries(LEAF_LAYERS.map((l, i) => [l.id, i])) as Record<string, number>;
