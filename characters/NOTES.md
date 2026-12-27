# 이식 안내와 메모 (캐릭터 세션 → 본 세션)

## 넣는 법

- `dist/manifest.json`의 `status`가 `done`인 것부터 `public/models/char/`로 옮기면 된다. 나중에 다시 구운 파일이 있는지는 `node tools/changed.mjs`가 `public/models/char/`와 견줘 알려 준다(읽기만 한다). 규격 검사는 `node tools/check.mjs`, 눈으로 볼 때는 `npm run viewer` → <http://localhost:5181/viewer.html?id=hero>.
- GLB는 meshopt 압축(`EXT_meshopt_compression`, `KHR_mesh_quantization`)과 WebP(`EXT_texture_webp`)를 쓴다. `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`가 있어야 한다.
- 메시는 `body`, `face`, `hair` 같은 묶음으로 나뉘고, 묶음마다 `<이름>_lod1`이 짝으로 들어 있다. 둘은 정점 버퍼와 뼈대를 함께 쓴다. **평소에는 `_lod1`을 숨기고**, 멀어지면 바꿔 보인다.
- 색은 baseColor 한 장에 붓결·빛·그늘까지 그려져 있다. 광택(metallic)은 0, 거칠기는 1에 가깝게 두면 그림 그대로 보인다.
- 스킨 메시는 뼈가 멀리 움직이므로 `frustumCulled = false`로 두거나 경계 구를 넉넉히 잡는다.

## 흔들리는 뼈

- `gltf.scene.userData.springs`(장면 extras)에 사슬마다 권장값이 들어 있다: `{ nodes, tip, stiffness, damping, gravity, wind, collide, radius }`. 뼈의 +Y가 다음 마디를 본다.
- [`springs.js`](springs.js)가 그 값을 그대로 읽는 작은 스프링이다. 그대로 복사해 써도 된다.
  ```js
  const springs = new Springs(gltf.scene, gltf.scene.userData.springs);
  mixer.update(dt); model.updateMatrixWorld(true); springs.update(dt, wind);   // 순간이동하면 springs.reset()
  ```

## 쥐는 뼈와 무기

- 무기 GLB의 원점은 손아귀 한가운데, 날은 +Y로 뻗는다. `model.getObjectByName('x_grip_r').add(weapon.scene)`로 끝난다.
- `hero_weapon`의 날은 `glow_blade` 재질(emissive 있음), 나머지는 `hero_weapon` 재질이다. 날 길이 0.94m, 전체 1.05m.
- 자루가 손 아래로도 뻗는 무기가 많다. 판정 길이는 원점에서 위쪽 끝까지로 잡는 편이 좋다(메시 전체 상자를 쓰면 자루 끝까지 더해진다).

  | 무기 | 원점에서 아래 끝 ~ 위 끝 (m) | 날·머리 |
  | --- | --- | --- |
  | `lancer_weapon` | -0.91 ~ 1.53 | 두 갈래 소리굽쇠 |
  | `boss_troll_weapon` | -0.91 ~ 3.41 | 위쪽 1/3이 바위 |
  | `boss_silence_weapon` | -0.32 ~ 3.28 | 부러진 지휘봉 끝 |
  | `boss_valkyrie_weapon` | -0.94 ~ 1.90 | 얼음 창날(`glow_ice` 재질) |

## 수호자 넷

- 모두 규격 65개 뼈대다. 공용 동작을 그대로 쓰고, 아래 `x_` 사슬만 더 흔들린다. 사슬의 권장값은 GLB의 `springs`에 들어 있다.
- 키(`height`)는 기준 자세의 정수리 높이라서 관·날개·깃은 그보다 높다. 화면에 다 넣거나 천장을 볼 때는 아래의 '가장 높은 곳'을 쓴다.

