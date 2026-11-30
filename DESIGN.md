# DESIGN.md: Rook v4 (один index.html)

Современный спокойный интерфейс со стеклом. Тёмная и светлая тема, доска выбирается отдельно. Идеи chess.com: боковое меню с подписями, выбор контроля времени, «толстая» зелёная кнопка, часы с подсветкой хода, взятые фигуры, вертикальная шкала оценки, вкладки справа от доски.

- Один `index.html`: экраны `<section class="view" data-view="home|play|soon">`, роутер по хэшу `#home #play #puzzles #analysis #learn` (js/app.js). Раздел без логики открывает экран-заглушку `soon`.
- Тема UI: `data-theme=dark|light` (+ «Авто» по системе). Доска: `data-board=green|walnut|slate|marble`. Все hex только в css/theme.css.
- Стекло: панели `rgba(var(--glass-rgb),var(--glass-a))` + blur 18px, сайдбар 20px, подложки окон 6px. Под стеклом статичные цветовые пятна на фоне.
- Шрифт Schibsted Grotesk, цифры tabular. Иконки inline SVG (stroke=currentColor), словарь IC в app.js, в разметке `data-ic="имя"`.
- Анимации (настройки → Анимации, по умолчанию по prefers-reduced-motion): ступенчатое появление, View Transitions при смене экрана и темы, скользящая плашка меню, подчёркивание вкладок, отсчёт рейтингов, рисование спарклайнов, перелёт и подъём фигуры, мигание последнего хода, всплывание взятых фигур и ходов, пульс активных часов, выезд настроек.
- Аккаунт (заглушки): окно «Аккаунт» (сайдбар, аватар на главной, верх настроек, Ctrl+K). Вход Google и привязка Chess.com меняют только локальное состояние (localStorage `acct`). Для реальной интеграции заменить `ChessUI.auth.google()` и `ChessUI.auth.chesscom(ник)` (возвращают Promise) и вызвать `ChessUI.setAccount({g:{name,email},cc:{user}})`.
- API (window.ChessUI): render(fen), move(from,to), flip(bool?), addMove(text), setEval(cp), setLines([{score,pv}]), reset(), toast(text), onMove({from,to,capture}), setClock('w'|'b', секунды), setTurn('w'|'b'), capture('w'|'b', глиф) / capture(null) для сброса.

## v5: подключён движок
Игровая логика живёт в js/game.js и работает через DOM интерфейса. Публичные точки: ChessUI.start({mode,tc}), ChessUI.setTC(tc), ChessUI.toggleCfg(ключ), ChessUI.flip(bool?), ChessUI.onRoute(маршрут). Настройки игры в localStorage `rook.game.v1`. Маршрут #analysis открывает экран игры в режиме доски анализа.
