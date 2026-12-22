/* 국민연금 수령 시기 계산소 — 화면 조작 (2026년 12월 기준) */
(function () {
  'use strict';
  var L = window.PensionTiming;
  var KEY = 'pensionTimingLab.v1';
  var DEFAULTS = { birthYear: 1964, birthMonth: 5, basic: '1,000,000', spouse: false, parent: false, children: 0, compareAge: 85, option: 'n' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

  function readForm() {
    return {
      birthYear: Number($('birthYear').value || 1964),
      birthMonth: Number($('birthMonth').value || 1),
      basic: $('basic').value,
      spouse: $('spouse').checked,
      parent: $('parent').checked,
      children: Number($('children').value || 0),
      compareAge: Number($('compareAge').value || 85),
      option: $('optSelect') ? $('optSelect').value : 'n'
    };
  }

  function saveForm() {
    try { localStorage.setItem(KEY, JSON.stringify(readForm())); } catch (e) {}
  }

  function restoreForm() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!saved) return;
      var s = Object.assign({}, DEFAULTS, saved);
      $('birthYear').value = s.birthYear;
      $('birthMonth').value = s.birthMonth;
      $('basic').value = s.basic;
      $('spouse').checked = !!s.spouse;
      $('parent').checked = !!s.parent;
      $('children').value = s.children || 0;
      $('compareAge').value = s.compareAge || 85;
      if ($('optSelect')) $('optSelect').value = s.option || 'n';
    } catch (e) {}
  }

  function moneyShort(n) {
    var eok = n / 100000000;
    if (eok >= 1) return eok.toFixed(2).replace(/0$/, '') + '억 원';
    var man = n / 10000;
    return Math.round(man).toLocaleString('ko-KR') + '만 원';
  }

  function optionTitle(o) {
    if (o.earlyYears < 0) return Math.abs(o.earlyYears) + '년 일찍 (조기)';
    if (o.lateYears > 0) return o.lateYears + '년 늦게 (연기)';
    return '정상 수령';
  }

  function render() {
    var raw = readForm();
    var res = L.build(raw);
    var p = res.input;
    var opts = res.options;
    var sel = opts.filter(function (o) { return o.id === raw.option; })[0] || opts[5];
    saveForm();

    // 연령 안내
    var normalYM = L.startYM(p.birthYear, p.birthMonth, res.normalAge);
    var earlyYM = L.startYM(p.birthYear, p.birthMonth, res.earliestAge);
    $('ageNote').innerHTML = '<b>' + p.birthYear + '년 ' + p.birthMonth + '월생</b> → 정상 수령 <b>만 ' + res.normalAge + '세</b>(' + normalYM.year + '년 ' + normalYM.month + '월~), 조기 최저 <b>만 ' + res.earliestAge + '세</b>(' + earlyYM.year + '년 ' + earlyYM.month + '월~)';

    // 옵션 선택 상자 채우기
    var selEl = $('optSelect');
    if (selEl && selEl.options.length !== opts.length) {
      selEl.innerHTML = '';
      opts.forEach(function (o) {
        var op = document.createElement('option');
        op.value = o.id;
        op.textContent = optionTitle(o) + ' · 만 ' + o.startAge + '세부터 · 월 ' + L.won(o.monthly);
        selEl.appendChild(op);
      });
      selEl.value = sel.id;
    }

    // 요약
    $('sum').innerHTML = '<span class="sb-big">' + optionTitle(sel) + ' · 만 ' + sel.startAge + '세</span>';
    $('sumSub').innerHTML = sel.startYM.year + '년 ' + sel.startYM.month + '월부터 월 <b>' + L.won(sel.monthly) + '</b>' +
      ' (' + (sel.diff >= 0 ? '정상보다 월 ' + L.won(sel.diff) + ' 많음' : '정상보다 월 ' + L.won(-sel.diff) + ' 적음') + ')' +
      '<br>' + p.compareAge + '세까지 누적 <b>' + moneyShort(sel.cumulative) + '</b>' + (sel.breakEven ? ' · 정상 대비 손익분기 <b>만 ' + sel.breakEven + '세</b>' : '');

    var chips = $('sumChips');
    chips.innerHTML = '';
    chips.appendChild(el('span', 'chip', '<b>' + Math.round(sel.rate * 1000) / 10 + '%</b> 지급률'));
    chips.appendChild(el('span', 'chip', '<b>만 ' + res.normalAge + '세</b> 정상 수령'));
    chips.appendChild(el('span', 'chip', '<b>만 ' + res.earliestAge + '세</b> 조기 최저'));
    chips.appendChild(el('span', 'chip', '<b>' + res.best.startAge + '세</b> 기준 ' + p.compareAge + '세 최고 누적'));
    chips.appendChild(el('span', 'chip', '<b>A값 ' + L.won(res.rules.aValue) + '</b> 2026년'));

    // 선택 옵션 상세
    var kv = $('optDetail');
    kv.innerHTML = '';
    function row(dt, dd, cls) { kv.appendChild(el('div', 'kv-row' + (cls ? ' ' + cls : ''), '<dt>' + dt + '</dt><dd' + (cls === 'em' ? ' class="em"' : '') + '>' + dd + '</dd>')); }
    row('기본연금액', L.won(p.basic));
    row('지급률', (Math.round(sel.rate * 1000) / 10) + '% (' + (sel.earlyYears < 0 ? '연 6%씩 감액' : sel.lateYears > 0 ? '연 7.2%씩 가산' : '변동 없음') + ')');
    row('조정 후 기본연금', L.won(sel.adjusted));
    row('부양가족연금(조정 제외)', L.won(sel.family), 'minor');
    row('월 수령액', L.won(sel.monthly), 'em');
    row('지급 개시', '만 ' + sel.startAge + '세 · ' + sel.startYM.year + '년 ' + sel.startYM.month + '월');
    row(p.compareAge + '세까지 누적', L.won(sel.cumulative));
    row('정상 수령 대비 손익분기', sel.breakEven ? '만 ' + sel.breakEven + '세' : '—');
    row('정상 수령 시 월 수령액', L.won(opts[5].monthly), 'minor');

    // 막대 비교 (기준 나이까지 누적)
    var wrap = $('bars');
    wrap.innerHTML = '';
    var maxC = Math.max.apply(null, opts.map(function (o) { return o.cumulative; })) || 1;
    opts.forEach(function (o) {
      var rowEl = el('div', 'scorebar');
      rowEl.innerHTML = '<div class="scorebar__top"><span class="scorebar__label">' + esc(optionTitle(o)) + ' · 만 ' + o.startAge + '세</span>' +
        '<span class="scorebar__val">월 ' + L.won(o.monthly) + ' · 누적 <b>' + moneyShort(o.cumulative) + '</b></span></div>' +
        '<div class="scorebar__track"><span class="scorebar__fill" style="width:' + (o.cumulative / maxC * 100).toFixed(1) + '%;' + (o.id === sel.id ? '' : 'opacity:.45') + '"></span></div>';
      if (o.id === sel.id) rowEl.style.outline = '2px solid var(--red)';
      if (o.id === res.best.id) rowEl.querySelector('.scorebar__label').insertAdjacentHTML('beforeend', ' <span class="badge">최고 누적</span>');
      wrap.appendChild(rowEl);
    });

    // 옵션 표
    var tb = $('optTable');
    tb.innerHTML = '';
    opts.forEach(function (o) {
      var tr = document.createElement('tr');
      if (o.id === sel.id) tr.className = 'hl';
      tr.innerHTML = '<th scope="row">' + esc(optionTitle(o)) + '</th><td class="num">만 ' + o.startAge + '세</td><td class="num">' + o.startYM.year + '.' + o.startYM.month + '</td>' +
        '<td class="num">' + (Math.round(o.rate * 1000) / 10) + '%</td><td class="num">' + L.won(o.monthly) + '</td>' +
        '<td class="num">' + L.won(o.cumulative) + '</td><td class="num">' + (o.breakEven ? '만 ' + o.breakEven + '세' : '—') + '</td>';
      tb.appendChild(tr);
    });

    // 소득 기준 안내
    $('incomeNote').innerHTML = '조기노령연금은 <b>가입기간 10년 이상</b>, 월평균소득금액이 A값(<b>' + L.won(res.rules.aValue) + '</b>, 2026년) 이하일 때 받을 수 있고, 받는 중 A값을 넘는 소득이 생기면 그 기간 지급이 정지됩니다. ' +
      '정상 수령 후 5년간 소득활동 감액 기준은 <b>A값+200만 원 = ' + L.won(res.rules.aValue + res.rules.incomeLimitAdd) + '</b> 이상(2026.6.17. 시행)입니다.';
  }

  function fillDemo() {
    $('birthYear').value = 1964; $('birthMonth').value = 5; $('basic').value = '1,000,000';
    $('spouse').checked = true; $('parent').checked = false; $('children').value = 0; $('compareAge').value = 85;
    if ($('optSelect')) $('optSelect').value = 'n';
    render();
    toast('1964년 5월생 · 월 100만 원 예시로 채웠습니다');
  }

  function reset() {
    $('birthYear').value = ''; $('birthMonth').value = '1'; $('basic').value = ''; $('spouse').checked = false; $('parent').checked = false; $('children').value = 0; $('compareAge').value = 85;
    if ($('optSelect')) $('optSelect').value = 'n';
    try { localStorage.removeItem(KEY); } catch (e) {}
    render();
    toast('초기화했습니다');
  }

  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._tm); toast._tm = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function copyResult() {
    var res = L.build(readForm());
    var sel = res.options.filter(function (o) { return o.id === readForm().option; })[0] || res.options[5];
    var text = '국민연금 수령 시기 계산 결과 (' + res.input.birthYear + '년 ' + res.input.birthMonth + '월생)\n' +
      '· 정상 수령: 만 ' + res.normalAge + '세\n' +
      '· 선택: ' + optionTitle(sel) + ' · 만 ' + sel.startAge + '세(' + sel.startYM.year + '년 ' + sel.startYM.month + '월)부터\n' +
      '· 월 수령액: ' + L.won(sel.monthly) + ' (지급률 ' + Math.round(sel.rate * 1000) / 10 + '%)\n' +
      '· ' + res.input.compareAge + '세까지 누적: ' + L.won(sel.cumulative) + '\n' +
      '· 정상 대비 손익분기: ' + (sel.breakEven ? '만 ' + sel.breakEven + '세' : '—') + '\n' +
      '· 2026년 A값 ' + L.won(res.rules.aValue) + ' 기준 · 참고용';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('결과를 복사했습니다'); }, function () { toast('복사에 실패했습니다'); });
    } else { toast('이 브라우저에서는 복사를 지원하지 않습니다'); }
  }

  document.addEventListener('DOMContentLoaded', function () {
    restoreForm();
    render();
    var form = $('form');
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    $('demo').addEventListener('click', fillDemo);
    $('reset').addEventListener('click', reset);
    $('print').addEventListener('click', function () { window.print(); });
    $('copy').addEventListener('click', copyResult);
    var money = document.querySelectorAll('input.money');
    Array.prototype.forEach.call(money, function (inp) {
      inp.addEventListener('blur', function () {
        var v = Number(String(inp.value).replace(/[^0-9]/g, '')) || 0;
        inp.value = v.toLocaleString('ko-KR');
      });
    });
  });
})();