| 수호자 | 가장 높은 곳 | 흔들리는 사슬 | 알아둘 점 |
| --- | --- | --- | --- |
| 산왕 `boss_troll` | 5.67m (뿌리 왕관) | `x_beard`(수염) `x_hidef`·`x_hideb`(가죽 치마) `x_rope1`·`x_rope2` `x_horn`(뿔피리) | 눈은 `glow_eye`. 게임의 임시 키 4.8보다 크다 |
| 흑조 오딜 `boss_odile` | 2.40m (깃 관) | `x_wing_l/r_01..04`(날개) `x_tutu1..8_01`(튀튀) | 무기 없음. 팔을 내린 공용 대기 동작에서는 손이 넓은 튀튀를 지난다. 싸움 대기에는 `Ballet_Spin`·`Ballet_Leap`처럼 팔을 든 동작이 어울린다 |
| 발키리 `boss_valkyrie` | 2.82m (투구 날개) | `x_wing_l/r_01..04` `x_skirt_l·r·bl·br·b`와 `x_skirtf`(치마 여섯 폭) `x_tasf`·`x_tasb`(허리 갑옷 자락) `x_braid_l·r_01..05`(땋은 머리) | `Wing_Dive`는 몸의 동작뿐이고 날개 뼈는 움직이지 않는다 |
| 대침묵 `boss_silence` | 4.4m 안팎 (흩날리는 머리) | `x_cape_l·c·r_01..05`(악보 망토) `x_coat_l·r`(연미복 자락) `x_hair` | 얼굴의 쉼표는 `glow_rest` |

- **날개 펴고 치기** (오딜·발키리): [`wings.js`](wings.js)를 `springs.js`처럼 옮겨 쓰면 된다. 스프링이 날개 뼈의 회전을 프레임마다 덮어쓰므로 뼈를 직접 돌리면 소용이 없고, 스프링이 돌아갈 "쉬는 모양"(`chains[].nodes[].q`)을 돌려야 한다. `wings.js`가 그 일을 한다. 쓰지 않으면 지금처럼 등 뒤에 드리운 모양 그대로다.
  ```js
  const wings = new Wings(model, springs);                       // 날개가 없는 인물이면 아무 일도 하지 않는다
  wings.pose(open, lift); springs.update(dt, wind);              // 프레임마다, 스프링보다 먼저
  wings.pose(1, Math.cos(beatPhase * Math.PI * 2) * 0.55);       // 박에 맞춰 치기. 0에서 가장 높고 0.5에서 가장 낮다
  ```
  `open`은 -1(등 뒤로 접기) · 0(만들어진 모양) · 1(활짝), `lift`는 어깨에서 드는 각도로 -0.5~0.6rad이 알맞다. 뷰어의 '날개 펴기'·'날개 들기'로 모양을 볼 수 있다. 어울리는 값: 서 있을 때 0.1쯤, 포효와 큰 기술 앞에서 1, 돌진과 `Wing_Dive`의 내리꽂기에서 -0.7. 값은 한꺼번에 바꾸지 말고 0.2~0.4초에 걸쳐 옮긴다.

## 주민 넷

- 눈 감기·입 벌림·미소는 `face` 메시의 모프 `blink`·`mouth_open`·`smile`이다. 머리·귀마개·모자는 얼굴과 따로 묶여 있지 않으니 `face`와 `body`를 함께 보이면 된다.
- **옷 색 바꾸기**: `npc_folk_a`는 조끼가 `tint_a`, 치마가 `tint_b`이고 `npc_folk_b`는 조끼가 `tint_a`, 반바지가 `tint_b`다. 이 자리의 그림은 무채색에 가깝게 나눠 두었고, 원래 색은 재질의 `baseColorFactor`(`material.color`)에 들어 있다.
  - 고른 색이 그대로 나오게 하려면 `material.color`를 **곱하지 말고 바꿔 넣는다**. 지금 `src/actors/rig.ts`는 `color`(원래 색)와 `tint`를 곱하므로, `tint_a`·`tint_b`에 색을 줄 때는 `color`를 흰색으로 두어야 어두워지지 않는다.
  - 색을 주지 않으면 원화의 색 그대로다(여인: 청회색 조끼와 풀빛 치마, 남자: 회색 조끼와 갈색 가죽 바지).
- 모자를 쓴 `npc_folk_b`는 꼭대기가 1.83m, 머리숱이 있는 `npc_luthier`는 1.78m다.
- 흔들림: `npc_bell`은 허리의 종 넷 `x_bell1..4_01·02`, `npc_luthier`는 목수건 `x_scarf_01·02`와 허리의 활 `x_bow_01`. 침묵에 갇혀 멈춘 주민은 스프링을 끄면 종과 활도 함께 멎는다.
- 치마와 앞치마는 두 허벅지를 나눠 따라간다. 걷기와 서기에서는 말끔하고, 전력 질주처럼 무릎이 크게 올라가는 동작에서는 앞자락 가운데가 조금 눌린다.

