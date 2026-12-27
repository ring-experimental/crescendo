# 원화 프롬프트

원화는 모두 웹의 Gemini 이미지 생성으로 만들었다(AI 생성 그림). 프롬프트의 원본은 `prompts/`에 있고, 이 문서는 `node tools/prompts-md.mjs`로 모은 것이다. `tools/gem.mjs`가 `{{조각}}`을 아래의 공통 조각으로 바꿔 보낸다. 결과는 `art-src/<이름>.png`(2752×1536 안팎, 16:9)다.

쓰는 법: `node tools/gem.mjs husk_turn:hero_turn_v1` — 콜론 뒤는 첨부하는 그림이다.

## 공통 조각

### {{layout3}}

```text
LAYOUT: landscape 16:9. The SAME character painted three times side by side, full body from the top of the head to the soles, all at exactly the same scale and standing on the same ground line: (1) straight front view, (2) exact side profile view facing left, (3) straight back view. Orthographic, no perspective distortion. Comfortable margins, the figures do not overlap.
```

### {{layout3w}}

```text
LAYOUT: landscape 16:9. From left to right, standing on the same ground line and at exactly the same scale: (1) the character in straight front view, (2) the same character in exact side profile facing left, (3) the same character in straight back view, (4) at the far right only the weapon, alone, standing exactly vertical, seen from the side. Orthographic, no perspective distortion, full body from the top of the head to the soles. Comfortable margins, nothing overlaps.
```

### {{layout4}}

```text
LAYOUT: landscape 16:9. The SAME character painted four times side by side, full body from the top of the head to the soles, all at exactly the same scale and standing on the same ground line: (1) straight front view, (2) exact side profile view facing left, (3) straight back view, (4) three-quarter back view. Orthographic, no perspective distortion. Comfortable margins, the figures do not overlap.
```

### {{oilsurface}}

```text
SURFACE: oil painting in the manner of 19th-century German Romantic painters (Caspar David Friedrich): visible confident brush strokes that follow the form, broad clear planes of color, soft half-tones, warm light planes and cool shadow planes, painted cloth folds, wear on leather, a little darker toward the bottom of the figure. No drawn outlines, no black contour lines, no line art, no photographic texture, no tiny patterns.
LIGHT: soft even light from the front above. No hard cast shadows, no rim light, no strong highlights, no glow.
No text, no letters, no labels, no logo, no border, no watermark.
```

### {{paint}}

```text
STYLE: painted in oils like a 19th-century German Romantic painting, with the light and palette of Caspar David Friedrich: visible confident brush strokes, broad clear planes of color, soft half-tones, restrained natural colors with a few rich accents. Stylized-realistic proportions, a strong readable silhouette, big simple shapes instead of tiny patterns. Soft even frontal studio light on the figure: no hard cast shadows, no rim light, no glow.
BACKGROUND: one plain flat light warm grey (#cdc8be), nothing else: no ground, no shadow on the ground, no canvas texture, no vignette.

No text, no letters, no labels, no arrows, no numbers, no logo, no border, no watermark.
```

### {{paintover}}

```text
TASK: The FIRST attached image is a plain orthographic 3D render sheet of a finished game character model. Paint over exactly this render so that it becomes a finished oil painting. The result will be projected back onto the 3D model, therefore the geometry must not change:
- keep every figure in exactly the same place, at the same size, in the same pose, with the same outline, pixel for pixel; same number of figures, same order, same empty margins;
- every garment edge, lapel, seam, button, strap, finger, hair lock and fold stays exactly where it is in the render;
- do not add, remove, move, restyle or beautify any shape, and paint nothing outside the outlines;
- keep the same plain flat background color, completely empty.
Change ONLY the surface: turn the plain shaded plastic into painted materials.
```

### {{posea}}

```text
POSE: neutral A-pose. Standing straight, arms straight and held about 35 degrees away from the body, hands relaxed with separated fingers, legs straight and slightly apart, feet pointing forward. Empty hands, no weapon.
```

### {{silence}}

```text
COLOR: this being belongs to the Silence, a horde that has swallowed all music. Its whole body and all its clothes are ink-dark indigo violet, from #1f1b33 in the shadows to #575077 in the lights, matte like dried ink, with a few pale faded gold (#cdbb86) musical marks painted like brush calligraphy. No other colors at all: no bright gold, no red, no green, no blue, no skin tones.
```

