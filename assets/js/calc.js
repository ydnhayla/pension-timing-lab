/* 국민연금 수령 시기 계산소 — 계산 엔진 (2026년 12월 기준)
 * 근거: 국민연금법 제61~63조, 국민연금공단 「2026 국민연금 100문 100답」, 보건복지부 국민연금 급여 안내
 *  - 출생연도별 노령연금 지급개시연령: ~1952년 60세, 1953~56년 61세, 1957~60년 62세, 1961~64년 63세, 1965~68년 64세, 1969년~ 65세
 *  - 조기노령연금: 1개월 0.5%(1년 6%) 감액, 최대 5년(60개월) 30% 감액, 부양가족연금은 감액 제외
 *  - 연기연금: 1개월 0.6%(1년 7.2%) 가산, 최대 5년(60개월) 36% 가산, 부양가족연금은 가산 제외
 *  - 2026년 A값 3,193,511원 / 소득활동 감액 기준 A값+200만원 = 5,193,511원(2026.6.17. 시행)
 *  - 2026년 부양가족연금: 배우자 연 306,630원, 자녀·부모 연 204,360원
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PensionTiming = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RULES = {
    year: 2026,
    aValue: 3193511,
    incomeLimitAdd: 2000000,
    spouseYear: 306630,
    parentYear: 204360,
    earlyRateMonth: 0.005,
    lateRateMonth: 0.006,
    maxMonths: 60,
    minYears: 10
  };

  function num(v, fallback) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (v === null || v === undefined) return fallback || 0;
    var n = Number(String(v).replace(/[^0-9.-]/g, ''));
    return isFinite(n) ? n : (fallback || 0);
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /** 출생연도별 노령연금 지급개시연령 */
  function normalAge(birthYear) {
    var y = num(birthYear, 1964);
    if (y <= 1952) return 60;
    if (y <= 1956) return 61;
    if (y <= 1960) return 62;
    if (y <= 1964) return 63;
    if (y <= 1968) return 64;
    return 65;
  }

  function earlyEarliestAge(birthYear) { return normalAge(birthYear) - 5; }

  /** 지급 개시 연월: 생일이 속한 달의 다음 달부터 (예: 1964년 5월생·63세 → 2027년 6월) */
  function startYM(birthYear, birthMonth, startAge) {
    var y = num(birthYear, 1964) + num(startAge, 63);
    var m = num(birthMonth, 1) + 1;
    if (m > 12) { m -= 12; y += 1; }
    return { year: y, month: m };
  }

  function ymText(ym) { return ym.year + '년 ' + ym.month + '월'; }

  /** 정규화: 입력값이 범위를 벗어나면 안전한 값으로 */
  function normalize(input) {
    var i = input || {};
    var birthYear = clamp(Math.round(num(i.birthYear, 1964)), 1930, 2012);
    var birthMonth = clamp(Math.round(num(i.birthMonth, 1)), 1, 12);
    var basic = clamp(Math.round(num(i.basic, 1000000)), 0, 20000000);
    var family = 0;
    if (i.spouse) family += RULES.spouseYear;
    if (i.parent) family += RULES.parentYear;
    if (i.children) family += RULES.parentYear * clamp(Math.round(num(i.children, 0)), 0, 4);
    var compareAge = clamp(Math.round(num(i.compareAge, 85)), normalAge(birthYear), 110);
    return { birthYear: birthYear, birthMonth: birthMonth, basic: basic, family: family, compareAge: compareAge };
  }

  /** 한 옵션의 월 연금액 (부양가족연금은 감액·가산 제외) */
  function monthly(basic, family, earlyYears, lateYears) {
    var monthsEarly = clamp(Math.abs(earlyYears || 0), 0, 5) * 12;
    var monthsLate = clamp(lateYears || 0, 0, 5) * 12;
    var rate = 1 - RULES.earlyRateMonth * monthsEarly + RULES.lateRateMonth * monthsLate;
    var adjusted = Math.round(basic * rate);
    return { rate: rate, adjusted: adjusted, family: family, total: adjusted + family };
  }

  /** 옵션 목록: earlyYears 0~5 또는 lateYears 0~5 (둘 중 하나만) */
  function optionList(birthYear, basic, family) {
    var n = normalAge(birthYear);
    var list = [];
    for (var e = 5; e >= 1; e--) list.push(makeOption(-e, 0, n, basic, family));
    list.push(makeOption(0, 0, n, basic, family));
    for (var l = 1; l <= 5; l++) list.push(makeOption(0, l, n, basic, family));
    return list;
  }

  function makeOption(earlyYears, lateYears, normal, basic, family) {
    var m = monthly(basic, family, earlyYears, lateYears);
    var startAge = normal + earlyYears + lateYears;
    var id = earlyYears < 0 ? ('e' + (-earlyYears)) : (lateYears > 0 ? ('l' + lateYears) : 'n');
    return {
      id: id, earlyYears: earlyYears, lateYears: lateYears,
      startAge: startAge, rate: m.rate, adjusted: m.adjusted, family: m.family, monthly: m.total,
      diff: m.total - (basic + family),
      label: earlyYears < 0 ? (Math.abs(earlyYears) + '년 조기') : (lateYears > 0 ? (lateYears + '년 연기') : '정상 수령')
    };
  }

  /** 정상 수령 대비 손익분기 나이 (연 단위, 소수 첫째 자리) */
  function breakEvenAge(opt, normalMonthly, normalAgeValue) {
    if (opt.earlyYears < 0) {
      var gapE = normalMonthly - opt.monthly;
      if (gapE <= 0) return null;
      var tE = (opt.monthly * (-opt.earlyYears)) / gapE; // 정상 개시 후 지나는 햇수
      return Math.round((normalAgeValue + tE) * 10) / 10;
    }
    if (opt.lateYears > 0) {
      var gapL = opt.monthly - normalMonthly;
      if (gapL <= 0) return null;
      var tL = (normalMonthly * opt.lateYears) / gapL;
      return Math.round((normalAgeValue + opt.lateYears + tL) * 10) / 10;
    }
    return null;
  }

  /** 시작 나이 ~ 기준 나이까지 누적 수령액 (연 단위, 시작 달 포함) */
  function cumulative(opt, compareAge) {
    var months = Math.max(0, (compareAge - opt.startAge) * 12);
    return months * opt.monthly;
  }

  /** 전체 계산 */
  function build(input) {
    var p = normalize(input);
    var normal = normalAge(p.birthYear);
    var normalOpt = null;
    var normalMonthly = monthly(p.basic, p.family, 0, 0).total;
    var list = optionList(p.birthYear, p.basic, p.family);
    list.forEach(function (o) {
      o.startYM = startYM(p.birthYear, p.birthMonth, o.startAge);
      o.breakEven = breakEvenAge(o, normalMonthly, normal);
      o.cumulative = cumulative(o, p.compareAge);
      if (o.id === 'n') normalOpt = o;
    });
    var best = null;
    list.forEach(function (o) { if (best === null || o.cumulative > best.cumulative) best = o; });

    // 조기수령 소득요건 안내용
    var earlyAllowedAge = earlyEarliestAge(p.birthYear);

    return {
      input: p,
      rules: RULES,
      normalAge: normal,
      earliestAge: earlyAllowedAge,
      options: list,
      best: best,
      totalAtCompare: normalOpt.cumulative
    };
  }

  function won(n) {
    var v = Math.round(num(n, 0));
    return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  return {
    RULES: RULES,
    normalAge: normalAge,
    earlyEarliestAge: earlyEarliestAge,
    startYM: startYM,
    ymText: ymText,
    monthly: monthly,
    optionList: optionList,
    breakEvenAge: breakEvenAge,
    cumulative: cumulative,
    normalize: normalize,
    build: build,
    won: won
  };
});
