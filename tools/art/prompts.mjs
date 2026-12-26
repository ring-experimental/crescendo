/** Gemini에 넣는 프롬프트. id가 art-src의 파일 이름이 된다. ratio는 Gemini 화면에서 고르는 비율, ref는 함께 첨부할 원화 */
const OIL = 'Visible confident impasto brush strokes, thick oil paint, rich but harmonious color, in the spirit of 19th-century Romantic landscape painting (Caspar David Friedrich, Albert Bierstadt).';
const NEG = 'No text, no letters, no numbers, no logo, no border, no frame, no watermark.';
const SKY = `Create one image, wide landscape, 16:9 aspect ratio.

A painted sky, used as the sky dome of a video game. ${OIL} Sky and clouds ONLY, filling the whole image from edge to edge. The very bottom edge is the horizon haze. No sun disc, no moon disc, no mountains, no ground, no trees, no birds, no buildings. The brightness at the left edge and at the right edge is similar.`;
const TILE = `Create one image, square 1:1 aspect ratio.

A seamless, tileable, hand-painted game texture seen perfectly flat, orthographic, no perspective. The left edge continues into the right edge and the top edge continues into the bottom edge. Even flat lighting, no cast shadows, no vignette, uniform detail everywhere, no focal point. Soft painterly oil brushwork with medium contrast.`;
const BLACK = 'Centered on a pure solid black background (#000000), with comfortable margins on every side.';

/** 주인공 원화 (캐릭터 세션이 만든다) */
const HERO = 'D:/fable-effect/classic-world/characters/art-src/hero_turn_v1.png';
/** 캐릭터 세션이 그린 인물 원화 */
const CAST = (id) => `D:/fable-effect/classic-world/characters/art-src/${id}_turn.png`;

