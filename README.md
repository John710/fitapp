<p align="center">
  <img src="src/app/icon.svg" alt="FitApp" width="96">
</p>

<h1 align="center">FitApp</h1>

<p align="center">A self-hosted personal health and fitness diary.</p>

<p align="center">
  <a href="https://github.com/John710/fitapp/pkgs/container/fitapp"><img alt="Docker image size" src="https://ghcr-badge.egpl.dev/john710/fitapp/size?color=%2344cc11&amp;tag=latest&amp;label=image+size"></a>
  <a href="https://github.com/John710/fitapp/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/John710/fitapp?color=%2344cc11"></a>
  <a href="https://github.com/John710/fitapp/actions"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/John710/fitapp/docker.yml?label=build"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a>
  ·
  <a href="https://github.com/John710/fitapp/releases">Releases</a>
  ·
  <a href="https://github.com/John710/fitapp/issues">Issues</a>
  ·
  <a href="README.ru.md">Русский</a>
</p>

FitApp is a private, self-hosted diary for food, body weight and goals. It keeps the numbers in one
calm place on a server its owner controls: no ads, no social feed, no subscriptions, no telemetry.

## Features

- **Health profile** — set your time zone for diary dates and optionally record your birth date,
  height, sex and activity level in Health → Health profile.
- **Today** — check your daily totals, log food, weight or sleep, add 250 ml of water, and start a
  scheduled workout. Open all trends from Today or Health.
- **Food diary** — log breakfast, lunch, dinner and snacks from your saved products or recipes,
  search Open Food Facts by name or barcode, or enter calories and macros by hand.
  Repeat a meal from the previous day and compare the daily totals with the targets in force.
- **Daily targets** — open Nutrition → Nutrition targets to enter calories and macros or preview a
  Mifflin–St Jeor estimate from your saved health profile and current weight. Dated targets retain
  their history. Choose a macro preset or enter your own percentages.
- **Soft mode** — mark meals without counting calories on soft days. Planned breaks preserve
  the diary streak without extending it.
- **Weight** — one weigh-in per day, a seven-day trend, a chart with a forecast, and a target weight
  with a projected date.
- **Wellbeing** — dated water targets and quick entries, supplements, daily or weekly habits,
  sleep and check-ins, body measurements and private progress photos.
- **Training** — a bilingual exercise catalogue, strength plans and cycles, a set-by-set workout log,
  a muscle map by workout or week, personal records, cardio, steps and imported GPS routes.
  Repeat a past workout with its exercises and sets as a new session.
- **Progress** — activity and strength goals, weekly and monthly reports, JSON and CSV downloads,
  achievements and optional sharing of progress in family groups.
- **Integrations** — Home Assistant and Apple Health, a HomeHub summary widget, and optional
  Telegram, Strava, Withings and AI food drafts.
- **Telegram bot** — the keyboard in your linked chat opens summaries and workouts.
  Tap **Water** and enter the amount in milliliters. The keyboard also gives you access to
  weight, sleep, habits and supplements.
- **Calm by default** — a responsive interface, an installable PWA (online only), Russian and
  English, light and dark themes, an in-app inbox and notifications that stay optional.

## Quick start

You need Docker and Docker Compose.

```bash
git clone https://github.com/John710/fitapp.git
cd fitapp
cp .env.example .env
```

Set `POSTGRES_PASSWORD` and `ENCRYPTION_KEY` in `.env`. Generate their values with
`openssl rand -hex 16` and `openssl rand -hex 32`, respectively. The Compose file starts PostgreSQL.
Set `BETTER_AUTH_URL` to your browser address if it differs from the default.

```bash
docker compose pull
docker compose up -d
```

Open `http://localhost:6254` and complete the initial setup.

The Compose file uses `ghcr.io/john710/fitapp:latest`. Versioned images and release
notes are available on the [releases page](https://github.com/John710/fitapp/releases).

## Configuration

- Port: `6254` inside the container and on the host.
- Database: PostgreSQL from the bundled Compose file; `DATABASE_URL` selects an external
  PostgreSQL, MySQL/MariaDB or SQLite (the zero-config default outside Compose).
- Open Food Facts: optional `OFF_BASE_URL`, `OFF_SEARCH_URL`, `OFF_USER_AGENT` and `OFF_TIMEOUT_MS`; results are
  cached server-side and the diary keeps working when the service is unreachable.
- See [`.env.example`](.env.example) for the full list of variables.

### OpenID Connect

Set `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` to show the provider
on the sign-in page. Register the application's public URL followed by
`/api/auth/callback/oidc` as the callback. Use a confidential client with the
authorization-code grant and the `openid profile email` scopes. In Docker,
mount a secret and set `OIDC_CLIENT_SECRET_FILE` as the alternative to
`OIDC_CLIENT_SECRET`.

### Account email

Set `AUTH_SMTP_URL_FILE` (or `AUTH_SMTP_URL`) and `AUTH_SMTP_FROM` to enable email
confirmation and password recovery. Use an SMTP relay with STARTTLS (`smtp://`) or
implicit TLS (`smtps://`). See [.env.example](.env.example) for the variable names.

## Attribution

Exercise metadata is adapted from [MoveKit](https://github.com/movekit-dev/exercise-database)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). FitApp selects compatible
variants, deduplicates aliases and maps equipment and muscles to its own categories.
The project consulted [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) to match
exercise variants.

- [Changelog](CHANGELOG.md) — [MIT license](LICENSE).
