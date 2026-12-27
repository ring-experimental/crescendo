/** 만든 이들과 출처. roll이면 끝맺음에 흐르는 긴 두루마리 */
export const CREDITS = (roll = false) => {
  const logo = roll ? '<img src="./art/ui_logo.webp" alt="CRESCENDO"><p>침묵의 알프스</p>' : '', bye = roll ? '<h3>&nbsp;</h3><p>연주해 주셔서 고맙습니다.</p><p><i>da capo al fine</i></p>' : '';
  return `${logo}<h3>곡</h3>
<p>에드바르 그리그 · 요한 슈트라우스 2세 · 표트르 차이콥스키 · 루트비히 판 베토벤 · 볼프강 아마데우스 모차르트 · 리하르트 바그너 · 안토니오 비발디 · 안토닌 드보르자크 · 프레데리크 쇼팽 · 카미유 생상스 · 에릭 사티 · 조아키노 로시니 · 요한 제바스티안 바흐 · 크리스티안 페촐트 · 요한 파헬벨 · 요하네스 브람스 · 프란츠 슈베르트 · 요제프 하이든 · 프란츠 그루버 · 잉글랜드 민요 〈그린슬리브스〉</p>
<p>모두 저작 보호 기간이 끝난 곡입니다. 이 게임을 위해 짧게 편곡해, 게임이 악보를 보고 그 자리에서 연주합니다.</p>
<h3>악기 소리</h3><p>VSCO 2: Community Edition — Versilian Studios, Sam Gossner · Ivy Audio, Simon Dalzell (CC0 1.0)</p>
<h3>마을·나무·소품·동작</h3><p>Quaternius — Medieval Village MegaKit, Stylized Nature MegaKit, Fantasy Props MegaKit, Universal Animation Library 1·2 (CC0 1.0)</p><p>걷기·달리기·칼 쓰기·맞기 동작 15개는 위의 동작을 본보기로 NVIDIA Kimodo와 ProtoMotions로 새로 만들었습니다.</p>
<h3>인물</h3><p>MakeHuman 기본 인체 — MakeHuman 팀, Joel Palmius 외 (CC0 1.0). 옷·머리·무기·짐승과 추가 동작은 이 게임을 위해 새로 지었습니다.</p>
<h3>그림</h3><p>표지, 이야기 그림, 하늘, 붓결, 표면 무늬, 아이콘은 Gemini로 만든 AI 생성 그림을 다듬은 것입니다.</p>
<h3>글꼴</h3><p>고운바탕 — 류양희 · Cormorant Garamond — Christian Thalmann (SIL OFL 1.1)</p>
<h3>도구</h3><p>three.js · Vite · TypeScript · glTF-Transform · meshoptimizer · sharp · Blender</p>${bye}`;
};
