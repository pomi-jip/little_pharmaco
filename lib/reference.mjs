// 일반 상식 수준의 병용 참고표 (파마코 스킬에서 가져옴). PubChem·식약처 출처가 아니다.
const NSAIDS = ["ibuprofen", "naproxen", "aspirin", "diclofenac", "ketoprofen"];
const ANTIHIST = ["diphenhydramine", "chlorpheniramine", "cetirizine", "loratadine", "doxylamine"];

const ANTIHIST_ROWS = [
  { kind: "효능 중복", other: "다른 항히스타민제(chlorpheniramine, doxylamine 등)", why: "졸음·항콜린 부작용 증가", match: ANTIHIST },
  { kind: "충돌", other: "알코올, 수면제, 진정제", why: "중추신경 억제 증가", match: [] },
];
const TABLE = {
  acetaminophen: [
    { kind: "효능 중복", other: "아세트아미노펜 함유 종합감기약·복합 진통제", why: "1일 최대량 초과 시 간 손상", match: ["acetaminophen"] },
    { kind: "충돌", other: "알코올(음주)", why: "간독성 증가", match: [] },
    { kind: "충돌", other: "warfarin", why: "장기·고용량 복용 시 INR 상승 가능", match: ["warfarin"] },
  ],
  _nsaid: [
    { kind: "효능 중복", other: "다른 NSAID(ibuprofen, naproxen, aspirin 등)", why: "위장관 출혈·신장 부담 증가", match: NSAIDS },
    { kind: "충돌", other: "warfarin 등 항응고제", why: "출혈 위험 증가", match: ["warfarin"] },
    { kind: "충돌", other: "SSRI 항우울제(sertraline 등)", why: "출혈 위험 증가", match: ["sertraline", "fluoxetine", "escitalopram"] },
    { kind: "충돌", other: "ACE 억제제·ARB·이뇨제(혈압약)", why: "혈압약 효과 감소, 신장 기능 저하", match: [] },
    { kind: "충돌", other: "알코올(음주)", why: "위장 출혈 위험 증가", match: [] },
  ],
  aspirin: [{ kind: "충돌", other: "ibuprofen", why: "저용량 아스피린의 심혈관 보호 효과 방해 가능", match: ["ibuprofen"] }],
  diphenhydramine: ANTIHIST_ROWS,
  chlorpheniramine: ANTIHIST_ROWS,
  cetirizine: ANTIHIST_ROWS,
  loratadine: [{ kind: "효능 중복", other: "다른 항히스타민제", why: "부작용 증가", match: ANTIHIST }],
  pseudoephedrine: [
    { kind: "효능 중복", other: "phenylephrine 등 다른 비충혈 제거제", why: "혈압 상승·심계항진", match: ["phenylephrine", "pseudoephedrine"] },
    { kind: "충돌", other: "MAO 억제제", why: "고혈압 위기 위험", match: ["selegiline", "phenelzine"] },
  ],
  caffeine: [{ kind: "효능 중복", other: "카페인 함유 진통제·커피·에너지음료", why: "불면·심계항진", match: ["caffeine"] }],
  omeprazole: [{ kind: "충돌", other: "clopidogrel", why: "clopidogrel 효과 감소 가능", match: ["clopidogrel"] }],
};

export function referenceFor(eng) {
  const n = (eng || "").toLowerCase();
  return [...(TABLE[n] ?? []), ...(NSAIDS.includes(n) ? TABLE._nsaid : [])];
}
