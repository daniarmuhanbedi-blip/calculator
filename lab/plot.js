'use strict';

function createPlot(svg, output) {
  const ns = 'http://www.w3.org/2000/svg';
  let p, result, view, full, drag;
  const size = () => [svg.clientWidth, svg.clientHeight];
  const value = x => RootLab.evaluate(p, x);
  const label = n => Number(n.toPrecision(5)).toString().replace('-', '−');

  function add(name, attrs, text, parent = svg) {
    const node = document.createElementNS(ns, name);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  function ticks(low, high, pixels) {
    const raw = (high - low) / Math.max(3, pixels / 66);
    const order = 10 ** Math.floor(Math.log10(raw));
    const step = order * [1, 2, 2.5, 5, 10].find(n => n * order >= raw);
    const ticks = [];
    for (let i = Math.ceil(low / step); i <= high / step && ticks.length < 100; i++) {
      ticks.push(i * step);
    }
    return ticks;
  }

  function extent() {
    const points = [0, ...result.roots.map(r => r.value), ...result.stationary];
    const min = Math.min(...points), max = Math.max(...points);
    const cx = (min + max) / 2;
    const dx = Math.max(1.85, (max - min) * 0.82);
    const peak = Math.max(...result.stationary.map(x => Math.abs(value(x))), Math.abs(value(0)));
    const dy = Math.max(1, peak * 1.55, Math.abs(value(cx - dx * 0.69)) * 1.1,
                        Math.abs(value(cx + dx * 0.69)) * 1.1);
    return { cx, cy: 0, dx, dy };
  }

  const X = x => (0.5 + (x - view.cx) / (2 * view.dx)) * svg.clientWidth;
  const Y = y => (0.5 - (y - view.cy) / (2 * view.dy)) * svg.clientHeight;

  function draw() {
    if (!p) return;
    const [w, h] = size();
    if (!w || !h) return;
    const { cx, cy, dx, dy } = view;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.replaceChildren();
    const x0 = X(0), y0 = Y(0);
    const xTicks = ticks(cx - dx, cx + dx, w);
    const yTicks = ticks(cy - dy, cy + dy, h);
    const grid = add('g', { class: 'gridlines' });
    for (const x of xTicks) add('path', { d: 'M' + X(x) + ' 0V' + h }, undefined, grid);
    for (const y of yTicks) add('path', { d: 'M0 ' + Y(y) + 'H' + w }, undefined, grid);
    add('path', { class: 'axes', d: 'M0 ' + y0 + 'H' + w + ' M' + x0 + ' 0V' + h });
    const axisY = Math.min(h - 6, Math.max(14, y0 + 19));
    const axisX = Math.min(w - 5, Math.max(35, x0 - 10));
    for (const x of xTicks) {
      const at = X(x);
      if (at < 12 || at > w - 22) continue;
      add('text', { x: at + (x === 0 ? -10 : 0), y: axisY }, label(x));
    }
    for (const y of yTicks) {
      const at = Y(y);
      if (y !== 0 && at > 16 && at < h - 10) {
        add('text', { x: axisX, y: at + 4, 'text-anchor': 'end' }, label(y));
      }
    }
    if (y0 > 18 && y0 < h) add('text', { x: w - 11, y: y0 - 9, class: 'axis-name' }, 'x');
    if (x0 > 0 && x0 < w - 24) add('text', { x: x0 + 13, y: 17, class: 'axis-name' }, 'y');

    // Sample by pixel column. Root positions come from the solver, never from pixels.
    const path = [];
    for (let i = 0; i <= w; i++) {
      const y = Y(value(cx + (i / w - 0.5) * 2 * dx));
      path.push((i ? 'L' : 'M') + i + ' ' + Math.min(h * 3, Math.max(-h * 2, y)).toFixed(2));
    }
    add('path', { d: path.join(''), class: 'curve' });
    if (y0 >= 0 && y0 <= h) {
      let occupied = -Infinity;
      for (const root of result.roots) {
        const at = X(root.value);
        if (at < 0 || at > w) continue;
        const text = label(root.value);
        const width = Math.max(34, text.length * 7.5 + 16);
        const left = Math.min(w - width - 4, Math.max(4, at - width / 2));
        const top = y0 < 55 ? y0 + 23 : y0 - 47;
        if (left > occupied + 4) {
          add('rect', { x: left, y: top, width, height: 26, rx: 7, class: 'root-label' });
          add('text', { x: left + width / 2, y: top + 17.5, class: 'root-text' }, text);
          occupied = left + width;
        }
        add('circle', { cx: at, cy: y0, r: 10, class: 'halo' });
        add('circle', { cx: at, cy: y0, r: 6, class: 'root' });
      }
    }
    output.textContent = 'x ···   y ···';
  }

  function zoom(factor) {
    const next = view.dx / full.dx * factor;
    if (next < 0.04 || next > 6) return;
    view.dx *= factor;
    view.dy *= factor;
    draw();
  }

  function center() {
    view = { ...full };
    draw();
  }

  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    svg.setPointerCapture(event.pointerId);
    drag = { px: event.clientX, py: event.clientY, cx: view.cx, cy: view.cy };
  });
  svg.addEventListener('lostpointercapture', () => { drag = null; });
  svg.addEventListener('pointermove', event => {
    if (drag) {
      view.cx = drag.cx - (event.clientX - drag.px) / svg.clientWidth * view.dx * 2;
      view.cy = drag.cy + (event.clientY - drag.py) / svg.clientHeight * view.dy * 2;
      draw();
    }
    const x = view.cx + ((event.clientX - svg.getBoundingClientRect().left) / svg.clientWidth - 0.5) * view.dx * 2;
    output.textContent = 'x ' + label(x) + '   y ' + label(value(x));
    svg.querySelector('.probe')?.remove();
    add('circle', { cx: X(x), cy: Y(value(x)), r: 5, class: 'probe' });
  });
  svg.addEventListener('pointerleave', () => {
    svg.querySelector('.probe')?.remove();
    output.textContent = 'x ···   y ···';
  });
  svg.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') return center();
    if (event.key === '-') return zoom(1.35);
    if (event.key === '+' || event.key === '=') return zoom(1 / 1.35);
    if (event.key === 'ArrowLeft') view.cx -= view.dx / 5;
    if (event.key === 'ArrowRight') view.cx += view.dx / 5;
    if (event.key === 'ArrowDown') view.cy -= view.dy / 5;
    if (event.key === 'ArrowUp') view.cy += view.dy / 5;
    draw();
  });
  new ResizeObserver(draw).observe(svg);
  return {
    zoom, center,
    update(coefficients, solution) {
      p = coefficients;
      result = solution;
      full = extent();
      center();
    },
  };
}
