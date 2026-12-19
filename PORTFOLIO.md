# Python & JavaScript · Портфолио

[GitHub @daniarmuhanbedi-blip](https://github.com/daniarmuhanbedi-blip)

## [RootLab · Почему поиск пропустил три корня](https://github.com/daniarmuhanbedi-blip/calculator)

**JavaScript · SVG · Python · Node.js**

Исходный калькулятор пропускал −1, 0 и 1 для x³ − x = 0. Интерактивный график сравнивает поиск по сетке с новым алгоритмом. Пошаговый режим показывает, как деление интервала пополам уточняет ответ.

[![RootLab с графиком и тремя найденными корнями](docs/rootlab.png)](https://github.com/daniarmuhanbedi-blip/calculator)

- [Вычислительное ядро](lab/solver.js) — отдельная обработка кратных корней и поиск простых корней на участках монотонности.
- [Генератор проверок](verify.py) — Python строит многочлены из известных рациональных корней. JavaScript получает только коэффициенты.
- [Проверки](https://github.com/daniarmuhanbedi-blip/calculator/actions) — 15 685 сгенерированных случаев, модульные тесты и проверка интерфейса.

[Скачать RootLab](https://github.com/daniarmuhanbedi-blip/calculator/archive/refs/heads/main.zip) · Распаковать и открыть `index.html` в браузере. Доступны русский и английский интерфейсы.
