'use strict';

const $ = id => document.getElementById(id);
const plot = createPlot($('plot'), $('coords'));
const presets = [
  [[1, 0, -1, 0], 'Три корня', 'Three roots'],
  [[1, 0, -3, 2], 'Касание', 'Tangency'],
  [[1, 0, 0, -2], 'Кубический корень', 'Cube root'],
  [[0, 1, 0, -4], 'Парабола', 'Parabola'],
  [[0, 1, 0, 1], 'Нет корней', 'No roots'],
];
let p = [...presets[0][0]];
let lang = 'ru';
let result, grid;
const t = (ru, en) => lang === 'ru' ? ru : en;
const fmt = (x, digits = 6) => Number(x.toPrecision(digits)).toString().replace('-', '−');
const same = (a, b) => a.every((n, i) => n === b[i]);

function make(tag, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

function equation() {
  let text = '';
  p.forEach((value, i) => {
    if (!value) return;
    const sign = value < 0 ? '−' : '+';
    text += text ? ' ' + sign + ' ' : (value < 0 ? sign : '');
    if (Math.abs(value) !== 1 || i === 3) text += Math.abs(value);
    text += ['x³', 'x²', 'x', ''][i];
  });
  return text || '0';
}

const presetButtons = presets.map(([values]) => {
  const button = make('button');
  button.onclick = () => { p = [...values]; render(); };
  $('presets').append(button);
  return button;
});

const fields = [...'abcd'].map((letter, i) => {
  const row = make('div');
  const name = make('label', letter);
  const range = make('input');
  const number = make('input');
  name.htmlFor = range.id = 'range-' + letter;
  range.type = 'range';
  number.type = 'number';
  number.min = -RootLab.LIMIT;
  number.max = RootLab.LIMIT;
  number.step = range.step = 1;
  number.setAttribute('aria-label', letter);
  number.setAttribute('aria-describedby', 'limits');
  range.oninput = () => { p[i] = range.valueAsNumber; render(); };
  number.oninput = () => {
    if (number.value && number.validity.valid) {
      p[i] = number.valueAsNumber;
      render();
    }
  };
  number.onchange = number.onblur = () => { number.value = p[i]; };
  row.append(name, range, number);
  $('sliders').append(row);
  return { range, number };
});

function render() {
  result = RootLab.solve(p);
  grid = RootLab.gridCount(p);
  const n = result.roots.length;
  const all = result.kind === 'all';
  $('equation').textContent = 'y = ' + equation();
  $('plot').setAttribute('aria-label', $('equation').textContent + '. ' +
    t('Стрелки двигают график, плюс и минус меняют масштаб.', 'Use arrows to pan, plus and minus to zoom.'));
  fields.forEach(({ range, number }, i) => {
    const limit = Math.max(10, Math.abs(p[i]));
    range.min = -limit;
    range.max = limit;
    range.value = p[i];
    if (document.activeElement !== number) number.value = p[i];
    range.style.setProperty('--end', (p[i] / limit + 1) * 50 + '%');
  });
  presetButtons.forEach((button, i) => {
    button.textContent = t(presets[i][1], presets[i][2]);
    button.setAttribute('aria-pressed', same(p, presets[i][0]));
  });
  const roots = $('roots');
  roots.replaceChildren();
  $('count').textContent = all ? '∞' : n;
  if (!n) {
    roots.append(make('p', all ? t('Любое число', 'All real numbers') : t('Нет действительных корней', 'No real roots')));
  }
  result.roots.forEach(({ value, multiplicity }, i) => {
    const item = make('div');
    const sub = 'x' + '₁₂₃'[i];
    const label = make('span', sub + (multiplicity > 1 ? t(' · кратность ', ' · order ') + multiplicity : ''));
    const number = make('strong', fmt(value));
    if (number.textContent.length > 5) number.classList.add('long');
    number.title = fmt(value, 13);
    item.append(label, number);
    roots.append(item);
  });
  const missed = n - grid;
  $('compareTitle').textContent = all
    ? t('Равенство верно при любом x', 'The identity holds for every x')
    : missed > 0
      ? t('Поиск по сетке пропустил корни', 'The grid search missed roots')
      : t('Сравнение методов', 'Compare the methods');
  $('compareText').textContent = all
    ? t('Все коэффициенты равны нулю. График совпадает с осью x.', 'All coefficients are zero. The graph lies on the x-axis.')
    : t('На 40 000 отрезках найдено ' + grid + ' из ' + n + '. ',
        'A scan of 40,000 intervals found ' + grid + ' of ' + n + '. ') +
      (missed > 0
        ? t('Смена знака не всегда видна между соседними точками.', 'Two adjacent values need not have opposite signs at a root.')
        : t('Оба метода дали одинаковое число корней.', 'Both methods found the same number of roots.'));
  if (!all && !n && !grid) {
    $('compareText').textContent = t('Оба метода не нашли действительных корней.',
      'Neither method found real roots.');
  } else if (grid > n) {
    $('compareText').textContent = t('Сетка обнаружила больше смен знака, чем найдено корней. Вблизи нуля возможно влияние округления.',
      'The grid found extra sign changes. Rounding near zero can affect this comparison.');
  }
  plot.update(p, result);
}

function language(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.title = 'RootLab · ' + t('Корни уравнения', 'Equation roots');
  for (const node of document.querySelectorAll('[data-en]')) {
    node.dataset.ru ??= node.textContent;
    node.textContent = t(node.dataset.ru, node.dataset.en);
  }
  for (const button of document.querySelectorAll('[data-lang]')) {
    button.setAttribute('aria-pressed', button.dataset.lang === lang);
  }
  render();
}

function showTrace(root) {
  const { trace } = root;
  const input = $('step');
  input.max = trace.length;
  input.value = 1;
  input.oninput = () => {
    const i = input.valueAsNumber - 1;
    const { left, right, mid, y } = trace[i];
    $('stepText').textContent = t('Шаг ', 'Step ') + (i + 1) + ' / ' + trace.length;
    $('lo').textContent = fmt(left, 14);
    $('mid').textContent = fmt(mid, 14);
    $('hi').textContent = fmt(right, 14);
    const next = trace[i + 1];
    const action = !next
      ? t('Готово. Получили x ≈ ', 'Done. Found x ≈ ') + fmt(root.value, 12)
      : next.left === mid
        ? t('Берём правую половину.', 'Keep the right half.')
        : t('Берём левую половину.', 'Keep the left half.');
    $('reason').textContent = 'f(' + fmt(mid) + ') ≈ ' + fmt(y) + '. ' + action;
  };
  input.oninput();
}

function explain() {
  $('detailFormula').textContent = equation() + ' = 0';
  $('gridMethod').textContent = t(
    'Сканируем от −1000 до 1000 с шагом 0,05. Считаем только пары, где f(a) · f(b) < 0. Если в узле ровно ноль, произведение тоже ноль. В точке касания знак вообще может не измениться.',
    'Scan from −1000 to 1000 in steps of 0.05. Count only pairs with f(a) · f(b) < 0. A root exactly on a grid point makes the product zero. At a tangency the sign may never change.'
  ) + (!p[0] ? t(' Для степеней ниже трёх сетка показана для сравнения. Исходный Java-код использует формулы.', 'Below degree three the grid is illustrative. The original Java code uses formulas.') : '');
  let method;
  if (p[0]) {
    method = result.roots.some(r => r.multiplicity > 1)
      ? t('Дискриминант кубического многочлена равен нулю. Находим общий корень многочлена и производной. Если корень двойной, оставшийся корень вычисляем по сумме корней −b/a.',
          'The cubic discriminant is zero. Find the common root of the polynomial and its derivative. For a double root, use the sum of roots −b/a to get the remaining one.')
      : t('Граница Коши ограничивает область поиска. Нули производной делят её на участки монотонности. На каждом отрезке с разными знаками на концах ищем корень делением пополам.',
          'The Cauchy bound limits the search. Zeros of the derivative split the interval into monotone segments. Bisect each segment with opposite signs at the ends.');
    if (result.stationary.length) method += '  f′(x) = 0 → x ≈ ' + result.stationary.map(x => fmt(x)).join(', ') + '.';
  } else if (p[1]) {
    const disc = p[2] ** 2 - 4 * p[1] * p[3];
    method = t('Осталось квадратное уравнение. ', 'This is a quadratic. ') +
      'D = c² − 4bd = ' + fmt(disc) + '. ' +
      (disc < 0 ? t('Действительных корней нет.', 'There are no real roots.')
        : disc === 0 ? t('Есть один двойной корень.', 'There is one double root.')
          : t('Есть два разных корня.', 'There are two distinct roots.'));
  } else {
    method = p[2] ? 'x = −d / c = ' + fmt(-p[3] / p[2]) : t('Постоянная равна нулю только при d = 0.', 'A constant is zero only when d = 0.');
  }
  $('solutionMethod').textContent = method;
  const traced = result.roots.filter(root => root.trace.length);
  $('walk').hidden = !traced.length;
  $('choices').replaceChildren();
  for (const root of traced) {
    const button = make('button', 'x ≈ ' + fmt(root.value));
    button.onclick = () => {
      for (const option of $('choices').children) option.setAttribute('aria-pressed', option === button);
      showTrace(root);
    };
    $('choices').append(button);
  }
  $('choices').firstElementChild?.click();
  $('details').showModal();
  $('details').scrollTop = 0;
}

for (const button of document.querySelectorAll('[data-lang]')) button.onclick = () => language(button.dataset.lang);
$('out').onclick = () => plot.zoom(1.35);
$('in').onclick = () => plot.zoom(1 / 1.35);
$('fit').onclick = plot.center;
$('reset').onclick = () => { p = [...presets[0][0]]; render(); };
$('explain').onclick = explain;
$('close').onclick = () => $('details').close();
language('ru');
