/** prompts/의 글을 모아 PROMPTS.md를 쓴다.  node tools/prompts-md.mjs */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), rd = (n) => readFileSync(`${root}/prompts/${n}.txt`, 'utf8').trim(), all = readdirSync(`${root}/prompts`).map((f) => f.replace('.txt', ''));
const L = [ // 이름, 하는 일, 첨부, 만든 뒤의 파일 이름(다르면)
  ['hero_turn', '주인공의 설정화. 이 그림이 모든 인물의 화풍 기준이 되었다', [], 'hero_turn_v1'], ['hero_head', '주인공의 얼굴 (정면·옆면·뒷면)', ['hero_turn_v1']], ['hero_weapon', '지휘검', ['hero_turn_v1']],
  ['hero_paint', '모델을 그린 안내 그림 위에 다시 칠하기 (몸)', ['work/guide/hero_g1 (tools/forge/hero_v1.py가 그린 안내 그림)', 'hero_turn_v1']], ['hero_headpaint', '모델을 그린 안내 그림 위에 다시 칠하기 (머리)', ['work/guide/hero_h1 (안내 그림)', 'hero_head']],
  ['husk_turn', '무음병'], ['brute_turn', '종 머리 거한'], ['lancer_turn', '음차 창병'], ['metronome_turn', '걷는 메트로놈'], ['crow_turn', '음표 까마귀'], ['boss_troll_turn', '산왕'], ['boss_odile_turn', '흑조 오딜'], ['boss_valkyrie_turn', '빙하의 발키리'], ['boss_silence_turn', '대침묵'],
  ['npc_bell_turn', '종지기 할머니'], ['npc_luthier_turn', '현악기 장인'], ['npc_folk_a_turn', '마을 사람 (디른들)'], ['npc_folk_b_turn', '마을 사람 (레더호젠)'],
];
const known = new Set(L.map((l) => l[0])), rest = all.filter((n) => !n.startsWith('_') && !known.has(n));
let s = `# 원화 프롬프트\n\n원화는 모두 웹의 Gemini 이미지 생성으로 만들었다(AI 생성 그림). 프롬프트의 원본은 \`prompts/\`에 있고, 이 문서는 \`node tools/prompts-md.mjs\`로 모은 것이다. \`tools/gem.mjs\`가 \`{{조각}}\`을 아래의 공통 조각으로 바꿔 보낸다. 결과는 \`art-src/<이름>.png\`(2752×1536 안팎, 16:9)다.\n\n쓰는 법: \`node tools/gem.mjs husk_turn:hero_turn_v1\` — 콜론 뒤는 첨부하는 그림이다.\n\n## 공통 조각\n\n`;
for (const n of all.filter((n) => n.startsWith('_'))) s += `### {{${n.slice(1)}}}\n\n\`\`\`text\n${rd(n)}\n\`\`\`\n\n`;
s += '## 그림마다\n\n';
for (const [n, what, att = ['hero_turn_v1'], out = n] of [...L, ...rest.map((n) => [n, ''])]) { const ok = existsSync(`${root}/art-src/${out}.png`); s += `### ${n}${what ? ' — ' + what : ''}\n\n- 결과: \`art-src/${out}.png\`${ok ? '' : ' (아직 없음)'}\n- 첨부: ${att.length ? att.map((a) => `\`${a}\``).join(', ') : '없음'}\n\n\`\`\`text\n${rd(n)}\n\`\`\`\n\n`; }
writeFileSync(`${root}/PROMPTS.md`, s.trimEnd() + '\n'); console.log('PROMPTS.md', s.length, '자,', L.length + rest.length, '장', rest.length ? '이름 없는 것: ' + rest.join(' ') : '');
