# Lift Log SOI

An offline-first workout tracker hosted on GitHub Pages. Workout history stays in the browser's local storage; there is no account or cloud sync.

## Protect your data

Open **Backup & restore** at the bottom of the app and choose **Export backup**. Keep the downloaded JSON file somewhere separate from the device.

To move workouts to another phone or browser:
1. Open Lift Log on the new device.
2. Choose **Restore backup**.
3. Select the exported JSON file and confirm.

Restore replaces the workout data on that device. Export its existing data first if you want to keep it. Backups include workout logs, custom exercises, saved exercise targets, theme and stopwatch state.

## Coach

The **Your Coach** workout planner remains a free, on-device rules engine. It does not call a paid AI API or send workout data to a server. It:
- Selects the least recently trained workout split.
- Uses actual logged sets and recent performance.
- Requires two successful sessions before increasing external load.
- Adds reps first for bodyweight exercises.
- Holds the load and reduces one set after a meaningful performance drop.
- Remembers the energy and soreness check-in on the device.

Recommendations are training suggestions, not medical advice. The app cannot infer sleep, injury status or effort unless you provide that information.

**Ask Coach** now supports a separate optional online AI service. It keeps a local conversation history and falls back to the existing on-device question engine whenever the endpoint is missing or unavailable. To enable open-ended AI answers, deploy the Cloudflare Worker in `worker/` and configure its `OPENAI_API_KEY` secret; then paste the Worker URL into Ask Coach → Settings. Workout history sharing is off by default and must be enabled explicitly. See [worker/README.md](worker/README.md).

## Project structure

- `index.html` — app shell, workout screens and existing workout storage.
- `design-system.css` — shared visual styles.
- `data-tools.js` — versioned local backup/restore and validation.
- `coach-engine.js` — pure workout selection and progression rules.
- `ai-coach.js` — Coach interface and local readiness check-in.
- `coaching.js` — exercise metadata and workout UI enhancements.
- `stopwatch-fix.js` — persistent rest stopwatch.
- `sw.js` — offline app-shell and asset caching.
- `tests/` — regression tests for backup validation and Coach rules.

## Local quality checks

Requires Node.js 22 or newer.

```sh
npm test
npm run check
```

GitHub Actions runs the test suite and JavaScript syntax checks on pushes and pull requests.