### {{style_ref}}

```text
The attached image is the approved turnaround sheet of the hero of the same game. Use it ONLY as the guide for the painting style, the brushwork, the level of detail, the lighting, the plain background and the sheet layout. Do NOT copy that man, his clothes or his colors.
```

## 그림마다

### hero_turn — 주인공의 설정화. 이 그림이 모든 인물의 화풍 기준이 되었다

- 결과: `art-src/hero_turn_v1.png`
- 첨부: 없음

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of the hero of a romantic fantasy adventure game: the last orchestra conductor of an alpine lake country, who climbs mountains and rooftops and fights with a baton that grows into a rapier.

{{layout4}}

{{posea}}

PROPORTIONS: a slender athletic young man in his early twenties, about 7 heads tall, long legs, narrow waist, square shoulders, calm determined face with fine features and clear grey-blue eyes, clean-shaven.

COSTUME:
- medium-length silver-grey hair swept back and to one side by the mountain wind, in a few large pointed locks, longer at the nape;
- a deep midnight-navy swallowtail tailcoat: the front is cut short at the waist with a clean horizontal line, wide notched lapels, a high turned-down collar, two columns of round gold buttons, plain sleeves with turned-back cuffs and two gold buttons on each cuff;
- at the back the coat becomes TWO very long narrow separate tails, split from the waist, each tapering to a point and reaching down to the middle of the calves, two gold buttons at the back of the waist; the lining of the tails and of the collar is deep crimson silk that shows along the edges;
- an ivory waistcoat ending in two small points just below the coat front, a white shirt with a high collar and a full white cravat tied at the throat;
- a very long deep crimson wool scarf wrapped once loosely around the neck, one short end on his left chest and one very long end hanging down behind him from his left shoulder to the knees, with a simple fringe;
- dark charcoal-brown fitted riding trousers, a narrow brown leather belt with a gold buckle;
- knee-high brown leather riding boots with folded-over cuffs, one strap with a gold buckle at the ankle and low heels;
- dark brown leather fingerless gloves.

{{paint}}
```

### hero_head — 주인공의 얼굴 (정면·옆면·뒷면)

- 결과: `art-src/hero_head.png`
- 첨부: `hero_turn_v1`

```text
Create one image, landscape 16:9: an orthographic HEAD MODEL SHEET for 3D modeling of the young man in the attached turnaround sheet. Only the head and the bare neck, no scarf, no collar, no clothes.

LAYOUT: the same head painted four times side by side at exactly the same large scale, eyes on the same horizontal line: (1) straight front view, (2) exact side profile facing left, (3) straight back view, (4) three-quarter back view. Orthographic, no perspective. The heads do not overlap and are completely visible.

FACE: the same man, but clearly younger: early twenties, smooth skin, fine straight nose, calm determined grey-blue eyes, slightly thicker dark grey eyebrows, mouth closed, perfectly symmetrical face in the front view.

HAIR: medium-length silver-grey hair blown back by a strong mountain wind: about twelve LARGE clearly readable tapered locks with pointed tips. They start at a parting above HIS RIGHT eye, sweep up from the forehead and stream back and toward HIS LEFT side; two thin locks fall beside the face; at the nape four longer pointed locks reach the bottom of the neck. The ears are half covered. Big simple shapes, darker blue-grey between the locks, light silver on top.

{{paint}}
```

### hero_weapon — 지휘검

- 결과: `art-src/hero_weapon.png`
- 첨부: `hero_turn_v1`

```text
Create one image, landscape 16:9: an orthographic PROP MODEL SHEET of a BATON RAPIER, the weapon of the conductor in the attached turnaround sheet: a conductor's baton that has grown into a slender rapier. No person, no hand.

LAYOUT: upper third: the complete weapon exactly horizontal, seen exactly from the side, full length visible, handle on the left, tip pointing right, filling almost the full width. Lower part: three enlarged views of only the hilt side by side: (1) exact side view, (2) exact view from above, (3) three-quarter view.

