# Lahza | لحظة

[Open Lahza](https://lahza.ampleanchovy512.chatgpt.site) · [Start Pomodoro](https://lahza.ampleanchovy512.chatgpt.site/#pomodoro)

مؤقّت عربي وإنجليزي للتركيز وإدارة المهام. اختار مدة التركيز والراحة وعدد الجولات، واربط الجلسة بمهمة. وقت الراحة لا يُخصم من وقت المهمة.

Lahza runs in the browser. Choose an animated hourglass, countdown dial or digital clock. Switch between daylight and night scenes, record stopwatch laps and export them to CSV. Pomodoro sessions advance automatically and finish after the last focus round.

## Run locally

Open `public/index.html` directly, or serve the exact deployment directory from the repository root.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost:8000](http://127.0.0.1:8000/). No build, backend, API key or runtime dependency is required.

## Data and offline use

Tasks and preferences stay in browser storage for the current origin. Timer and lap state survive a reload in the same tab. Clearing site data removes saved tasks. Audio requires browser permission to play and may be delayed if the browser suspends the tab.

The service worker caches the app after the first online visit over HTTPS or localhost. Serve the five files in `public/` together, preserving their names. Update the cache version in `public/sw.js` when changing the app shell.

## Browser checks

Use Node.js, npm and a local Google Chrome installation. Run from the repository root.

```sh
npm install
npm test
```

The Playwright checks cover countdown hands and sound, stopwatch export, task synchronization, Pomodoro transitions and time accounting, responsive layouts, reduced motion and offline use. Tests write temporary files to `test-results/`. Some timing checks advance timestamps to simulate long sessions.

## Deployment

The live site is hosted separately on ChatGPT Sites. Pushing to this GitHub repository does not redeploy it.
