// 자주 찾는 약의 한글 이름(제품명 포함) ↔ 영문 성분명. 없는 이름은 식약처 DUR 데이터로 보완한다.
export const KOR_TO_ENG = {
  타이레놀: "acetaminophen", 아세트아미노펜: "acetaminophen", 파라세타몰: "acetaminophen",
  애드빌: "ibuprofen", 부루펜: "ibuprofen", 이부프로펜: "ibuprofen",
  아스피린: "aspirin", 아세틸살리실산: "aspirin",
  나프록센: "naproxen", 탁센: "naproxen", 디클로페낙: "diclofenac", 케토프로펜: "ketoprofen",
  지르텍: "cetirizine", 세티리진: "cetirizine", 클라리틴: "loratadine", 로라타딘: "loratadine",
  디펜히드라민: "diphenhydramine", 클로르페니라민: "chlorpheniramine",
  슈도에페드린: "pseudoephedrine", 카페인: "caffeine",
  오메프라졸: "omeprazole", 클로피도그렐: "clopidogrel", 플라빅스: "clopidogrel",
  와파린: "warfarin", 쿠마딘: "warfarin", 심바스타틴: "simvastatin", 아토르바스타틴: "atorvastatin",
  이트라코나졸: "itraconazole", 메토트렉세이트: "methotrexate", 세르트랄린: "sertraline",
  메트포르민: "metformin", 아세톤: "acetone",
};

export const ENG_TO_KOR = Object.fromEntries(
  Object.entries(KOR_TO_ENG).reverse().map(([k, e]) => [e, k])
);
// 성분명이 대표 한글명이 되도록 덮어쓴다
Object.assign(ENG_TO_KOR, {
  acetaminophen: "아세트아미노펜", ibuprofen: "이부프로펜", aspirin: "아스피린", naproxen: "나프록센",
  cetirizine: "세티리진", loratadine: "로라타딘", clopidogrel: "클로피도그렐", warfarin: "와파린",
});

export const isKorean = (s) => /[가-힣]/.test(s);