DESIGN: total length about nine times the length of the handle. The blade is a perfectly straight, very slender, slightly tapering round ivory-white baton shaft that turns into a fine glowing pale-gold blade with a needle point; the blade is only a little thicker than a finger at its base. The handle is a teardrop-shaped conductor's baton grip of warm light brown cork, thicker toward the pommel end, with a small round gold pommel. The guard is one single elegant ribbon of polished gold that is bent into the shape of a TREBLE CLEF (G clef), its big spiral loops around the handle as a hand guard and its long curl ends as a small hook below. A thin deep crimson silk cord is wound three times around the neck between handle and blade.

{{paint}}
```

### hero_paint — 모델을 그린 안내 그림 위에 다시 칠하기 (몸)

- 결과: `art-src/hero_paint.png`
- 첨부: `work/guide/hero_g1 (tools/forge/hero_v1.py가 그린 안내 그림)`, `hero_turn_v1`

```text
Create one image, landscape 16:9.

{{paintover}}

The SECOND attached image is the approved concept painting of the same man. Take from it the colors, the materials and the brushwork: deep midnight-navy wool tailcoat with crimson silk lining, ivory waistcoat, white shirt and cravat, crimson wool scarf, charcoal-brown trousers with folds at the hips and knees, brown leather belt, worn brown leather riding boots with creases at the ankle, dark brown leather fingerless gloves, old gold buttons and buckles, silver-grey hair, fair skin.

The four figures are, from left to right: left profile, front, right profile, back. All four show the same clothes with the same colors.

{{oilsurface}}
```

### hero_headpaint — 모델을 그린 안내 그림 위에 다시 칠하기 (머리)

- 결과: `art-src/hero_headpaint.png`
- 첨부: `work/guide/hero_h1 (안내 그림)`, `hero_head`

```text
Create one image, landscape 16:9.

{{paintover}}

These are four cropped bust views of the same young man: left profile, front, right profile, and back seen slightly from above. The straight cut edges of the busts stay as they are.

The SECOND attached image is the approved concept painting of his head. Take from it the face, the skin and the hair colors: a handsome young man in his early twenties, smooth fair skin with a slightly warm nose and cheeks and a cool jaw, dark grey slightly thick eyebrows, soft upper eyelids, calm grey-blue eyes, natural closed lips; silver-grey hair painted in long strokes that follow each lock from root to tip, dark blue-grey between the locks, light silver on the top planes. The hairline has soft painted transitions into the skin.

{{oilsurface}}
```

### husk_turn — 무음병

- 결과: `art-src/husk_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a common enemy of a romantic fantasy adventure game: the MUTE SOLDIER, a lost orchestra musician whose face, voice and color were taken away.

{{style_ref}}

{{layout4}}

{{posea}}

PROPORTIONS: a gaunt, thin man about 7 heads tall, slightly hunched, long arms, long thin fingers, narrow sloping shoulders.

DESIGN:
- the head is smooth, hairless and has NO face at all: no eyes, no nose, no mouth. Where the face should be there is one wide horizontal hole shaped like a musical WHOLE REST: a thin horizontal bar with a solid rectangular block hanging below its middle, cut deep into the head, completely black inside with a pale faded gold rim;
- a worn old orchestra musician's evening dress: a short tailcoat with torn uneven tails to the back of the knees, tattered wide lapels, a crumpled standing collar with a loose untied bow tie, a buttoned waistcoat, too short sleeves with frayed cuffs;
- narrow trousers that are torn at the shins, old cracked laced shoes;
- a loose violin string is wound around his left forearm, a torn sheet of music hangs out of the breast pocket;
- a few pale gold staff lines run like cracks over one shoulder and down the coat.

{{silence}}

{{paint}}
```

### brute_turn — 종 머리 거한

- 결과: `art-src/brute_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a heavy enemy of a romantic fantasy adventure game: the BELL GIANT, a huge mute bell-ringer whose head has become a cracked church bell.

{{style_ref}}

{{layout3w}}

POSE: neutral A-pose. Standing straight, legs slightly apart, arms straight and held about 35 degrees away from the body, hands open and empty.

PROPORTIONS: 2.7 meters tall, massive and heavy: very broad sloping shoulders, thick chest and belly, very long and very thick arms that reach down to the knees, enormous hands, rather short strong legs.