## 전용 뼈대를 쓰는 둘 (메트로놈, 까마귀)

- `metronome.glb`·`crow.glb`는 규격 65개 뼈대가 아니라 저마다의 뼈대를 쓰고, 동작도 GLB 안에 들어 있다. 동작의 때는 지금 `src/combat/foe.ts`에 적힌 값(메트로놈 wind 0.2·hit 0.5, 까마귀 wind 0.1·hit 0.4)에 맞춰 두었다. 그대로 바꿔 끼우면 된다.
- 메트로놈의 추는 뼈 `pendulum`이고 기준 회전이 없으므로, 지금처럼 박에 맞춰 `rotation.z`를 직접 돌리면 된다. 내리칠 때 앞으로 쏠리는 것은 `rotation.x`라서 서로 다투지 않는다.
- 까마귀의 원점은 **몸 가운데**다(발밑이 아니다). `death`의 0.94초부터는 원점보다 0.10m 아래에 있는 바닥에 엎드린다.

## 추가 동작

규격 뼈대에 그대로 입히는 덧동작 21개와 전용 동작이다. 때는 GLB 동작의 extras(`animation.extras.marks`)에도 들어 있다.

<!-- clips -->

### `dist/anims_extra.glb`

| 동작 | 길이(초) | 때(초) | 쓰임 |
| --- | --- | --- | --- |
| `Climb_Idle_Loop` | 2.4 | – | 벽에 붙어 쉬기. 벽은 앞 0.36m |
| `Climb_Up_Loop` | 0.8 | – | 한 바퀴에 1.1m 오른다 |
| `Climb_Side_L_Loop` | 0.9 | – | 한 바퀴에 0.72m 왼쪽으로 |
| `Climb_Side_R_Loop` | 0.9 | – | 한 바퀴에 0.72m 오른쪽으로 |
| `Climb_Leap_Up` | 0.8 | push 0.24, catch 0.62 | 벽에서 위로 크게 도약 |
| `Hang_Idle_Loop` | 2.6 | – | 턱에 두 손으로 매달려 쉬기 |
| `Ledge_Pull_Up` | 1 | top 0.44 | 매달린 데서 짚고 올라선다. 몸의 이동은 게임이 한다(뿌리는 턱 위로 올라간다) |
| `Glide_Loop` | 2.4 | – | 곧게 선 틀. 게임이 앞으로 1.12rad 눕힌다 |
| `Dive_Loop` | 1.6 | – | 신뢰의 도약: 두 팔을 벌린 자세. 곧게 선 틀이고, 머리부터 떨어지게 돌리는 것은 게임이 한다 |
| `Vault_Low` | 0.7 | plant 0.21, release 0.45 | 왼손으로 짚고 두 다리를 오른쪽으로 넘긴다. 몸의 이동은 게임이 한다 |
| `Slide_Rope_Loop` | 1.8 | – | 오선줄을 두 손으로 잡고 미끄러진다. 손목은 뿌리에서 2.17m 위 |
| `Plunge_Attack` | 1.6 | raise 0.19, fall 0.34, fall_end 0.68, hit 0.78 | 치켜들기(~0.34) → 떨어지는 동안 0.34~0.68을 늘이거나 멈춰 두고 → 0.78에 꽂는다 |
| `Conduct_Loop` | 2 | beat1 0, beat2 0.5, beat3 1, beat4 1.5 | 4박 지휘. 0·0.5·1.0·1.5초가 박이다 (♩=120). 빠르기에 맞춰 늘이고 줄인다 |
| `Conduct_Big` | 2.4 | top 0.92, hit 1.12, open 1.72 | 숨을 크게 들이쉬고(0.92까지) 1.12에 내리쳐 1.72까지 활짝 편다 |
| `Boss_Slam` | 2.2 | raise 0.76, hit 0.93, recover 1.36 | 두 손으로 머리 위에서 내리찍는다 |
| `Boss_Stomp` | 1.8 | raise 0.76, hit 0.9 | 오른발을 들어 내리찍는다 |
| `Boss_Roar` | 2.8 | burst 0.82, end 1.95 | 웅크렸다가 두 팔을 벌리고 울부짖는다 (0.82~1.95 떨림) |
| `Boss_Sweep` | 2 | raise 0.72, hit 0.96, recover 1.34 | 오른쪽에서 왼쪽으로 크게 휩쓴다 (닿는 때 0.86~1.10) |
| `Ballet_Spin` | 1.9 | start 0.4, end 1.45 | 왼발 끝으로 세 바퀴 돈다 (0.40~1.45) |
| `Ballet_Leap` | 1.6 | takeoff 0.36, split 0.62, land 1 | 그랑 주떼. 떠 있는 때 0.42~0.95. 앞으로 나아가는 것은 게임이 한다 |
| `Wing_Dive` | 2.6 | rise 0.62, aim 0.95, dive 1.18, dive_end 1.62, hit 1.8 | 솟구쳐(0.62) 겨누고(0.95) 창끝부터 내리꽂는다(1.18~1.80). 1.18~1.62를 늘여 쓴다. 자리 이동은 게임이 한다 |

