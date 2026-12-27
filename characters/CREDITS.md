# 출처와 라이선스

`dist/`의 캐릭터 GLB에 들어간 것과, 만드는 데 쓴 것. 무료 에셋은 모두 받을 때 라이선스를 확인했고 **CC0 1.0**만 썼다. 유료판은 사지 않았다.

## 결과물에 들어 있는 것

| 무엇 | 만든 이 | 라이선스 | 어디에 |
| --- | --- | --- | --- |
| Universal Animation Library 1·2 (Standard) | Quaternius — <https://quaternius.com> | CC0 1.0 | 뼈대의 이름·부모·기준 회전(규격 65개), `anims_extra.glb`의 몇 동작이 시작하고 끝나는 자세 |
| MakeHuman 기본 인체와 체형 타깃, `game_engine` 뼈 무게 (MPFB 2.0.18에 담긴 자료) | MakeHuman 팀, Joel Palmius 외 — <https://static.makehumancommunity.org> | 자료는 CC0 1.0 (애드온의 코드는 GPL-3.0이며 결과물에도 이 폴더에도 쓰지 않았다) | 사람 모양 인물의 몸·얼굴·손의 바탕과 뼈 무게 |
| 설정화와 표면의 붓결 | 웹의 Gemini 이미지 생성으로 만든 **AI 생성 그림** | 직접 만든 것 | 모든 캐릭터의 baseColor 텍스처. 프롬프트는 [PROMPTS.md](PROMPTS.md) |
| 주인공의 턴테이블 영상 | 설정화를 바탕으로 Gemini로 만든 **AI 생성 영상** | 직접 만든 것 | `hero.glb`의 모양을 이 영상에서 되살렸다. 영상 자체는 들어 있지 않다 |
| 옷·머리·무기·날개·전용 뼈대의 짐승, `anims_extra.glb`의 동작, 표면 바탕칠 | 이 폴더의 스크립트(`tools/forge/`)로 새로 지음 | 직접 만든 것 | 모든 캐릭터 |

## 사람 모양 인물이 함께 쓰는 동작

게임의 `public/models/anims.bin`에 든 동작 81개다. `dist/`에는 들어 있지 않다.

| 무엇 | 만든 이 | 라이선스 |
| --- | --- | --- |
| 64개 | Quaternius, Universal Animation Library 1·2 | CC0 1.0 |
| 15개: 칼 공격 일곱(`Sword_Regular_A·B·C·Combo`, `Sword_Attack`, `Sword_Dash_RM`, `OverhandThrow`), 걷기·달리기·질주, 칼 든 대기, 맞기 셋(`Hit_Chest`, `Hit_Head`, `Hit_Knockback`), 쓰러짐 | 위의 CC0 동작에서 자세를 본보기로 가져와 이 게임을 위해 새로 만들었다. 공격과 달리기는 NVIDIA **Kimodo** — <https://github.com/nv-tlabs/kimodo>, 나머지는 Kimodo의 동작을 NVIDIA **ProtoMotions**의 물리 몸이 따라 한 것 — <https://github.com/NVlabs/ProtoMotions> | 두 도구의 코드는 Apache-2.0, 모델은 NVIDIA Open Model License(결과물의 권리를 주장하지 않는다고 적혀 있다, 2026-12-27 확인). 코드도 모델도 게임에 들어 있지 않다 |

주인공의 달리기와 질주(`Jog_Hero_Loop`, `Sprint_Hero_Loop`)는 `tools/models/hero-run.ts`가 관절 각도로 직접 짓는다. 손가락 모양만 위의 동작에서 가져온다.

## 받아서 살펴보기만 하고 쓰지 않은 것

- Quaternius *Universal Base Characters* (Standard), *Modular Character Outfits – Fantasy* (Standard) — CC0 1.0. 비례와 묶는 방식을 견줘 보았고, 결과물에는 들어 있지 않다.
- Quaternius *Characters – Fantasy Races*, *Bestiary – Dungeon Monsters Kit* — itch.io 쪽에 **QAL License**로 적혀 있어(CC0 아님, 2026-12-26 확인) 받지 않았다.

## 도구

Blender 5.2 (배치 렌더와 그늘 굽기), NumPy·SciPy·OpenCV, glTF-Transform·meshoptimizer(MIT), sharp(Apache-2.0), three.js·Vite(MIT). 도구는 결과물에 들어가지 않는다.