DESIGN:
- instead of a head and a neck there is one big old church bell that sits like a helmet directly on the shoulders, its open rim resting on the collar bones: classic bell profile with a rounded crown, a loop on top and a flared rim; one wide jagged crack runs from the rim up over the front; one band of five staff lines with three notes runs around the bell;
- a heavy sleeveless robe of coarse cloth with a torn hem that ends above the knees, open at the sides, held by a thick twisted bell rope wound twice around the waist, with one knotted rope end hanging down in front;
- the bare arms are like dark dried clay; the forearms are wrapped with wide strips of cloth;
- simple trousers and heavy wrapped boots.

THE WEAPON at the far right: a mace made of a giant bell clapper: a long straight iron rod, about 1.6 meters, with a hook at the lower end wrapped in cloth as the handle and a big heavy smooth iron ball with a small knob at the upper end.

{{silence}}

{{paint}}
```

### lancer_turn — 음차 창병

- 결과: `art-src/lancer_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of an elite enemy of a romantic fantasy adventure game: the TUNING-FORK LANCER, a tall silent knight.

{{style_ref}}

{{layout3w}}

{{posea}}

PROPORTIONS: 2.1 meters tall, extremely slender and long, about 8 heads tall, very long legs, narrow waist, small head.

DESIGN:
- a long elegant suit of smooth plate armor made of a few big simple plates, like the curved ribs of a lute: a narrow pointed breastplate with a middle ridge, layered pointed shoulder plates, long smooth plates on forearms, thighs and shins, pointed steel shoes;
- a tall narrow closed helmet with no eyes; the smooth face plate has only two thin vertical slits shaped like the f-holes of a violin;
- one single very large feather quill (a writing pen feather) as a plume that rises from the top of the helmet and curves far back behind the shoulders;
- a narrow long cloth tabard hangs from the belt in front and behind down to the shins, with five vertical staff lines and a few notes;
- a short stiff high collar plate around the neck.

THE WEAPON at the far right: a very long spear, 2.6 meters: a slim straight shaft with a small ball at the lower end, and as the spearhead a giant TUNING FORK: two long parallel prongs with sharpened tips, joined by a round U-shaped base.

{{silence}}

{{paint}}
```

### metronome_turn — 걷는 메트로놈

- 결과: `art-src/metronome_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a strange creature enemy of a romantic fantasy adventure game: the WALKING METRONOME, an old wooden mechanical metronome that has grown four legs like a beetle.

{{style_ref}}

LAYOUT: landscape 16:9. The SAME creature painted four times side by side at exactly the same scale and standing on the same ground line: (1) straight front view, (2) exact side view facing left, (3) straight back view, (4) three-quarter front view. Orthographic, no perspective distortion. Comfortable margins, nothing overlaps.

DESIGN: 1.5 meters tall in total.
- the body is a classic Maelzel metronome: a tall slim four-sided wooden pyramid with a flat top, standing upright, with a molded wooden base plate; its whole front side is open and shows a dark hollow with a vertical paper scale strip with short tick marks;
- in front of the scale swings one long thin metal pendulum rod, pivoted at the bottom of the opening, pointing straight up and reaching a little above the top of the pyramid, with one trapezoid sliding weight in its upper half;
- a small round winding key sits on the right side of the body, a small keyhole plate on the back;
- four strong jointed legs of carved dark wood grow from the four lower corners of the base: each leg goes first outward and up to a knee and then straight down to a sharp point, like the legs of a spider or like curved furniture legs; round peg joints at the hip and at the knee.
Big simple shapes, only a few parts.

{{silence}}

{{paint}}
```

### crow_turn — 음표 까마귀

- 결과: `art-src/crow_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling MODEL SHEET (orthographic) of a small flying enemy of a romantic fantasy adventure game: the NOTE CROW, a crow made of black ink in the shape of a musical EIGHTH NOTE.

{{style_ref}}

LAYOUT: landscape 16:9. The SAME bird painted three times at the same scale, wings fully spread and level like in gliding flight: (1) upper left: straight front view, both wings spread to the full width; (2) upper right: exact side view facing left; (3) lower half: straight TOP view from above, with the beak pointing down and the wings spread left and right. Orthographic, no perspective distortion. Comfortable margins, nothing overlaps.