export const PROMPTS = [
  // ── 하늘 ──
  { id: 'sky_day', ratio: '16:9', p: `${SKY}\n\nTime: a clear summer late morning in the Alps. Deep cerulean blue at the top melting into pale warm cream near the horizon. A few majestic towering cumulus clouds with warm ivory light sides and soft lavender-blue shadow sides, plus thin high wisps. Airy, hopeful, luminous.\n\n${NEG}` },
  { id: 'sky_golden', ratio: '16:9', p: `${SKY}\n\nTime: golden hour. Muted teal-blue at the top, melting through peach and apricot into glowing amber gold near the horizon. Long layered clouds with burning gold and rose edges and violet-grey bellies. Warm, nostalgic, glorious.\n\n${NEG}` },
  { id: 'sky_night', ratio: '16:9', p: `${SKY}\n\nTime: a clear alpine night. Deep indigo and Prussian blue, a soft diagonal Milky Way, many small painted stars of different sizes, thin silver-blue moonlit clouds low near the horizon, a faint teal glow at the horizon. Quiet, magical.\n\n${NEG}` },
  { id: 'sky_silence', ratio: '16:9', p: `${SKY}\n\nMood: a brooding, silent, overcast sky. Heavy rolling clouds in pewter grey, slate and desaturated violet, with a few pale cold openings near the horizon. Ominous, still, dramatic, almost monochrome.\n\n${NEG}` },
  // ── 먼 산 (자홍색을 빼고 쓴다) ──
  { id: 'peaks_a', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

A long continuous panorama strip of distant snow-capped Alpine peaks for a video game backdrop. ${OIL} Jagged grey-violet rock faces, bright snowfields catching warm light from the left, cool blue shadows, darker pine-covered foothills along the bottom. The mountain range spans the entire width; the skyline height varies naturally and stays between one third and two thirds of the image height. Everything ABOVE the skyline is one perfectly flat, solid, pure magenta color (#FF00FF) for chroma keying: no clouds, no gradient, no haze, no texture in the magenta. Crisp clean skyline edge.

${NEG}` },
  { id: 'peaks_b', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

A long continuous panorama strip of distant Alpine mountains for a video game backdrop, different from the usual Matterhorn shape: broad glaciers, twin summits, long rocky ridges. ${OIL} Bright snow catching warm light from the left, cool blue-violet shadows, dark pine foothills along the bottom. The range spans the entire width; the skyline stays between one third and two thirds of the image height. Everything ABOVE the skyline is one perfectly flat, solid, pure magenta color (#FF00FF) for chroma keying: no clouds, no gradient, no haze, no texture in the magenta. Crisp clean skyline edge.

${NEG}` },
  // ── 땅과 벽 ──
  { id: 'tex_grass', ratio: '1:1', p: `${TILE}\n\nSUBJECT: lush alpine meadow ground seen from directly above: short grass painted with small overlapping strokes of fresh green, olive and a little warm yellow-green, a few tiny darker gaps. No flowers, no stones, no paths.\n\n${NEG}` },
  { id: 'tex_forest', ratio: '1:1', p: `${TILE}\n\nSUBJECT: spruce forest floor seen from directly above: deep green moss, brown fallen needles, small twigs, dark humus, painted with short strokes. Muted dark greens and warm browns.\n\n${NEG}` },
  { id: 'tex_dirt', ratio: '1:1', p: `${TILE}\n\nSUBJECT: a trodden country path seen from directly above: warm beige-brown packed earth with small embedded pebbles and faint footprints-like dents, painted with broad soft strokes.\n\n${NEG}` },
  { id: 'tex_rock', ratio: '1:1', p: `${TILE}\n\nSUBJECT: a vertical alpine limestone cliff face seen straight on: layered horizontal ledges and vertical cracks, warm light grey planes with cool violet-grey shadows in the cracks, painted with a palette knife. No plants, no snow.\n\n${NEG}` },
  { id: 'tex_snow', ratio: '1:1', p: `${TILE}\n\nSUBJECT: wind-sculpted snow surface seen from directly above: soft creamy white with pale blue and faint lilac ripples, broad smooth strokes, low contrast.\n\n${NEG}` },
  { id: 'tex_shore', ratio: '1:1', p: `${TILE}\n\nSUBJECT: a lake shore of small rounded river pebbles and coarse sand seen from directly above: warm grey, ochre, a few bluish stones, painted with small dabs.\n\n${NEG}` },
  { id: 'tex_cobble', ratio: '1:1', p: `${TILE}\n\nSUBJECT: old European town cobblestone paving seen from directly above: irregular rounded stones in warm grey and faint rose-beige with darker mossy joints, about fourteen stones across the image.\n\n${NEG}` },
  { id: 'tex_ashlar', ratio: '1:1', p: `${TILE}\n\nSUBJECT: a pale cream-white castle wall seen straight on: neat rows of large rectangular limestone blocks with thin soft joints, slight color variation between blocks, a few weathered stains. About five rows of blocks from top to bottom.\n\n${NEG}` },
  { id: 'tex_slate', ratio: '1:1', p: `${TILE}\n\nSUBJECT: a slate roof seen straight on: neat overlapping rows of small rounded slate tiles in blue-grey with hints of teal and violet. About twelve rows from top to bottom.\n\n${NEG}` },
  { id: 'tex_strokes', ratio: '1:1', p: `Create one image, square 1:1 aspect ratio.

A grayscale height map of thick oil paint: the whole square is covered evenly with short, overlapping, curved bristle-brush strokes in many directions, showing fine bristle ridges and raised stroke edges. Neutral mid-grey base, lighter ridges, darker grooves. Flat, uniform coverage from edge to edge, no focal point, no color, no vignette, tileable.

${NEG}` },
  // ── 장식 ──
  { id: 'dec_rose', ratio: '1:1', p: `Create one image, square 1:1 aspect ratio.

A round gothic cathedral rose window seen perfectly straight on, flat, symmetrical: stained glass in ruby, sapphire, emerald and gold, glowing as if lit from behind, dark lead lines and pale stone tracery. In the central medallion a golden lyre; the petals around it hold simple instrument shapes: violin, horn, flute, harp. The circle touches close to all four edges. ${BLACK}

${NEG}` },
  { id: 'dec_clock', ratio: '1:1', p: `Create one image, square 1:1 aspect ratio.

An ornate medieval astronomical tower clock face seen perfectly straight on, flat, circular, symmetrical. Midnight-blue enamel disc with gilded rays, a ring of twelve gold Roman numerals (I to XII) in the correct order, an outer gold rim with tiny musical notes. NO clock hands at all. The circle touches close to all four edges. ${BLACK}

No other text, no logo, no watermark.` },
  { id: 'dec_mosaic', ratio: '1:1', p: `Create one image, square 1:1 aspect ratio.

A circular inlaid stone floor mosaic seen from directly above, perfectly flat and symmetrical: cream, terracotta, slate-blue and gold stones. In the center a large golden treble clef inside a sun with many rays; around it a ring made of five thin parallel lines like a music staff with simple note shapes; an outer braided border. The circle touches close to all four edges. ${BLACK}

${NEG}` },
  { id: 'dec_banners', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

Four long vertical heraldic cloth banners side by side, evenly spaced, seen perfectly straight on, flat, same size, each with a swallow-tail bottom end. 1: deep crimson with a golden lyre. 2: royal blue with a white swan. 3: forest green with a silver mountain and a crown. 4: ivory with a golden sun and a treble clef. Rich woven cloth painted in oil, gold fringe. The banners are fully inside the image with clear gaps between them. Pure solid black background (#000000).

${NEG}` },
  { id: 'dec_posters', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

Four vintage 19th-century concert posters side by side, evenly spaced, seen perfectly straight on, same size, each a vertical 2:3 rectangle of aged paper. Painted lithograph style, no lettering at all, only pictures and ornamental frames: 1: a ballerina as a white swan on a moonlit lake. 2: a mountain king on a rock throne with little trolls. 3: a winged valkyrie on a snowy peak. 4: a golden grand piano under a starry sky. Pure solid black background (#000000) between the posters.

${NEG}` },
  // ── 화면 ──
  { id: 'ui_logo', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

An elegant video game title logo. The single word "CRESCENDO" in large refined classical serif capitals, engraved gold with fine highlights, perfectly spelled C-R-E-S-C-E-N-D-O. Under the word a long thin golden crescendo hairpin sign (two lines opening from a point on the left to wide on the right). Above the word a small delicate ornament made of a conductor's baton crossed with a sprig of edelweiss. ${BLACK} No other text, no border, no watermark.` },
  { id: 'ui_paper', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

A blank sheet of antique handmade paper, warm ivory, seen perfectly flat from above, filling the entire image. Subtle fibers, soft watercolor stains toward the edges, faint embossed laurel ornament in the corners, very low contrast in the center so that text can be placed on it.

${NEG}` },
  { id: 'ui_icons_a', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

A sheet of eight separate game icons arranged in a perfect grid, 4 columns and 2 rows, evenly spaced, all the same size. Painted in gold and ivory oil paint with a few accents, simple bold readable silhouettes. Top row: violin; flute; french horn; timpani drum. Bottom row: harp; trumpet; cello; grand piano. Pure solid black background (#000000), no boxes, no frames, no lines between the icons.

${NEG}` },
  { id: 'ui_icons_b', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio.

A sheet of eight separate game icons arranged in a perfect grid, 4 columns and 2 rows, evenly spaced, all the same size. Painted in gold and ivory oil paint with a few crimson accents, simple bold readable silhouettes. Top row: a rapier shaped like a conductor's baton with a glowing slash arc; a shield made of a treble clef deflecting a spark; three flying eighth notes with trails; a diving figure plunging downward with a coat flying up. Bottom row: a paraglider made of a sheet of music; a heart with a tiny music staff across it; a golden tuning fork radiating rings; a rolled musical score tied with a red ribbon. Pure solid black background (#000000), no boxes, no frames, no lines between the icons.

${NEG}` },
  // ── 타이틀과 이야기 그림 (캐릭터 세션의 주인공 원화를 참조로 붙인다) ──
  { id: 'key_title', ratio: '16:9', ref: [HERO], p: `Create one image, wide landscape, 16:9 aspect ratio. Title key art for a romantic fantasy adventure game set in a 19th-century alpine lake country.

The attached sheet shows the hero: keep his design exactly (silver-grey hair, midnight-navy swallowtail coat with two long tails, very long deep crimson scarf, brown boots). ONE single hero in the picture, not a model sheet.

SCENE: seen from behind and slightly below, the hero stands balanced on a stone gargoyle at the top of a gothic cathedral spire, his scarf and coat tails streaming in the wind, his right arm raised, pointing a slender glowing golden conductor's baton at the sky. He stands in the RIGHT third of the picture. Far below: an alpine lake town with steep red tiled roofs, a wide turquoise lake with a small round island that carries a white domed music pavilion, and huge snow-capped mountains.

THE BIG IDEA: the world is half silent and half restored. Everything on the LEFT side of the picture is an unfinished ink-and-pencil sketch on cream paper with no color; from the tip of the baton a sweeping wave of ribbons shaped like musical staff lines floods across the picture and turns the sketch into a glowing full-color oil painting on the RIGHT side. The border between sketch and painting is ragged brush strokes. ${OIL}

The upper LEFT area is calm empty paper so that a logo can be placed there.

${NEG}` },
  { id: 'still_premiere', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio. Story illustration for a game. ${OIL}

SCENE: a summer night in the 19th century, an open-air concert in a white, round, domed music pavilion on a small island in a wide alpine lake. A full orchestra in evening dress plays under warm golden lights; dozens of rowing boats with lanterns and listeners float around the island; the town with its cathedral glitters on the far shore; snowy mountains and a starry sky. The music is visible as soft ribbons of golden light with tiny notes that rise from the pavilion into the sky. Festive, tender, breathtaking.

${NEG}` },
  { id: 'still_silence', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio. Dramatic story illustration for a game. ${OIL}

SCENE: the same summer-night concert on the lake island at the moment of catastrophe. Above the white domed music pavilion rises a gigantic faceless conductor made of black smoke and spilled ink, wearing a tailcoat of torn sheet music; it closes its raised hand into a fist, the gesture that ends all music. Golden ribbons of light and notes are sucked out of the instruments into the fist. From the pavilion outwards all color drains away: the water, the boats and the mountains on the outer thirds of the picture have already turned into an unfinished pencil sketch on cream paper. Musicians freeze. Awe and dread, no gore.

${NEG}` },
  { id: 'tex_cliff', ratio: '1:1', p: `${TILE}

SUBJECT: natural alpine limestone cliff rock, seen straight on. Tall irregular vertical slabs and buttresses split by long, winding, mostly VERTICAL and diagonal fissures; broad angular facets chiselled by frost, a few small overhangs, large calm planes between the cracks. Warm light grey and pale ochre planes, cool violet-grey shadows inside the fissures, painted with a palette knife. It must look like wild natural rock: absolutely NO bricks, NO stacked blocks, NO horizontal courses, NO masonry, NO separate stones, no plants, no snow.

${NEG}` },
  { id: 'ui_map', ratio: '1:1', p: `Create one image, square 1:1 aspect ratio.

An antique hand-painted 19th-century map sheet seen perfectly flat and straight on, used as an EMPTY frame for a game map. Warm cream parchment. Along the four edges runs an elegant ornamental border about one tenth of the image wide: engraved ink linework and muted watercolor with laurel, edelweiss, violins, horns, harps and flowing five-line staves in the corners, a thin double ruled line on the inside. The whole square area inside the border is completely EMPTY clean parchment: no map, no lines, no drawing, no compass there.

${NEG}` },
  { id: 'still_wake', ratio: '16:9', ref: [HERO], p: `Create one image, wide landscape, 16:9 aspect ratio. Story illustration for a game.

The attached sheet shows the hero: keep his design exactly (silver-grey hair, midnight-navy swallowtail coat with two long tails, very long deep crimson scarf, brown boots). ONE single hero in the picture, not a model sheet.

SCENE: a silent dawn. The hero kneels on one knee in a hilltop meadow and lifts a large glowing golden tuning fork out of the grass with both hands. The WHOLE world around him is colorless: an unfinished ink-and-pencil sketch on cream paper: grass, a windmill, a lake with a small island, mountains. Only the hero, the golden tuning fork and one small circle of grass and wild flowers around his knee are painted in full color, as an oil painting with visible brush strokes. Quiet, hopeful.

${NEG}` },
  { id: 'still_fate', ratio: '16:9', ref: [HERO], p: `Create one image, wide landscape, 16:9 aspect ratio. Dramatic story illustration for a game. ${OIL}

The attached sheet shows the hero: keep his design exactly (silver-grey hair, midnight-navy swallowtail coat, very long deep crimson scarf, brown boots). ONE single hero in the picture, not a model sheet.

SCENE: the throne hall at the top of an alpine castle in a storm. The hero, small, seen from behind, stands with his slender golden baton-rapier lowered in front of a towering faceless black conductor made of smoke, spilled ink and torn sheet music, who raises a long black baton. Lightning shines through tall gothic windows, sheets of music fly through the air, four burning red-gold notes hang between them: three small ones and one large one. Strong contrast of deep blue-black and ember gold.

${NEG}` },
  { id: 'still_joy', ratio: '16:9', ref: [HERO], p: `Create one image, wide landscape, 16:9 aspect ratio. Final story illustration for a game: triumph and joy. ${OIL}

The attached sheet shows the hero: keep his design exactly (silver-grey hair, midnight-navy swallowtail coat with two long tails, very long deep crimson scarf, brown boots). ONE single hero in the picture, not a model sheet.

SCENE: golden sunset over a wide alpine lake. In front of a white round domed music pavilion on a small island the hero conducts, seen from the side, arms wide open, eyes closed, smiling. Around him play a full orchestra and a choir of village people of all ages; countless boats with cheering people; white swans take off from the water; ribbons of golden light with tiny notes flow over the lake to a red-roofed town and up to shining snow peaks. Overwhelming warmth and color.

${NEG}` },
  { id: 'still_earth', ratio: '16:9', ref: [CAST('boss_troll')], p: `Create one image, wide landscape, 16:9 aspect ratio. Story illustration for a game. ${OIL}

The attached sheet shows the Mountain King, a giant troll, in his CURSED dark violet form. Keep his silhouette and design (crown of twisted roots, broad round belly, fur mantle, hide kilt, horn at his belt) but paint him AWAKENED and healed: warm earthy brown skin, moss, ferns and tiny flowers on his shoulders, amber eyes, a kind old face. ONE single giant in the picture, not a model sheet, no weapon.

SCENE: early morning in a deep alpine spruce forest with golden shafts of light and mist. The giant sits on a mossy boulder in a clearing and gently taps the ground with one foot; around the foot the forest floor blooms in rings of wild flowers. Deer, foxes, a bear cub and birds gather around him without fear. Ribbons of golden light with tiny notes drift between the trees. At the far RIGHT edge of the picture the forest is still an unfinished pencil sketch on cream paper and the color is just flowing into it. Tender, deep, peaceful.

${NEG}` },
  { id: 'still_water', ratio: '16:9', ref: [CAST('boss_odile')], p: `Create one image, wide landscape, 16:9 aspect ratio. Story illustration for a game. ${OIL}

The attached sheet shows Odile, the black swan dancer, in her CURSED form. Keep her design (small crown, dark hair in a bun, long-sleeved ballet dress with a wide feathered tutu, large swan wings on her back) but paint her AWAKENED and healed: dress, tutu and wings have turned pure WHITE with a little gold, the mask is gone, a calm happy face with closed eyes. ONE single dancer in the picture, not a model sheet.

SCENE: dawn on a still alpine lake. Seen from some distance she dances on the surface of the water, on the tip of one foot, arms raised; from her foot circles of living color, turquoise, rose and gold, spread over the lake. White swans glide around her and take off. The last black feathers dissolve into golden notes in the air. In the background a lakeside town with red roofs and a cathedral tower, misty blue mountains. At the far LEFT edge of the picture the lake is still an unfinished pencil sketch on cream paper and the color is just flowing into it. Lyrical, weightless.

${NEG}` },
  { id: 'still_sky', ratio: '16:9', ref: [CAST('boss_valkyrie')], p: `Create one image, wide landscape, 16:9 aspect ratio. Story illustration for a game. ${OIL}

The attached sheet shows the Valkyrie of the glacier in her CURSED form. Keep her design (winged helmet, full plate armor, long skirt, very large feathered wings, long spear) but paint her AWAKENED and healed: bright silver and gold armor, white wings glowing in the sun, deep sky-blue skirt, a noble serene face. ONE single valkyrie in the picture, not a model sheet.

SCENE: high above a blue glacier and jagged snow peaks at sunrise. She rises through a gap in heavy storm clouds and lifts her spear to the sky in salute; the clouds break open, broad beams of gold light fall on the ice, and a flock of white birds follows her. Long ribbons of northern light curve through the sky like flowing five-line staves with tiny golden notes. Far below on a ridge stands a small round observatory with a dome. In the LOWER RIGHT corner the glacier is still an unfinished pencil sketch on cream paper and the color is just flowing into it. Vast, triumphant, breathtaking height.

${NEG}` },
  { id: 'ui_views', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio. A sheet of EIGHT small separate oil paintings arranged in a perfectly regular grid, 4 columns and 2 rows, all exactly the same size (each almost square), separated by even plain cream-colored gaps of equal width. ${OIL} 19th-century alpine lake country, no people.

Row 1: (1) an old white windmill with a red cap on a hill of wild flowers in morning light; (2) a tall ruined stone aqueduct striding over a green meadow, with a small round watch turret at its broken end; (3) a tall gothic cathedral bell tower rising above the red roofs of a lakeside town; (4) a town hall with a square clock tower on a harbor quay with moored rowing boats.
Row 2: (5) a high wooden lookout platform built around giant spruce trees in a deep misty forest; (6) a small round observatory with a dome on a snowy peak under a sky full of stars; (7) a white round domed music pavilion with columns on a tiny island in the middle of a calm lake at sunset; (8) the highest pointed tower of a romantic white alpine castle on a cliff under storm clouds.

${NEG}` },
  { id: 'ui_works_a', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio. A sheet of SIX small separate oil paintings arranged in a perfectly regular grid, 3 columns and 2 rows, all exactly the same size (each 3:2 landscape), separated by even plain cream-colored gaps. ${OIL} No people's faces in close-up.

Row 1: (1) sunrise over a misty fjord lake with a lone shepherd's flute lying on a rock; (2) a waltzing couple in 19th-century evening dress seen from afar on a terrace above a blue river; (3) one white swan gliding on a dark lake in evening light.
Row 2: (4) a moonlit clearing in a pine forest with fireflies; (5) a lonely cabin with one warm window under a glowing glacier at dusk; (6) a full moon over a calm lake with one empty rowing boat.

${NEG}` },
  { id: 'ui_works_b', ratio: '16:9', p: `Create one image, wide landscape, 16:9 aspect ratio. A sheet of SIX small separate oil paintings arranged in a perfectly regular grid, 3 columns and 2 rows, all exactly the same size (each 3:2 landscape), separated by even plain cream-colored gaps. ${OIL} No people's faces in close-up.

Row 1: (1) a black swan spreading its wings on a stormy moonlit lake; (2) a torch-lit cave hall with a giant stone throne and dancing goblin shadows; (3) winged horses and riders galloping through storm clouds above snow peaks.
Row 2: (4) lightning striking a huge closed iron door; (5) golden sun rays bursting over a crowd with raised arms on a mountain meadow; (6) a herd of wild horses galloping across an alpine meadow at dawn.

${NEG}` },
];
