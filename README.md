# Chessyfy ♟️

Современная шахматная веб-платформа: игра с умным ботом, база из **50 000 задач**,
интерактивные уроки по дебютам и тактике, глубокая кастомизация и дизайн-система
**Material Design 3 (Expressive)**.

- 🌐 **Приложение (GitHub Pages):** https://il-py.github.io/chessyfy/
- ⚙️ **API (Railway):** https://chessyfy-production.up.railway.app

---

## Возможности

### Игра
- 4 уровня бота (новичок → клубный) с настраиваемым стилем и глубиной расчёта.
- Собственный шахматный движок (negamax + alpha-beta, quiescence, оценка позиции)
  в Web Worker — интерфейс не подвисает.
- Локальная игра на одном устройстве, выбор стороны, контроль времени с инкрементом.
- Подсказка хода, стрелки и подсветка, отмена ходов, переворот доски, шкала оценки.
- Диалоги превращения пешки, сдачи, ничьей и завершения партии с конфетти.

### Аккаунт, онлайн и разбор партий
- **Регистрация и вход** (логин + пароль, scrypt-хеши, bearer-токены на 30 дней) —
  прогресс задач, обучений и партии синхронизируются с сервером; в профиле можно
  сменить пароль (с выходом остальных устройств).
- **Онлайн-игра с друзьями**: комнаты по 6-символьному коду или ссылке-приглашению,
  ходы в реальном времени через WebSocket, таймер на отключение (45 с), сдача,
  предложение ничьей, реванш с обменом цветами, онлайн-рейтинг Elo (±24, K=24).
- **Разбор партий движком** после игры (с ботом, локально или онлайн): оценка каждого
  хода от **зевка** до **бриллиантового хода** (бриллиантовый выдаётся только за жертву
  ферзя или ладьи, после которой движок углублённым поиском подтверждает форсированный
  мат), точность и средняя потеря в сантипешках, график перевеса, стрелка лучшего хода,
  навигация по ходам стрелками клавиатуры.
- **Дашборд**: приветствие и уровень опыта, быстрые действия, ключевые метрики,
  график рейтинга, активность за 14 дней, кольцо результатов, прогресс обучения,
  последние партии и следующие цели по достижениям.
- **Профиль**: аватар с инициалами, уровень и XP, 8 карточек статистики, графики
  рейтинга/активности/результатов, **23 ачивки** четырёх уровней (бронза → платина)
  с прогрессом, история партий с переходом к разбору.

### Задачи
- **50 000** реальных задач из открытой базы Lichess (CC0), 24 тематические группы
  (мат в 1–3, вилка, связка, отвлечение, жертва, эндшпиль и др.) и 5 уровней сложности.
- Режимы: тренировка, раш на время, задача дня.
- Подсказка, показ решения, ELO-подобный рейтинг, серии и достижения.
- Общий рейтинг (лидерборд) на сервере: режимы «Раш» и «Рейтинг».

### Обучение
- **22 дебюта** — включая королевский гамбит, гамбит Эванса, гамбит Бенко,
  будапештский гамбит, защиты Грюнфельда, Славянскую, Алехина, Пирца и Голландскую —
  с теорией, пошаговым разбором и режимом тренировки.
- **26 тактических приёмов** (вилка, связка, рентген, освобождение линии, перекрытие,
  взятие на проходе, слабое превращение, цугцванг и др.) с теорией и практическими заданиями.

### Кастомизация
- 6 наборов форм фигур: оригинальный **Chess.com Neo** (один в один), Классика, Контур,
  Силуэт, Пиксель, Кристалл; 16 тем доски + собственные цвета, 10 цветовых палитр Material 3.
- 5 звуковых пакетов (синтез через Web Audio, без аудиофайлов), громкость.
- Стили рамки доски, анимации, фон, размер фигур, светлая/тёмная тема.
- «Магнитная» кнопка Material 3 Expressive: тянется к пальцу и пружинисто возвращается.

### Платформы
- Полная адаптивность: компьютер (боковая навигация) и телефон (нижняя навигация).
- Работает офлайн-фолбэком: при недоступном API использует встроенную базу задач
  и локальный рейтинг.

---

## Стек

| Слой | Технологии |
| --- | --- |
| Frontend | React 19, TypeScript 5.9, Vite 7, React Router 7 (HashRouter), Zustand 5, chess.js 1.4, Material Color Utilities, Lucide |
| Backend | Node.js 22, Express 5, ws (WebSocket), chess.js, scrypt-аутентификация |
| Тесты | Vitest (frontend), node:test (server), Playwright (E2E-сценарии) |
| Деплой | GitHub Pages (GitHub Actions) + Railway (Docker) |

---

## Структура проекта

```
chessyfy/
├─ frontend/                 # SPA (React + Vite)
│  ├─ public/
│  │  ├─ config.js           # рантайм-конфиг: apiUrl бэкенда
│  │  └─ data/puzzles-lite.json  # офлайн-набор задач (1500 шт.)
│  └─ src/
│     ├─ components/         # Board, Piece, Button, ui, AppShell...
│     ├─ pages/              # Home, Play, Puzzles, Learn, Opening, Tactic, Customize,
│     │                      # Dashboard, Profile, Online, Analysis
│     ├─ lib/                # engine, botClient, api, accountApi, analysis, sound, theme
│     ├─ data/               # дебюты, тактики, темы досок, наборы фигур, ачивки
│     ├─ store/              # настройки, прогресс, auth, игры (localStorage)
│     ├─ hooks/              # useOnlineGame (WebSocket), useAccountSync, useThemeSync
│     ├─ workers/            # Web Worker шахматного движка
│     └─ styles/             # токены Material 3, компоненты, страницы, account.css
├─ server/                   # REST API + WebSocket (Express + ws)
│  ├─ src/                   # app.js, store.js, userStore.js, authRoutes.js,
│  │                         # realtime.js, index.js
│  ├─ data/                  # puzzles.json (50 000), puzzle-stats.json
│  ├─ Dockerfile             # прод-образ для Railway
│  └─ railway.json
├─ scripts/build_puzzles.py  # сборка базы задач из архива Lichess
└─ .github/workflows/deploy.yml  # CI/CD для GitHub Pages
```