DESIGN: wingspan 1.6 meters.
- the body is one fat smooth oval like the solid black head of a note, slightly tilted, with a small crow head that grows out of it without a neck: a strong pointed beak and one pale gold round eye on each side;
- from the back of the body rises one long thin stiff straight tail feather like the STEM of a note, pointing up and backward, and at its end hangs one curved pointed FLAG like the flag of an eighth note;
- the two wings look as if painted with three or four broad strokes of a dry ink brush: few big long pointed feathers with ragged ends;
- two small thin legs folded under the body;
- a few thin faded gold staff lines run along each wing.
Big simple shapes, very clear silhouette.

{{silence}}

{{paint}}
```

### boss_troll_turn — 산왕

- 결과: `art-src/boss_troll_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a giant boss of a romantic fantasy adventure game: the MOUNTAIN KING, an ancient alpine troll who has slept so long under a mountain that rocks and moss grew on him.

{{style_ref}}

{{layout3w}}

POSE: neutral A-pose. Standing straight, legs apart, arms straight and held about 35 degrees away from the body, hands open and empty.

PROPORTIONS: 5 meters tall, enormous, hunched and heavy: huge rounded back and shoulders, big round belly, very long thick arms with giant hands that reach the shins, short thick legs with broad flat feet, big head sitting low between the shoulders without a visible neck.

DESIGN:
- skin like weathered dark slate rock with a few big cracks; big flat slabs of rock grow on the shoulders, the back, the forearms and the knees; thick cushions of dark dead moss lie on the shoulders, the back and the head;
- face: heavy brow, one very big round nose, wide mouth with two short lower tusks, tiny deep-set pale gold eyes, long pointed ears, a long beard of hanging moss and roots;
- a tall crown woven from twisted spruce roots with pointed root ends standing up like organ pipes of different heights;
- a loincloth of rough hide, held by a belt of thick rope with an old broken alphorn hanging at the hip;
- on the belly a large faded gold brush-painted musical fermata symbol (an arc with a dot under it).

THE WEAPON at the far right: a club 3 meters long: a whole gnarled spruce trunk whose roots at the upper end hold one huge angular boulder.

COLOR: this being belongs to the Silence, a horde that has swallowed all music. Rock and skin are ink-dark indigo violet, from #1f1b33 in the shadows to #5d5678 in the lights, the moss is a dull grey violet, wood is dark grey violet, with a few pale faded gold (#cdbb86) marks. No green, no bright gold, no red, no blue, no skin tones.

{{paint}}
```

### boss_odile_turn — 흑조 오딜

- 결과: `art-src/boss_odile_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a boss of a romantic fantasy adventure game: ODILE THE BLACK SWAN, a silent prima ballerina.

{{style_ref}}

{{layout3}}

{{posea}} The feet stand flat in pointe shoes.

PROPORTIONS: a tall, very slender adult ballet dancer, 2.3 meters tall, about 8 heads, long neck, long elegant arms and legs, small head.

DESIGN:
- costume like a classical stage ballet: a tight high-necked bodice made of overlapping black feathers with long sleeves of dark sheer cloth, and a stiff wide pancake tutu that stands out horizontally around the hips like a disc, made of two layers of long pointed black feathers; opaque dark tights; pointe shoes with ribbons crossed around the ankles;
- two big black swan wings grow from the back between the shoulder blades, half folded: they rise above the shoulders and hang down to the knees; big clear layers of long feathers;
- the face is completely covered by a smooth pale swan mask with a short dark beak that points forward and down, narrow black eye openings; the dark hair is tied into a tight low bun; on the head a small crown of five upright black feathers;
- on the chest one pale gold brush-painted musical sharp-shaped feather brooch, and faded gold staff lines run around the edge of the tutu.

COLOR: this being belongs to the Silence. Feathers, cloth, tights and hair are ink-dark indigo violet, from #1b1730 in the shadows to #544c78 in the lights, matte like dried ink; the mask is pale faded ivory grey (#cfc9bd) and the marks are pale faded gold (#cdbb86). No other colors at all: no red, no green, no bright gold, no blue.

{{paint}}
```

### boss_valkyrie_turn — 빙하의 발키리

- 결과: `art-src/boss_valkyrie_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a boss of a romantic fantasy adventure game: the GLACIER VALKYRIE, a silent frozen war maiden who guards the ice.

