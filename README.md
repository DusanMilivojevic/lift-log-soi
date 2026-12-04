# Lift Log SOI

An offline-first workout tracker hosted on GitHub Pages. Workout history stays in the browser's local storage; there is no account or cloud sync.

## Protect your data

Open **Backup & restore** at the bottom of the app and choose **Export backup**. Keep the downloaded JSON file somewhere separate from the device.

To move workouts to another phone or browser:
1. Open Lift Log on the new device.
2. Choose **Restore backup**.
3. Select the exported JSON file and confirm.

Restore replaces the workout data on that device. Export its existing data first if you want to keep it. Backups include workout logs, custom exercises, saved exercise targets, theme and stopwatch state.

## Training progression

Lift Log includes a local progression calculator that uses logged sets to suggest exercise targets. It is not an AI coach and does not provide open-ended chat or personalized medical advice.

## Project structure

- `index.html` — app shell, workout screens and existing workout storage.
- `design-system.css` — shared visual styles.
- `data-tools.js` — versioned local backup/restore and validation.
- `coach-engine.js` — local exercise progression calculations.
- `coaching.js` — exercise metadata and workout UI enhancements.
- `stopwatch-fix.js` — persistent rest stopwatch.
- `sw.js` — offline app-shell and asset caching.
- `tests/` — regression tests for backup validation and workout progression.

## Local quality checks

Requires Node.js 22 or newer.

```sh
npm test
npm run check
```

GitHub Actions runs the test suite and JavaScript syntax checks on pushes and pull requests.
