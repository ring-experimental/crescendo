# 캐릭터 규격 (본 세션 ↔ 캐릭터 세션의 약속)

캐릭터 세션은 `characters/` 안에서만 만들고, 완성본을 `characters/dist/`에 둔다. 본 세션이 그것을 `public/models/`로 옮겨 이식한다. 이 규격만 지키면 이식은 **파일 교체**로 끝난다.

## 1. 공용 뼈대

- 기준: `assets-src/quaternius/universal_animation_library_2standard/x/Universal Animation Library 2 [Standard]/Unreal-Godot/UAL2_Standard.glb`의 뼈 65개 (CC0, Quaternius).
- 뼈 이름, 부모 관계, **기준 자세(T자)의 뼈마다 회전값**을 그대로 쓴다. 뼈의 길이(위치)는 체형에 맞게 바꿔도 된다.
- 단위 m, +Y 위, **+Z 정면**, +X가 캐릭터의 왼쪽. 원점은 두 발 사이 바닥.
- 같은 뼈대의 동작 89개를 합친 `public/models/anims.glb`를 본 세션이 만든다. 이름은 원본 그대로다 (`Idle_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Roll`, `Sword_Regular_A`, `ClimbUp_1m_RM` …). `universal_animation_librarystandard`의 뼈 이름은 `DEF-hips→pelvis`, `DEF-upper_arm.L→upperarm_l`처럼 바꾸면 기준 자세까지 똑같다.
- 게임은 동작의 회전만 쓰고, 이동값은 `root`와 `pelvis`만 쓴다(골반 높이는 다리 길이 비율로 맞춘다).
- 옷자락·머리카락·날개처럼 더 필요한 뼈는 자유롭게 더한다. 이름 앞에 `x_`를 붙인다 (`x_coat_l_01`, `x_hair_01`, `x_wing_l_01` …). 사슬은 부모 → 자식 순서로 `_01 _02 _03`. 게임이 이 사슬을 스프링으로 흔든다.
- 손에 쥐는 것은 뼈 `x_grip_r`, `x_grip_l`(각각 `hand_r`, `hand_l`의 자식)에 맞춘다. **날이나 자루가 뻗는 방향이 뼈의 +Y**.

## 2. 파일

| 항목 | 약속 |
| --- | --- |
| 위치 | `characters/dist/<id>.glb`, 무기는 `characters/dist/<id>_weapon.glb` |
| 형식 | GLB, meshopt 압축과 WebP 텍스처 허용 |
| 재질 | glTF PBR. **색(baseColor)에 붓결과 빛의 느낌까지 그려 넣는다.** 게임이 자체 회화풍 셰이더로 바꾸고 baseColor · emissive · 정점색만 쓴다 |
| 재질 이름 | 빛나는 부분은 `glow_`로 시작, 양면은 `ds_`로 시작 |
| 텍스처 | 주인공·수호자 2048 한 장, 나머지 1024 한 장 |
| 삼각형 | 주인공 ≤45k, 수호자 ≤60k, 일반 적·주민 ≤15k. 이름이 `_lod1`로 끝나는 메시(약 25%)를 함께 넣는다 |
| 용량 | 하나에 2.5MB 이하 |
| 표정 | 주인공과 주민은 모프 `blink`, `mouth_open`, `smile` (선택) |
| 목록 | `characters/dist/manifest.json`: `[{ "id", "file", "weapon", "height", "extraClips", "status": "done"|"wip", "notes" }]`. **완성될 때마다 바로 갱신**한다 |

더 필요한 동작은 `characters/dist/anims_extra.glb`에 같은 뼈대로 넣는다 (아래 4절).

## 3. 그림의 방향

- 19세기 낭만주의 유화. 카스파르 다비트 프리드리히의 빛과 알프스의 색. 사실적인 비율에 가까운 양식화(7등신 안팎), 뚜렷한 실루엣.
- 배경은 Quaternius의 양식화된 목골조 마을과 자연 에셋이고, 화면 전체에 유화 붓결 필터가 걸린다. 작은 무늬보다 **큰 색면과 실루엣**이 중요하다.
- 침묵의 무리는 남보라 먹빛 몸에 창백한 금색 문양. 몸 어딘가에 악기나 악보의 기호가 있다. 되찾은 세상의 색(금·주홍·청록)은 쓰지 않는다.

## 4. 명단과 우선순위

키는 기준 자세의 정수리 높이(m).