{{style_ref}}

{{layout3w}}

{{posea}}

PROPORTIONS: a tall strong adult woman warrior, 2.6 meters tall, about 7.5 heads, broad shoulders, long legs.

DESIGN:
- heavy ornate-free plate armor with big smooth plates covered with frost: a high closed breastplate, big round shoulder plates like shells, long gauntlets, plate skirt of five long pointed plates over a long heavy cloth skirt that is split at the sides and reaches the ankles, high armored boots; small icicles hang from the edges of the plates;
- a winged helmet: round helm with a pointed nose guard and cheek plates, two tall upright wings of pale feathers at the sides, shaped like two lyres; the face under the helmet is a calm pale stone face with closed eyes; two very long thick braids fall over the chest down to the belt;
- two huge faded swan-like wings grow from the back, half folded: they rise above the helmet and reach down to the calves; big clear layers of long worn feathers, some feathers missing;
- a short torn cape collar of fur around the neck; five faded gold staff lines run across the breastplate.

THE WEAPON at the far right: a spear, 3 meters long: a dark straight shaft with a very long blade of clear pale ice, shaped like a slender leaf, two small wings below the blade.

COLOR: this being belongs to the Silence. The armor is dull frosted steel in cold grey violet, from #2a2743 in the shadows to #9a9ab4 in the lights; cloth and shaft are ink-dark indigo violet (#262140); feathers, hair and face are pale faded grey lilac (#b9b6c6); marks are pale faded gold (#cdbb86); the ice blade is pale white-violet. No bright gold, no red, no green, no skin tones, no saturated blue.

{{paint}}
```

### boss_silence_turn — 대침묵

- 결과: `art-src/boss_silence_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of the final boss of a romantic fantasy adventure game: THE GREAT SILENCE, a gigantic shadow conductor who has erased all music.

{{style_ref}}

{{layout3w}}

{{posea}}

PROPORTIONS: 4.2 meters tall, unnaturally tall and thin, about 9 heads tall, narrow body, very long arms, very long thin fingers like twigs, high square shoulders.

DESIGN:
- a severe black conductor's tailcoat with very wide pointed lapels and a very high stiff collar that stands up around the head, buttoned waistcoat, long narrow trousers that dissolve into ragged strips of ink at the feet;
- instead of a head there is a smooth faceless oval of absolute black void framed by the high collar, and in the middle of it floats one single musical WHOLE REST sign, pale and slightly glowing: a thin horizontal bar with a solid rectangular block hanging below it; long thin wisps of hair-like ink smoke flow back from the top of the head;
- an enormous long cape hangs from both shoulders down to the ground and drags behind him, made entirely of torn old sheets of music sewn together like scales: pale grey violet paper sheets with staff lines and notes at the top that become darker, more torn and completely black toward the bottom;
- a few pale gold broken baton splinters stick in the chest like a brooch.

THE WEAPON at the far right: a gigantic conductor's baton, 3 meters long, used like a sword: a teardrop handle of black wood and a long slender pale bone shaft that is broken off at the top into sharp long splinters.

{{silence}}

{{paint}}
```

### npc_bell_turn — 종지기 할머니

- 결과: `art-src/npc_bell_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a friendly villager of a romantic fantasy adventure game: the BELL GRANDMOTHER, the old bell-ringer of an alpine lake village.

The attached image is the approved turnaround sheet of the hero of the same game. Use it ONLY as the guide for the painting style, the brushwork, the level of detail, the lighting, the plain background and the sheet layout. Do NOT copy that man or his clothes.

{{layout3}}

{{posea}}

PROPORTIONS: a small, sturdy, slightly stooped old woman, 1.6 meters tall, about 6 heads tall, kind round face.

DESIGN:
- a kind wrinkled face with rosy cheeks, small bright eyes and a friendly smile; white hair parted in the middle and tied into a low bun;
- big round earmuffs of brown sheepskin on a leather band over the head;
- a very thick knitted wool shawl in warm rust red with a simple broad border and a fringe, wrapped around the shoulders and crossed over the chest, held by a silver brooch in the shape of a bell;
- a dark plum wool dress with a full skirt down to the ankles, long sleeves, a big cream apron with two pockets;
- a wide leather belt over the apron with a bundle of five small bronze bells of different sizes hanging on short straps at her left hip and a big old iron key at her right hip;
- fingerless mittens of grey wool, thick brown felt ankle boots.

