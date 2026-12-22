/* 국민연금 수령 시기 계산소 — 계산 엔진 단위 테스트 (python3 tests/run.py) */
'use strict';

var L = (typeof module === 'object' && module.exports) ? module.exports : require('../assets/js/calc.js');

var pass = 0;
var fails = [];
function ok(name, cond, got) {
  if (cond) { pass++; return; }
  fails.push(name + (got !== undefined ? ' (got: ' + JSON.stringify(got) + ')' : ''));
}
function eq(name, got, want) { ok(name + ' → ' + want, got === want, got); }
function near(name, got, want) { ok(name + ' ≈ ' + want, Math.abs(got - want) < 0.11, got); }

/* ---------- 출생연도별 지급개시연령 ---------- */
eq('1952년생 정상 60세', L.normalAge(1952), 60);
eq('1953년생 정상 61세', L.normalAge(1953), 61);
eq('1956년생 정상 61세', L.normalAge(1956), 61);
eq('1957년생 정상 62세', L.normalAge(1957), 62);
eq('1960년생 정상 62세', L.normalAge(1960), 62);
eq('1961년생 정상 63세', L.normalAge(1961), 63);
eq('1964년생 정상 63세', L.normalAge(1964), 63);
eq('1965년생 정상 64세', L.normalAge(1965), 64);
eq('1968년생 정상 64세', L.normalAge(1968), 64);
eq('1969년생 정상 65세', L.normalAge(1969), 65);
eq('1977년생 정상 65세', L.normalAge(1977), 65);
eq('1964년생 조기 최저 58세', L.earlyEarliestAge(1964), 58);

/* ---------- 지급 개시 연월 ---------- */
var s1 = L.startYM(1964, 5, 63);
eq('1964년 5월생 63세 시작 연', s1.year, 2027);
eq('1964년 5월생 63세 시작 월(생일 다음 달)', s1.month, 6);
var s2 = L.startYM(1964, 12, 63);
eq('1964년 12월생 시작 연', s2.year, 2028);
eq('1964년 12월생 시작 월', s2.month, 1);
var s3 = L.startYM(1969, 1, 60);
eq('1969년 1월생 60세 조기 시작 연', s3.year, 2029);
eq('1969년 1월생 60세 조기 시작 월', s3.month, 2);

/* ---------- 월 연금액 ---------- */
var m0 = L.monthly(1000000, 0, 0, 0);
eq('정상 지급률 100%', m0.rate, 1);
eq('정상 월 100만원', m0.total, 1000000);
var e5 = L.monthly(1000000, 0, 5, 0);
near('5년 조기 지급률 70%', e5.rate, 0.7);
eq('5년 조기 월 70만원', e5.total, 700000);
var e3 = L.monthly(1000000, 0, 3, 0);
eq('3년 조기 지급률 82%', Math.round(e3.rate * 100), 82);
var l5 = L.monthly(1000000, 0, 0, 5);
near('5년 연기 지급률 136%', l5.rate, 1.36);
eq('5년 연기 월 136만원', l5.total, 1360000);
var l1 = L.monthly(1000000, 0, 0, 1);
eq('1년 연기 지급률 107.2%', Math.round(l1.rate * 1000), 1072);

/* 부양가족연금은 감액·가산 대상에서 제외 */
var famE = L.monthly(1000000, 306630, 5, 0);
eq('5년 조기: 기본연금만 30% 감액 + 부양가족 전액', famE.total, 700000 + 306630);
var famL = L.monthly(1000000, 510990, 0, 5);
eq('5년 연기: 기본연금만 36% 가산 + 부양가족 그대로', famL.total, 1360000 + 510990);

/* ---------- 옵션 목록 ---------- */
var opts = L.optionList(1964, 1000000, 0);
eq('옵션 개수 11개 (조기 5·정상·연기 5)', opts.length, 11);
eq('첫 옵션은 5년 조기', opts[0].id, 'e5');
eq('6번째 옵션은 정상', opts[5].id, 'n');
eq('마지막 옵션은 5년 연기', opts[10].id, 'l5');
eq('정상 시작 나이 63세', opts[5].startAge, 63);
eq('5년 조기 시작 나이 58세', opts[0].startAge, 58);
eq('5년 연기 시작 나이 68세', opts[10].startAge, 68);

/* ---------- 손익분기 ---------- */
var n4 = opts[5].monthly;
near('5년 조기 vs 정상 손익분기 74.7세', L.breakEvenAge(opts[0], n4, 63), 74.7);
near('1년 조기 vs 정상 손익분기 78.7세', L.breakEvenAge(opts[4], n4, 63), 78.7);
near('5년 연기 vs 정상 손익분기 81.9세', L.breakEvenAge(opts[10], n4, 63), 81.9);
near('1년 연기 vs 정상 손익분기 77.9세', L.breakEvenAge(opts[6], n4, 63), 77.9);
eq('정상은 손익분기 없음', L.breakEvenAge(opts[5], n4, 63), null);

/* ---------- 누적 수령액 ---------- */
eq('정상 85세까지 22년×12개월', L.cumulative(opts[5], 85), 22 * 12 * 1000000);
eq('5년 조기 85세까지 27년×12개월×70만', L.cumulative(opts[0], 85), 27 * 12 * 700000);
eq('5년 연기 85세까지 17년×12개월×136만', L.cumulative(opts[10], 85), 17 * 12 * 1360000);

/* ---------- build ---------- */
var b = L.build({ birthYear: 1964, birthMonth: 5, basic: 1000000, compareAge: 85 });
eq('build 정상 나이', b.normalAge, 63);
eq('build 조기 최저 나이', b.earliestAge, 58);
eq('build 옵션 11개', b.options.length, 11);
eq('build 정상 시작 연월', b.options[5].startYM.year + '-' + b.options[5].startYM.month, '2027-6');
ok('build 최고 누적 옵션 존재', !!b.best);
eq('85세까지 최고 누적은 4년 연기', b.best.id, 'l4');
eq('build 기준 나이에서 정상 누적', b.totalAtCompare, 22 * 12 * 1000000);

/* ---------- normalize ---------- */
var nn = L.normalize({ birthYear: 1900, birthMonth: 0, basic: -500, compareAge: 50 });
eq('출생연도 하한 1930', nn.birthYear, 1930);
eq('출생월 보정 1', nn.birthMonth, 1);
eq('월 연금액 하한 0', nn.basic, 0);
ok('기준 나이는 정상 나이 이상', nn.compareAge >= L.normalAge(nn.birthYear));

var nf = L.normalize({ birthYear: 1964, spouse: true, parent: true, children: 2 });
eq('부양가족연금 배우자+부모+자녀2', nf.family, 306630 + 204360 + 204360 * 2);

var nbig = L.normalize({ birthYear: 3000, basic: 999999999 });
eq('출생연도 상한 2012', nbig.birthYear, 2012);
eq('연금액 상한 2,000만원', nbig.basic, 20000000);

/* ---------- won ---------- */
eq('won 1,000,000원', L.won(1000000), '1,000,000원');
eq('won 0원', L.won(0), '0원');

if (fails.length) {
  console.log('\nFAILED ' + fails.length + ' / PASS ' + pass);
  fails.forEach(function (f) { console.log('  - ' + f); });
  throw new Error('tests failed');
}
console.log('PASS ' + pass + ' / 0 failed');