| 순서 | id | 이름 | 키 | 디자인 | 움직임 |
| --- | --- | --- | --- | --- | --- |
| 1 | `hero` | 주인공 지휘자 | 1.78 | 은회색 바람머리, 자락이 길게 갈라진 짙은 남색 연미복(안감 진홍), 흰 크라바트, 금단추, 긴 진홍 스카프, 무릎까지 오는 갈색 장화, 손가락 없는 장갑. 뒤에서 본 실루엣이 가장 중요하다 | 공용 뼈대 + `x_coat_l/r_01..03`, `x_scarf_01..04`, `x_hair_*` |
| 1 | `hero_weapon` | 지휘봉 검 | 길이 1.05 | 상아빛 지휘봉이 가느다란 레이피어로 자란 모양. 코르크 손잡이, 높은음자리표 모양 가드. 날은 `glow_` 재질 | |
| 2 | `husk` | 무음병 | 1.85 | 색 잃은 악단원의 연주복, 얼굴이 있을 자리에 온쉼표 모양 구멍, 부러진 활을 칼처럼 든다 | 공용 동작 + 좀비 동작 |
| 2 | `brute` | 종 머리 거한 | 2.7 | 머리 대신 금 간 청동 종을 뒤집어쓴 거대한 몸, 팔이 길고 굵다, 종의 추를 철퇴로 쓴다 | 공용 뼈대(체형만 다름) |
| 2 | `lancer` | 음차 창병 | 2.1 | 가늘고 긴 갑옷, 커다란 소리굽쇠 창, 머리에 깃털 펜 장식 | 공용 뼈대 |
| 2 | `metronome` | 메트로놈 | 1.5 | 네 발로 걷는 나무 메트로놈. 흔들리는 추가 곧 무기 | 전용 뼈대. 추의 뼈 `pendulum`(회전축에 원점, +Y로 뻗음), 다리 `leg_fl/fr/bl/br_01..02`. 동작 `idle walk attack stagger death` |
| 2 | `crow` | 음표 까마귀 | 날개폭 1.6 | 몸이 8분음표 모양인 잉크빛 새 | 전용 뼈대. 동작 `fly glide attack hurt death` |
| 3 | `boss_troll` | 산왕 | 5.0 | 이끼와 바위가 자란 거대한 트롤, 가문비 뿌리로 엮은 왕관, 바위 곤봉 | 공용 뼈대(체형만 다름) |
| 3 | `boss_odile` | 검은 백조 오딜 | 2.3 | 검은 깃털 튀튀의 발레리나, 등에 큰 검은 백조 날개, 백조 가면 | 공용 뼈대 + `x_wing_l/r_01..04` |
| 3 | `boss_valkyrie` | 빙하의 발키리 | 2.6 | 서리 낀 은갑옷, 날개 달린 투구, 얼음 창, 빛바랜 날개 | 공용 뼈대 + `x_wing_l/r_01..04` |
| 3 | `boss_silence` | 대침묵 | 4.2 | 그림자 지휘자. 찢어진 악보로 된 긴 망토, 얼굴은 텅 빈 어둠에 온쉼표 하나, 부러진 거대한 지휘봉 | 공용 뼈대 + `x_cape_*` |
| 4 | `npc_bell` | 종지기 할머니 | 1.6 | 두꺼운 숄, 귀마개, 작은 종 꾸러미 | 공용 뼈대 |
| 4 | `npc_luthier` | 현악기 장인 | 1.75 | 가죽 앞치마, 돋보기, 허리에 활과 끌 | 공용 뼈대 |
| 4 | `npc_folk_a` `npc_folk_b` | 주민 여·남 | 1.65 / 1.78 | 알프스 전통 옷(디른들 / 레더호젠). 색을 바꿔 여러 명으로 쓴다: 옷감 재질 이름을 `tint_a`, `tint_b`로 나눈다 | 공용 뼈대 |

공용 동작에 없어서 `anims_extra.glb`에 만들면 좋은 것 (이름 그대로, 30fps, 반복 동작은 `_Loop`):

`Climb_Idle_Loop` `Climb_Up_Loop` `Climb_Side_L_Loop` `Climb_Side_R_Loop` `Climb_Leap_Up` `Hang_Idle_Loop` `Ledge_Pull_Up` `Glide_Loop` `Dive_Loop`(신뢰의 도약) `Vault_Low` `Slide_Rope_Loop` `Plunge_Attack` `Conduct_Loop`(4박 지휘) `Conduct_Big`(크게 한 번) `Boss_Slam` `Boss_Stomp` `Boss_Roar` `Boss_Sweep` `Ballet_Spin` `Ballet_Leap` `Wing_Dive`

## 5. 확인할 것

- `characters/viewer.html`에서 모든 모델을 `Idle_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Sword_Regular_Combo`, `Roll`로 돌려 보고 뚫림·찌그러짐이 없는지 화면을 찍어 확인한다.
- 뒤에서 6m 떨어진 거리(게임 카메라)와 얼굴 가까이에서 모두 본다.
- 쓴 무료 에셋은 CC0만. 출처·만든 사람·라이선스를 `characters/CREDITS.md`에 적는다. 생성 이미지는 AI로 만들었다고 적고 프롬프트를 남긴다.