{{paint}}
```

### npc_luthier_turn — 현악기 장인

- 결과: `art-src/npc_luthier_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a friendly villager of a romantic fantasy adventure game: the VIOLIN MAKER of an alpine lake town.

The attached image is the approved turnaround sheet of the hero of the same game. Use it ONLY as the guide for the painting style, the brushwork, the level of detail, the lighting, the plain background and the sheet layout. Do NOT copy that man or his clothes.

{{layout3}}

{{posea}}

PROPORTIONS: a lean man of about 55 years, 1.75 meters tall, about 7 heads tall, slightly stooped shoulders.

DESIGN:
- a narrow thoughtful face with a long nose, a neat short grey-brown full beard and a moustache, receding short wavy grey-brown hair; a brass magnifying eyepiece on a leather headband, pushed up onto the forehead;
- a cream linen shirt with sleeves rolled up above the elbows, a moss green wool vest with horn buttons, a loosely tied dark ochre neckerchief;
- a long heavy leather apron in warm brown that covers the chest and reaches below the knees, with a neck strap and a wide tool belt around the waist;
- on the tool belt at his right hip a leather pouch with three wood chisels standing in it, at his left hip a violin bow hanging in a leather loop, almost vertical;
- dark grey-brown wool trousers, sturdy brown leather shoes, dusty with fine wood shavings.

{{paint}}
```

### npc_folk_a_turn — 마을 사람 (디른들)

- 결과: `art-src/npc_folk_a_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a friendly villager of a romantic fantasy adventure game: a VILLAGE WOMAN of an alpine lake town in the early 19th century, in traditional alpine dress.

The attached image is the approved turnaround sheet of the hero of the same game. Use it ONLY as the guide for the painting style, the brushwork, the level of detail, the lighting, the plain background and the sheet layout. Do NOT copy that man or his clothes.

{{layout3}}

{{posea}}

PROPORTIONS: a healthy woman of about 28 years, 1.65 meters tall, about 7 heads tall, natural figure.

DESIGN:
- a friendly open face, light brown hair in one thick braid that is laid around the head like a crown;
- a traditional everyday DIRNDL, modest and practical: a white blouse with a high round neckline and short puffed sleeves, a closed laced bodice in one plain color (medium grey-blue), a full wide skirt down to the ankles in one plain color (medium grey-green), a cream apron tied with a bow at the front left;
- a small light shawl of cream wool around the shoulders, tucked into the bodice;
- white stockings, simple brown leather shoes with a buckle.
The bodice and the skirt are each ONE plain color without any pattern, because the game will recolor them.

{{paint}}
```

### npc_folk_b_turn — 마을 사람 (레더호젠)

- 결과: `art-src/npc_folk_b_turn.png`
- 첨부: `hero_turn_v1`

```text
Create one image: a professional 3D-modeling TURNAROUND SHEET (orthographic model sheet) of a friendly villager of a romantic fantasy adventure game: a VILLAGE MAN of an alpine lake town in the early 19th century, in traditional alpine dress.

The attached image is the approved turnaround sheet of the hero of the same game. Use it ONLY as the guide for the painting style, the brushwork, the level of detail, the lighting, the plain background and the sheet layout. Do NOT copy that man or his clothes.

{{layout3}}

{{posea}}

PROPORTIONS: a sturdy man of about 35 years, 1.78 meters tall, about 7 heads tall, broad shoulders.

DESIGN:
- a friendly weathered face, short brown hair, full short brown beard; a felt alpine hat with a narrow brim, a cord band and one small feather;
- traditional everyday clothes: a white linen shirt with long sleeves, a short sleeveless wool vest in one plain color (medium grey-blue) with silver buttons, knee-length leather breeches (lederhosen) in one plain color (medium grey-brown) with suspenders joined by a cross strap on the chest;
- cream knitted knee socks, heavy brown leather mountain shoes with laces.
The vest and the breeches are each ONE plain color without any pattern, because the game will recolor them.

{{paint}}
```
