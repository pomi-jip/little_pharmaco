# 작은 파마코 (little pharmaco)

약 이름을 넣으면 **분자식·2D 분자도·3D 구조·GHS 분류**와 **함께 먹으면 안 되는 약(식약처 병용금기)**을 보여 주는 웹앱입니다.
[파마코 스킬](https://github.com/pomi-jip/pharmaco_find)을 앱으로 옮긴 것입니다.

> 참고용 정보이며 의학적 조언을 대체하지 않습니다. 복용 전 약사·의사와 상담하세요.

## 기능

| 기능 | 데이터 |
|---|---|
| 기본 정보: 분자식, 분자량, IUPAC명, SMILES, XLogP | PubChem PUG REST |
| 2D 분자도 | PubChem 구조 이미지 |
| 3D 구조 (돌리기·확대, 막대/공간 채움/선, 자동 회전) | PubChem 3D 좌표(SDF) + [3Dmol.js](https://3dmol.org) |
| GHS 분류 (그림문자, 신호어, 유해 문구) | PubChem PUG View |
| 식약처 병용금기: 함께 쓰면 안 되는 성분과 사유 | 식품의약품안전처 DUR 품목정보 (공공데이터포털) |
| 병용 참고표: 효능 중복, 일반적인 충돌 | 파마코 스킬의 참고표 (공식 출처 아님) |
| 함께 복용 점검: 추가한 약끼리 금기·중복 대조 | 위 두 자료 |

- 한글 이름(타이레놀, 이부프로펜)과 영문 성분명(ibuprofen) 모두 검색할 수 있습니다. 쉼표로 여러 개를 한 번에 넣을 수 있습니다.
- 휴대폰 화면에서도 쓸 수 있고, 홈 화면에 추가할 수 있습니다(PWA).

## 실행

Node.js 20.6 이상이 필요합니다. 외부 패키지는 설치하지 않습니다.

```bash
cp .env.example .env      # MFDS_API_KEY에 본인 인증키 입력
npm start                 # http://localhost:5173
```

### 식약처 인증키
1. [공공데이터포털](https://www.data.go.kr/data/15059486/openapi.do)에서 `식품의약품안전처_의약품안전사용서비스(DUR)품목정보` 활용 신청
2. 발급된 인증키(Decoding)를 `.env`의 `MFDS_API_KEY`에 입력

키가 없어도 앱은 동작하며, 병용금기 칸만 꺼집니다. 키는 서버에서만 쓰고 브라우저로 보내지 않습니다. `.env`는 git에 올라가지 않습니다.

## 구조

```
server.mjs          정적 화면 제공 + API (/api/drug, /api/dur, /api/sdf/:cid, /api/status)
lib/pubchem.mjs     PubChem 호출 (초당 5회 이하)
lib/dur.mjs         식약처 병용금기 조회·성분별 정리·메모리 캐시
lib/names.mjs       한글 ↔ 영문 성분명 사전
lib/reference.mjs   병용 참고표
public/             화면 (index.html, app.js, style.css, PWA 설정)
```

## 한계

- 식약처 병용금기는 **성분 단위의 공식 금기**만 다룹니다. '알려진 충돌 없음'은 이 앱의 자료에서 찾지 못했다는 뜻이며 안전을 보장하지 않습니다.
- 병용금기 데이터는 제품 조합 단위라서 성분의 대표 제품 하나를 기준으로 정리합니다. 처음 조회는 몇 초 걸리고, 이후에는 캐시를 씁니다.
- 일부 물질은 PubChem에 3D 구조가 없습니다.

## 다음 단계

- 데스크톱 앱 (Tauri) 포장
- 안드로이드 앱 (Capacitor) 포장 — 서버를 배포한 뒤 `window.PHARMACO_API`에 주소 지정
