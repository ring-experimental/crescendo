import { T } from '../game/lines.ts';
import type { Save } from '../game/save.ts';

/** 악보첩의 인물 쪽. im은 public/art/cast_<im>.webp, z는 작은 칸에 얼굴이 오게 하는 배경 크기와 자리 */
export type Who = { id: string; im: string[]; name: string; it: string; role: string; text: string; how?: string; after?: string; ok: (s: Save) => boolean; done?: (s: Save) => boolean; z?: string };
const met = (id: string) => (s: Save) => s.met.includes(id) || s.boss.includes(id), beat = (id: string) => (s: Save) => s.boss.includes(id), talk = (...id: string[]) => (s: Save) => id.some((i) => s.talked.includes(i));
export const CAST: [string, string, Who[]][] = [
  ['사람들', 'personaggi', [
    { id: 'hero', im: ['hero'], name: '지휘자', it: 'il direttore', role: '초연의 밤, 지휘대에 서 있던 사람', ok: () => true, text: T('codex_conductor'), how: '박에 맞춰 움직이면 셈여림이 pp에서 fff까지 자란다. 높은 곳에서는 망설이지 말 것. 땅에 닿는 순간 구르면 다치지 않는다.' },
    { id: 'rosa', im: ['rosa'], name: '로자', it: 'la campanara', role: '대성당의 종지기', ok: talk('rosa'), text: T('codex_rosa'), done: beat('silence'), after: '다음 연주회에는 앞자리를 부탁한다고 했다.' },
    { id: 'anton', im: ['anton'], name: '안톤', it: 'il liutaio', role: '현악기 장인', ok: talk('anton'), text: T('codex_anton'), how: '흩어진 악보 낱장을 세 장 모을 때마다 지휘봉을 손봐 준다.' },
    { id: 'folk', im: ['folk_a', 'folk_b'], name: '젤론도 사람들', it: 'la gente', role: '빵집 딸, 굴뚝 청소부, 뱃사공, 풍차지기, 별 보는 이…', ok: talk('mina', 'otto', 'liesl', 'karl', 'greta', 'hans', 'elsa', 'peter'), text: '노래하던 입 모양 그대로, 돌던 발끝 그대로 그림이 되어 멈춰 있었다. 가까운 전망대의 소리굽쇠가 울리면 하나둘 깨어나 하던 말을 마저 한다.', how: '굴뚝 청소부 오토, 풍차지기 페터, 천문학자 엘자는 저마다 자랑하는 질주 길을 하나씩 안다.' },
    { id: 'mates', im: ['folk_b', 'folk_a'], name: '비워 둔 네 자리', it: 'le quattro sedie', role: '초연 사흘 전에 내보낸 단원들', ok: talk('bruno', 'clara', 'fritz', 'marta'), text: '팀파니의 브루노, 제2바이올린의 클라라, 호른의 프리츠, 오보에의 마르타. 몸에 밴 음 하나씩을 붙든 덕에 굳지 않았다. 음을 되찾게 도우면 음악당의 제자리로 돌아온다.', how: '누르는 박보다 비워 두는 박이 어렵다. 한 바퀴를 먼저 듣고, 쉬는 박에는 손을 멈춘다.', done: (s) => ['bruno', 'clara', 'fritz', 'marta'].every((k) => s.quests[k]?.s === 3), after: '악단석의 네 자리가 모두 찼다.' },
  ]],
  ['침묵의 무리', 'senza voce', [
    { id: 'husk', im: ['husk'], name: '무음병', it: 'il muto', role: '속이 빈 연미복', ok: met('husk'), text: '대침묵이 삼킨 단원들의 연미복에 고요만 들어찬 것. 만들다 만 부러진 활을 칼처럼 쥐고, 들리지 않는 박에 맞춰 비틀거리며 걷는다.', how: '두 박 전에 치켜들고 박 위에 내리친다. 정박에 받아넘기면 그 자리에서 무너진다.' },
    { id: 'lancer', im: ['lancer'], name: '음차 창병', it: 'il diapason', role: '울지 못하는 소리굽쇠', ok: met('lancer'), text: '전망대를 지키던 갑주가 떨림을 잃고 돌아섰다. 창끝의 소리굽쇠는 아무리 부딪쳐도 울리지 않는다.', how: '멀리서 곧게 찔러 들어온다. 길이 바닥에 비치면 옆으로 구르고, 창이 멈춘 사이 파고든다.' },
    { id: 'brute', im: ['brute'], name: '종 머리 거한', it: 'il campanone', role: '떨어진 종을 뒤집어쓴 것', ok: met('brute'), text: '금이 간 종을 투구처럼 눌러쓴 거구. 종 안에는 치지 못한 시각이 갇혀 있어, 걸을 때마다 둔한 메아리가 난다.', how: '붉은 고리의 내려찍기는 막을 수 없다. 몸을 피한 뒤 뒤따라 번지는 울림까지 뛰어넘는다.' },
    { id: 'metronome', im: ['metronome'], name: '메트로놈', it: 'il metronomo', role: '제 박자만 옳은 기계', ok: met('metronome'), z: 'auto 118%/50% 30%', text: '연습실에서 기어 나온 태엽 장치. 다리 넷을 땅에 박고 서서, 남의 박자를 모두 제 것으로 고쳐 놓으려 한다.', how: '느리지만 좀처럼 비틀거리지 않는다. 추가 멎을 때마다 번지는 물결을 뛰어넘으며 다가가 먼저 쓰러뜨릴 것.' },
    { id: 'crow', im: ['crow'], name: '먹까마귀', it: 'la corvina', role: '악보에서 떨어진 잉크 한 방울', ok: met('crow'), z: '185% auto/50% 44%', text: '찢긴 악보에서 떨어진 먹물이 날개를 얻었다. 꽁지깃 대신 팔분음표가 돋아 있고, 울음소리는 나지 않는다.', how: '높이 떠올랐다가 박 위에 내리꽂는다. 다가오기 전에 피치카토로 떨어뜨리기 좋다.' },
  ]],
  ['수호자', 'custodi', [
    { id: 'troll', im: ['troll'], name: '산왕', it: 're della montagna', role: '숲의 수호자 · 그리그 〈산왕의 궁전에서〉', ok: met('troll'), z: 'auto 200%/50% 3%', done: beat('troll'), text: T('codex_troll'), how: '발을 구를 때마다 땅이 물결친다. 돌진하면 멈출 줄을 모르니, 바위 기둥을 등지고 섰다가 비켜선다.', after: '첫 악장, 땅의 노래를 돌려주었다. 숲은 다시 네 박자로 숨을 쉰다.' },
    { id: 'odile', im: ['odile'], name: '검은 백조 오딜', it: 'il cigno nero', role: '물의 수호자 · 차이콥스키 〈백조의 호수〉', ok: met('odile'), z: 'auto 205%/50% 1%', done: beat('odile'), text: T('codex_odile'), how: '네 박을 돌며 다가오고, 솟구쳤다가 내려찍는다. 박에 맞춰 날아드는 깃털은 받아쳐 되돌려 줄 수 있다.', after: '둘째 악장, 물의 노래를 돌려주었다. 다음에는 흰 옷으로 추겠다고 했다.' },
    { id: 'valkyrie', im: ['valkyrie'], name: '빙하의 발키리', it: 'la valchiria', role: '하늘의 수호자 · 바그너 〈발퀴레의 기행〉', ok: met('valkyrie'), z: 'auto 215%/50% 1%', done: beat('valkyrie'), text: T('codex_valkyrie'), how: '발밑에 빛이 고이면 벼락이 떨어진다. 하늘에서 내리꽂히기 직전에는 꼭 한 박을 쉰다. 그때 구를 것.', after: '셋째 악장, 하늘의 노래를 돌려주었다. 빙하 위로 비로소 푸른 하늘이 열렸다.' },
    { id: 'silence', im: ['silence'], name: '대침묵', it: 'il gran silenzio', role: '마지막 악장을 쥔 것 · 베토벤 〈운명〉', ok: met('silence'), z: 'auto 225%/50% 2%', done: beat('silence'), text: T('codex_silence'), how: '짧게 셋, 길게 하나. 세 번은 받아치고 네 번째는 피한다. 음악이 멎어도 속으로 박을 세면 길이 보인다.', after: '이제는 음과 음 사이의 쉼표로 돌아갔다. 쉼표가 없으면 노래도 없으니까.' },
  ]],
];