### `dist/metronome.glb` 안의 동작

| 동작 | 길이(초) | 때(초) | 쓰임 |
| --- | --- | --- | --- |
| `idle` | 2 | – | 똑딱: 0·0.5·1.0·1.5초에 추가 끝에 닿는다 (♩=120) |
| `walk` | 1 | – | 한 바퀴에 0.54m, 두 박 |
| `attack` | 1.3 | raise 0.2, hit 0.5 | 0.20에 앞다리를 들고 일어서 있다가 0.50에 앞다리와 추를 함께 내리친다 |
| `stagger` | 0.8 | – | 맞고 비틀거린다 |
| `death` | 2.2 | fall 0.7 | 뒤로 벌렁 넘어져 다리를 오므리고 추가 멈춘다 |

### `dist/crow.glb` 안의 동작

| 동작 | 길이(초) | 때(초) | 쓰임 |
| --- | --- | --- | --- |
| `fly` | 0.5 | – | 한 번 치는 데 0.5초 (♩=120의 한 박) |
| `glide` | 2.4 | – |  |
| `attack` | 1.3 | raise 0.1, hit 0.4 | 0.10에 솟구쳤다가 날개를 접고 내리꽂아 0.40에 부리와 발톱이 닿는다 |
| `hurt` | 0.5 | – |  |
| `death` | 1.5 | land 0.94 | 맴돌며 떨어져 0.94에 바닥에 닿는다. 바닥은 원점보다 0.10 아래 |

<!-- /clips -->

게임에 붙일 때 알아둘 것(2026-12-26에 `src/`를 읽고 맞춘 것):

- 덧동작은 게임의 `src/actors/anim.ts`(`extra()`)가 `anims_extra.glb`를 읽어 그 자리에서 굽는다. 따로 더 할 일은 없고, 파일을 새로 옮기기만 하면 된다.
- **오르기**: 벽이 뿌리보다 0.36m 앞에 있다고 보고 지었다. 게임의 발 IK 목표가 벽에서 0.10m 앞이면 발끝이 벽에 4cm쯤 들어간다. 0.16m로 물리면 딱 맞는다.
- **걸치기·뛰어넘기**(`Ledge_Pull_Up`, `Vault_Low`), **내려찍기**(`Plunge_Attack`), **급강하**(`Wing_Dive`)는 제자리 동작이고 몸을 옮기는 것은 게임이 한다. `Plunge_Attack`은 0.34~0.68을 떨어지는 동안 늘이거나 멈춰 두고, `Wing_Dive`는 1.18~1.62를 늘여 쓴다.
- **활공·신뢰의 도약**(`Glide_Loop`, `Dive_Loop`)은 곧게 선 틀로 지었다. 지금처럼 게임이 모델을 앞으로 눕히면 된다.
- **줄 타기**(`Slide_Rope_Loop`): 두 손목이 뿌리에서 2.17m 위, 나아가는 방향으로 앞뒤 0.16m씩에 있다.
- 오르기·매달리기·뛰어넘기·활공·줄 타기 동안에는 손에 쥔 무기를 감추거나 등에 두는 편이 좋다. 빈손으로 지은 동작이다.
- 주인공의 지휘 동작(`Conduct_Loop`)은 ♩=120에서 한 바퀴 2초다. 재생 속도를 `빠르기/120`으로 두면 박에 맞는다.

## 다시 굽기

