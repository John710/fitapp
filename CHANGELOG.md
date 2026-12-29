## [Unreleased]

## [0.2.0] - 2026-12-29

- Update npm and Shoutrrr dependencies, replace the legacy esbuild loader, and apply Alpine security updates at build time.
- Import Mi Fitness CSV exports with a preview of conflicting readings and preserve existing entries.
- Resume Telegram polling promptly after a graceful restart.
- Ship only the standalone runtime, required migrations and startup scripts in the container image.

## [0.1.0] - 2026-12-29

- Add an interactive Telegram menu for daily summaries, quick entries, habits and supplements.
- Add a persistent chat keyboard with workouts and poll Telegram continuously for faster replies.
- Ask for the amount in milliliters when tapping Water on the Telegram keyboard.
- Use the suite mobile tab bar for the main FitApp navigation.
- Add Nutrition, Training and Health to the main navigation and consolidate quick logging on Today.
- Open the food search first, repeat meals from the previous day and repeat past workouts with their sets.
- Show sleep provenance and Home Assistant sync status and allow a quick duration entry for missing sleep.

- Improve invitation errors, account recovery and access to account settings.

- Show an interactive anterior and posterior muscle map with primary and secondary set counts by week or workout.
- Add exercise aliases, secondary muscles, equipment details and bilingual technique cues to the built-in catalogue.
- Suggest replacements and run a rest timer inside the workout editor.

- Scroll to the heading when opening a settings subpage without a section link.

- Open the right settings section from shortcuts and bring action results into view.
- Load Home Assistant sensor choices whenever a saved token is available.

- Show interactive health trends on the Today page with the shared FinApp line chart.
- Save a Home Assistant token separately from sensor mappings and show localized names for recognized sensors.

- Start scheduled jobs in the production image and refresh Home Assistant data on startup.

- Connect directly to Home Assistant and import selected health sensors automatically.

- Keep the sign-in page open after the first administrator account is created.

- Use the shared username and email fields for password registration and prefill the recipient email on new invitation links.

- Require a username and email for new password accounts, and accept either when signing in.
- Explain the accepted administrator login format during setup and return validation errors for invalid registration data.

- Project scaffold: shared suite shell (first-run setup, invites, sign-in, profile, settings, API keys,
  notification delivery), Next.js App Router, next-intl (ru/en), light and dark themes, PWA manifest and
  icons, Docker image on port 6254, and the baseline database schema for profile, nutrition and body.
- Health profile setup on the Today page, editable health settings and authenticated profile API.
- Validate the SQLite health profile height range numerically.
- Set dated calorie and macronutrient targets by hand or preview and confirm a profile-based estimate.
- Log, edit and delete manual food entries across four meal slots. Compare daily totals with the target in force on that date.
- Save products and recipes, look up Open Food Facts by name or barcode, and log portions with historical nutrient snapshots.
- Mark soft days and planned breaks, track diary streaks and compare daily totals with dated targets.
- Log weigh-ins, see seven-day trends, and set, forecast or archive a weight goal.
- Manage invitations and roles in the administration screen and find installation help in Settings.
- Track water, habits, supplements, sleep and daily check-ins. Record measurements and compare
  private progress photos by date and pose.
- Build strength plans from a bilingual exercise catalogue or a template, schedule training cycles,
  log sets, and see updated training volume and personal records.
- Use the heart-and-pulse mark from the FitApp header in the browser tab.
- Set activity and strength goals, compare weekly and monthly reports, and download diary datasets in JSON and CSV.
- Collect streak, strength and goal achievements and share selected progress with family groups.
- Schedule Web Push and Telegram reminders, and log common diary items in an optional Telegram bot.
- Record cardio and steps, import daily metrics and GPS tracks, connect Strava and Withings, and share a summary with HomeHub.
- Send daily health metrics through Home Assistant or Apple Shortcuts, and review optional AI food estimates before saving.