---

## Локальный запуск

Требования: Node.js 22+.

```bash
npm run install:all      # зависимости frontend и server
npm run server:dev       # API на http://127.0.0.1:3000
npm run dev              # фронтенд на http://127.0.0.1:5173
```

По умолчанию `frontend/public/config.js` указывает на продакшн-API Railway.
Для работы с локальным сервером укажите `apiUrl: "http://127.0.0.1:3000"`
или оставьте строку пустой — приложение перейдёт на встроенный офлайн-набор.

### Тесты и проверки

```bash
npm test                 # 14 тестов frontend (контент, движок)
npm --prefix server test # 10 тестов API и WebSocket (аккаунты, смена пароля, синхронизация, онлайн-партия)
npm run build            # tsc + vite build
```

---

## База задач

Задачи собираются из официального архива Lichess (CC0):

```bash
# 1. Скачать архив (≈ 300 МБ)
curl -L -o .cache/lichess_db_puzzle.csv.zst https://database.lichess.org/lichess_db_puzzle.csv.zst

# 2. Собрать базы (нужен Python 3.11+ и zstandard)
python -m pip install zstandard
python scripts/build_puzzles.py
```

Скрипт отбирает задачи по рейтингу и популярности, балансирует выборку по 16 темам
и уровням и создаёт:

- `server/data/puzzles.json` — 50 000 задач для API;
- `frontend/public/data/puzzles-lite.json` — 1500 задач для офлайн-режима;
- `server/data/puzzle-stats.json` — статистика по уровням и темам.

---

## API

Базовый URL: `https://chessyfy-production.up.railway.app`

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/api/health` | Статус, количество задач, uptime |
| GET | `/api/meta` | Статистика по темам, уровням и рейтингам |
| GET | `/api/puzzles/next?theme=&level=&exclude=` | Следующая задача по фильтрам |
| GET | `/api/puzzles/daily` | Задача дня (детерминированно по дате) |
| GET | `/api/puzzles?limit=&offset=` | Постраничный список задач |
| GET | `/api/puzzles/:id` | Задача по ID |
| GET | `/api/leaderboard?mode=rush\|rating` | Топ-20 рейтинга |
| POST | `/api/leaderboard` | Отправить результат `{ name, score, solved, mode }` |
| POST | `/api/auth/register` | Регистрация `{ username, password, displayName? }` → `{ token, user }` |
| POST | `/api/auth/login` | Вход `{ username, password }` → `{ token, user }` |
| POST | `/api/auth/logout` | Выход (отзыв токена) |
| POST | `/api/auth/password` | Смена пароля `{ currentPassword, newPassword }` (другие сессии отзываются) |
| GET | `/api/auth/me` | Текущий пользователь (Bearer-токен) |
| PATCH | `/api/profile` | Изменить отображаемое имя `{ displayName }` |
| POST | `/api/profile/sync` | Синхронизировать локальный прогресс `{ progress }` |
| GET | `/api/games` | История партий пользователя |
| POST | `/api/games` | Сохранить партию `{ game }` |
| GET | `/api/games/:id` | Партия по ID |
| POST | `/api/games/:id/analysis` | Сохранить разбор движком `{ analysis }` |

Рейтинг и аккаунты хранятся в файлах `STORAGE_DIR/leaderboard.runtime.json` и
`STORAGE_DIR/users.runtime.json` (на Railway — постоянный том `/app/storage`).
Для сброса лидерборда к стартовым записям задайте `RESET_LEADERBOARD=1` на один запуск.

### WebSocket `/ws`

Онлайн-игра работает по протоколу JSON-сообщений: `auth` → `create_room` /
`join_room` / `rejoin_room`, `move`, `resign`, `offer_draw`, `accept_draw`,
`decline_draw`, `rematch`, `leave_room`. Сервер валидирует ходы через chess.js,
хранит комнаты в памяти (TTL 2 часа), ведёт Elo-рейтинг и присылает обоим игрокам
`game_over` с записью партии и обновлённым профилем.

---

## Деплой

### Backend → Railway

```bash
cd server
railway init --name chessyfy
railway up -d -y
railway domain
railway volume add -m /app/storage
```

Сервис собирается из `server/Dockerfile` (Node 22 Alpine). Entrypoint запускается
от root, чтобы выставить владельца смонтированного тома, и сразу сбрасывает
привилегии до пользователя `node` через `su-exec`.

### Frontend → GitHub Pages

Workflow `.github/workflows/deploy.yml` при пуше в `main`:
1. устанавливает зависимости и прогоняет тесты;
2. собирает проект с `VITE_BASE=/chessyfy/`;
3. публикует `frontend/dist` на GitHub Pages.

После деплоя фронтенд обращается к API по адресу из `frontend/public/config.js`.
Чтобы сменить бэкенд, достаточно отредактировать этот файл и пересобрать проект.

---

## Лицензия

Код проекта распространяется свободно. База задач — Lichess Open Database (CC0).