- `npm run build -- hero npc_bell`(= `node tools/build.mjs …`)이 고른 인물을 구워 `dist/`에 넣고, 규격 검사와 `manifest.json`의 수치 갱신까지 한다. 한 인물에 1분 안팎이다. 모양과 칠은 `tools/forge/<id>.py`에, 함께 쓰는 연장은 `char.py`·`garment.py`·`folkwear.py`·`armor.py`·`hair.py`·`feather.py`·`neck.py`에 있다.
- 귀 뒤의 검은 세모 얼룩은 입속을 한 가지 어두운 색으로 모으는 `Char.mouth()`가 같은 높이의 목 옆면까지 잡아서 생겼다. 이제 입의 가운데 줄에 걸친 덩어리만 고르고, `neck.py`가 목덜미에 묻은 머리·옷깃 색도 걷어낸다. 같은 일이 다시 생기면 `tools/check.mjs`가 "입속 색 면이 밖에서 보임"으로 알려 준다.
- 같은 스크립트는 언제 구워도 같은 파일이 나온다. 전에는 `kit.py`의 `hash01`이 실행할 때마다 달라지는 파이썬 문자열 해시를 써서 술·털의 모양과 설정화 맞춤이 구울 때마다 조금씩 달라졌다(12월 26일에 고침). 로자 말고는 다시 굽지 않았으므로, `hash01`을 쓰는 인물은 다음에 구울 때 그 모양이 한 번 달라진다.
- 필요한 것: Blender 5.2, `work/src/mpfb`(인체 자료), `work/pylib`(SciPy·OpenCV), 주인공의 입체본 `work/turn/hero`(아래 "주인공 2판"), 뷰어가 쓰는 `work/anims.glb`(`node tools/skeleton.mjs`로 다시 만든다).
- `work/`의 나머지는 확인용 화면과 중간 파일이라 지워도 된다. 큰 것은 `work/src/`의 Quaternius 옷·인체 두 팩(견줘 보기만 한 것, 약 790MB)과 `work/shots/`(약 500MB)다.

## 주인공 2판 (12월 27일에 바꿈)

- 게임의 주인공 `hero`는 턴테이블 영상에서 입체를 되살리고 그 모양에 맞춰 지은 2판이다. 되살린 입체본은 `work/turn/hero`에 있고(되살린 순서는 `work/turn/tools/README.md`), `tools/forge/turn.py`가 이것을 읽어 `hero.py`가 몸과 옷을, `hero_head.py`가 얼굴과 머리카락을 짓는다. 입체본이 없으면 다시 구울 수 없으니 `work/`를 비울 때 남긴다.
- 뼈, 표정, 쥐는 뼈의 이름과 무기가 1판과 같아서 그대로 바꿔 끼웠다. 등이 더 날씬해서, 벽을 탈 때 검을 메는 자리(`src/game/cling.ts`의 `BACK`)만 새 등에 맞췄다.
- 코트 자락은 한쪽에 사슬 셋이다: 옆 `x_coat`, 뒤옆 `x_coatm`, 뒤 `x_coatb`. 처음에는 뒤에 하나뿐이라 다리를 뒤나 옆으로 뻗으면 허벅지가 옆자락을 뚫고 나왔다. 동작 46개에서 뚫린 넓이를 재면 평균 189cm²에서 28cm²로 줄었다(서 있을 때는 431 → 0). 자리와 세기는 `hero.py`의 `HANG`에서 고친다. 구르기, 큰 베기, 뛰어오르는 순간에는 아직 잠깐씩 닿는다.
- **1판은 보관만 한다.** 모델은 `archive/hero_v1/`에 있다: 게임용 `hero_v1.glb`, 블렌더 같은 다른 프로그램용 `hero_v1_plain.glb`. 스크립트는 `tools/forge/hero_v1.py`다. 게임도 2판도 이것들을 쓰지 않는다. `archive/`는 git에 올라가지 않는다. 스크립트로 다시 구우면 위의 `hash01` 때문에 술 모양이 조금 달라지므로 `archive/`의 파일이 원본이다.
- 1판을 다시 넣으려면 `archive/hero_v1/hero_v1.glb`를 `dist/hero.glb`로 복사하고 저장소 맨 위에서 `node tools/port-characters.mjs`를 돌린다. `BACK`은 z -0.135, 기울기 0.1이 1판의 값이다. 2판은 `npm run build -- hero`로 다시 나온다.
- 다른 3D 프로그램에서 열어 볼 GLB는 `node tools/plain.mjs <이름>`이 만든다. 줄이기 전의 면에 압축 없는 그림을 쓴다.

## 규격에서 달라진 점·알아둘 점

