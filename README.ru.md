<p align="center">
  <img src="src/app/icon.svg" alt="FitApp" width="96">
</p>

<h1 align="center">FitApp</h1>

<p align="center">Личный self-hosted дневник здоровья и фитнеса.</p>

<p align="center">
  <a href="https://github.com/John710/fitapp/pkgs/container/fitapp"><img alt="Размер Docker-образа" src="https://ghcr-badge.egpl.dev/john710/fitapp/size?color=%2344cc11&amp;tag=latest&amp;label=размер+образа"></a>
  <a href="https://github.com/John710/fitapp/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/John710/fitapp?color=%2344cc11"></a>
  <a href="https://github.com/John710/fitapp/actions"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/John710/fitapp/docker.yml?label=build"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">
  <a href="#быстрый-старт">Быстрый старт</a>
  ·
  <a href="https://github.com/John710/fitapp/releases">Релизы</a>
  ·
  <a href="https://github.com/John710/fitapp/issues">Ошибки</a>
  ·
  <a href="README.md">English</a>
</p>

FitApp — приватный дневник питания, веса и целей на вашем собственном сервере. Всё в одном спокойном
месте: без рекламы, ленты, подписок и телеметрии.

## Возможности

- **Профиль здоровья** — настройте часовой пояс для дат дневника и при желании укажите дату
  рождения, рост, пол и уровень активности в разделе «Здоровье → Профиль здоровья».
- **Сегодня** — смотрите сводку дня, записывайте еду, вес и сон, добавляйте 250 мл воды одним
  нажатием и запускайте тренировку по плану. Все графики доступны здесь и в разделе «Здоровье».
- **Дневник питания** — добавляйте продукты и рецепты из своего каталога, ищите продукты
  в Open Food Facts по названию или штрихкоду либо вводите калории и БЖУ вручную.
  Записи можно изменить или удалить, а итоги дня сравнить с целями на эту дату.
- **Дневные цели** — в разделе «Питание → Цели питания» можно задать калории и БЖУ вручную
  или рассчитать их по профилю и текущему весу по формуле Миффлина — Сан Жеора. Доступны
  готовые пропорции БЖУ и свои проценты. Цели сохраняются с датой начала действия.
- **Мягкий режим** — отмечайте приёмы пищи без подсчёта калорий. Запланированный выходной
  сохраняет серию и не добавляет к ней день.
- **Вес** — одно взвешивание в день, семидневный тренд, график с прогнозом и цель по весу с ожидаемой
  датой.
- **Самочувствие** — вода с дневной целью, добавки, ежедневные и недельные привычки, сон,
  дневные отметки, замеры и приватные фото прогресса.
- **Тренировки** — двуязычный каталог упражнений, силовые планы и циклы, журнал подходов,
  карта мышц по тренировке или неделе, личные рекорды, кардио, шаги и импорт GPS-маршрутов.
- **Прогресс** — цели активности и силовых, отчёты за неделю и месяц, выгрузка JSON и CSV,
  достижения и добровольный обмен показателями в семейных группах.
- **Интеграции** — Home Assistant и Apple Health, виджет HomeHub, а также опциональные
  Telegram, Strava, Withings и черновики с ИИ.
- **Бот Telegram** — кнопки внизу привязанного чата открывают сводку и тренировки.
  Нажмите **«Вода»** и введите объём в миллилитрах. С клавиатуры также доступны вес,
  сон, привычки и добавки.
- **Спокойствие по умолчанию** — адаптивный интерфейс, устанавливаемое PWA (только онлайн), русский
  и английский, светлая и тёмная темы, встроенные уведомления и опциональные каналы доставки.

## Быстрый старт

Нужны Docker и Docker Compose.

```bash
git clone https://github.com/John710/fitapp.git
cd fitapp
cp .env.example .env
```

Укажите `POSTGRES_PASSWORD` и `ENCRYPTION_KEY` в `.env`. Сгенерировать значения:
`openssl rand -hex 16` и `openssl rand -hex 32` соответственно. Compose поднимет PostgreSQL. Если ваш
браузерный адрес отличается от значения по умолчанию, задайте `BETTER_AUTH_URL`.

```bash
docker compose pull
docker compose up -d
```

Откройте `http://localhost:6254` и пройдите первичную настройку.

Compose использует образ `ghcr.io/john710/fitapp:latest`. Образы с версионными тегами
и история изменений доступны на [странице релизов](https://github.com/John710/fitapp/releases).

## Настройка

- Порт: `6254` внутри контейнера и на хосте.
- База данных: PostgreSQL из входящего Compose-файла; `DATABASE_URL` выбирает внешний
  PostgreSQL, MySQL/MariaDB или SQLite (вариант по умолчанию вне Compose).
- Open Food Facts: необязательные `OFF_BASE_URL`, `OFF_SEARCH_URL`, `OFF_USER_AGENT` и `OFF_TIMEOUT_MS`; результаты
  кэшируются на сервере, и дневник продолжает работать, если сервис недоступен.
- Полный список переменных — в [`.env.example`](.env.example).

### Вход через OpenID Connect

Укажите `OIDC_ISSUER`, `OIDC_CLIENT_ID` и `OIDC_CLIENT_SECRET`, чтобы провайдер
появился на странице входа. Зарегистрируйте у провайдера публичный адрес приложения
с путём `/api/auth/callback/oidc`. Используйте конфиденциальный клиент, поток
Authorization Code и области доступа `openid profile email`. В Docker можно
смонтировать секрет и указать его путь в `OIDC_CLIENT_SECRET_FILE`.

### Почта аккаунта

Чтобы включить подтверждение email и восстановление пароля, задайте
`AUTH_SMTP_URL_FILE` (или `AUTH_SMTP_URL`) и `AUTH_SMTP_FROM`. Поддерживается
SMTP с STARTTLS (`smtp://`) или с TLS при подключении (`smtps://`).
Переменные перечислены в [.env.example](.env.example).

## Источники данных

Метаданные упражнений адаптированы из [MoveKit](https://github.com/movekit-dev/exercise-database)
под лицензией [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). FitApp отбирает
совместимые варианты, убирает дубли среди синонимов и сопоставляет оборудование и мышцы
со своими категориями. Для сопоставления вариантов использован
[Free Exercise DB](https://github.com/yuhonas/free-exercise-db).

- [История изменений](CHANGELOG.md) — [лицензия MIT](LICENSE).