- 규격에 적힌 Quaternius 팩 가운데 **Characters - Fantasy Races**와 **Bestiary - Dungeon Monsters Kit**는 CC0가 아니라 "QAL License"였다(itch.io 쪽 표시, 2026-12-26 확인). 그래서 받지 않았고 쓰지 않는다. 본 세션도 쓰려면 라이선스를 먼저 확인하는 편이 좋다.

## 로자 목둘레가 검게 보이던 일 (12월 26일)
- **원인은 게임의 틈새 그늘(AO)이었다.** `src/gfx/post.ts`의 `AO`가 0까지 내려가고 `COMPOSE`가 그 값을 곱해, 귀마개·숄·목 사이처럼 깊은 틈은 텍스처 색과 상관없이 순검정이 됐다. AO를 끄면 같은 자리가 살빛과 붉은 천이다(`work/neck/g_ao.png`). 본 세션이 17:09에 최소값을 0.35로 막았다.
- 그 뒤에도 깃 말이(`roll`)의 목 쪽 면은 (13,3,2)로 거의 검정이었다. 설정화의 어두운 색이 번진 자리라서, `npc_bell.py`의 `nook()`이 그 면과 귀마개 밑 목 옆을 밝힌다. 지금은 (47,12,6)이다. 숄 안쪽 색(`KNIT`의 `inner`)도 `#9a4835`로 올렸다.
- 게임 화면으로 확인하기: `npx vite --config work/neck/vite.game.mjs`(5182)로 띄우고 `/?test=1&q=2`에서 `work/neck/game.mjs`를 불러 쓴다. 이 서버는 `public/` 대신 `characters/dist/`의 모델을 내준다.
- 루티어의 뒷목에도 같은 원인의 가는 검은 틈이 있었다. AO 최소값 0.35에서 사라져 모델은 고치지 않았다.
- 로자에게 남은 작은 흠 (AO와 상관없음, 고치지 않음)
  - 비스듬히(정면에서 1.0rad쯤) 보면 턱 옆 숄 틈에 흰 줄이나 점이 보인다. 크림색 블라우스 깃(`collar`)의 반대쪽 자락이다. 깃을 감추면 사라진다(`work/neck/g_rosa_collar.png`, 위: 그대로, 가운데: 깃을 감춤, 아래: 깃만).
  - 그 깃의 V자 안쪽 목 살갗에 깃의 흰 칠이 톱니 모양으로 조금 묻어 있다.

## 로자 숄 어깨의 톱니 얼룩 (12월 26일에 고침)
- **원인 셋이 겹쳤다.** (1) 구운 그늘은 팔을 벌린 기준 자세에서 재는데, 그때 접히는 숄 어깨에 새까만 초승달이 남았다. (2) 옆모습 설정화의 깃이 모델보다 3~5cm 낮아, 깃과 어깨 위쪽이 목 살빛과 짝지어져 거절되고 빈자리가 어두운 바탕 칠로 메워졌다. (3) 설정화가 어깨 윤곽에 칠한 보랏빛을 화소마다 받거나 거절해 끝이 톱니가 됐다.
- **고친 방법** (`npc_bell.py`, 연장은 `char.py`): `atlas(stand=…)`는 고른 조각의 그늘을 선 자세에서 굽는다. `sheet(bend=…)`는 그림에서 색을 떠 올 자리를 높이에 따라 옮기고, `feather=…`는 받아들일 자리를 미리 다듬어 끝을 부드럽게 하며, `gpx`는 조각마다 따로 줄 수 있다. 이어서 `mend()`가 빈자리를 둘레의 뜨개 색으로 잇고, 한 그림이 뚝 끊기고 다른 그림이 드러나는 선(깃 바로 밑)을 풀어 주며, `meld()`가 그림에 칠해진 큰 주름 그늘을 누그러뜨려 깃과 숄의 색·법선을 잇는다. 모두 고른 조각에만 먹으므로 다른 인물의 결과는 그대로다.
- 게임이 해와 그늘을 다시 먹이므로 작업장 그림만 보고 끝내지 말고, 게임 안에서 해의 방향을 바꿔 가며(9·12·15·17시, 어깨 네 방향) 확인한다.
- 해 봤지만 나아지지 않아 버린 것: 깃과 숄이 맞닿은 정점을 면 줄이기에서 빼기(오른쪽 앞에 날 선 그늘이 새로 생겼다), 깃의 뼈 무게를 숄에서 따오기(어긋남 평균 7mm → 6mm).
