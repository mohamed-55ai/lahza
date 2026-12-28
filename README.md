<h1 align="center"><img src="docs/images/mark.svg" width="30" alt=""> &nbsp;Lahza &nbsp;·&nbsp; لحظة</h1>

<p align="center"><strong>Pick a task. Set a timer. Watch the sand fall.</strong><br>
A focus timer, Pomodoro planner and stopwatch in Arabic and English. No account needed.</p>

<p align="center">
  <a href="https://lahza.ampleanchovy512.chatgpt.site/"><img src="docs/images/open-en.svg" width="192" alt="Open Lahza in your browser"></a>
</p>

<p align="center">
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#pomodoro">Pomodoro</a> &nbsp;·&nbsp;
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#tasks">My tasks</a> &nbsp;·&nbsp;
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#watch">Stopwatch</a> &nbsp;·&nbsp;
  <a href="README.ar.md" lang="ar">اقرأ بالعربية</a>
</p>

<a href="https://lahza.ampleanchovy512.chatgpt.site/#timer"><img src="docs/images/hourglass.png" width="100%" alt="A gold hourglass counts down against a moonlit mountain sky. Open the timer."></a>

## Your space

[Open Your space](https://lahza.ampleanchovy512.chatgpt.site/#studio) with the sliders button or **S**.

- **Progress** records timer and Pomodoro focus intervals from first use. Breaks, pauses and simultaneous minutes are excluded from the total. Set a goal and explore 12 weeks of activity or save today's progress as an image.
- **Scene** offers peaks, forest, sea, rain and sunset. Turn on the rotating brass frame, or press **C** for cinema mode. **Esc** brings back the controls.
- **Sound** includes three alarm tones. Load your own local recordings to mix up to four loops independently. Files stay on the device for this visit.
- **Tools** lets you enable notifications, open a floating timer (**P**) and export or restore JSON backups. Some browsers use a pop-up for the timer. Back up before replacing your data.
- **Share** creates links with a common end time. Joining starts a local timer for the remaining time. A profile link contains a fixed snapshot that anyone with the link can read. It excludes task names.

On the hosted site, connect your ChatGPT account under Tools to manually save, restore or delete a cloud copy. Saving transfers task titles, project labels, focus history and goal. Signing out leaves the browser copy in place. Use the browser's site settings to clear local data on shared devices.

<p align="center">
  <img src="docs/images/frame.png" width="30%" alt="Forest hourglass">
  <img src="docs/images/progress.png" width="30%" alt="Daily goal and focus history">
  <img src="docs/images/projects.png" width="30%" alt="Projects and task colors">
</p>

## Try a 50-minute task

1. [Open My tasks](https://lahza.ampleanchovy512.chatgpt.site/#tasks), add **Design the homepage** and give it 50 minutes.
2. Choose **Pomodoro** on the task. Set **25 minutes of focus**, **5 minutes of rest** and **2 rounds**.
3. Press **Start**. Lahza moves into the break and back to focus automatically.

You finish in **55 minutes**, with **50 minutes** credited to the task. The last round ends without another break. You decide when to mark the task complete.

<p align="center">
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#tasks"><img src="docs/images/tasks.png" width="24%" alt="Arabic task list with priorities and time estimates"></a>
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#pomodoro"><img src="docs/images/focus.png" width="24%" alt="Round two of four on a linked design task"></a>
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#pomodoro"><img src="docs/images/break.png" width="24%" alt="Daylight scene during a five-minute break"></a>
  <a href="https://lahza.ampleanchovy512.chatgpt.site/#watch"><img src="docs/images/laps.png" width="24%" alt="Analog stopwatch with lap splits and CSV export"></a>
</p>

## Choose how to keep time

| When you want to… | Try |
| --- | --- |
| See how much time is left | [Timer](https://lahza.ampleanchovy512.chatgpt.site/#timer) · Choose a preset or enter an exact duration. Swipe between the hourglass, countdown dial and digital display. |
| Work in rounds | [Pomodoro](https://lahza.ampleanchovy512.chatgpt.site/#pomodoro) · Plan up to 12 focus rounds, check the total duration and skip a break when you're ready. |
| Work on one thing | [My tasks](https://lahza.ampleanchovy512.chatgpt.site/#tasks) · Set priorities, search longer lists and open one task in its own tab. |
| Compare split times | [Stopwatch](https://lahza.ampleanchovy512.chatgpt.site/#watch) · Record laps and export elapsed and split times as CSV. |

Switch between Arabic and English mid-session. The layout follows the language. The night sky and daylight clouds respond to your pointer and respect your device’s reduced motion setting.

## Your data and offline use

Lahza stores tasks and preferences in your browser. Reloading the same tab restores your timer and laps. Clearing site data removes your saved tasks, and a different browser or device has its own list.

After an online visit, the service worker can reopen the app offline. Keep the tab open for the alarm. A suspended browser may delay it.

## Run locally

The [public](public/) directory contains the complete app. It uses HTML, CSS, JavaScript, Canvas and Web Audio. No build or backend is required.

```sh
git clone https://github.com/mohamed-55ai/lahza.git
cd lahza
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost:8000](http://127.0.0.1:8000/). You can also open [public/index.html](public/index.html) directly from disk. Service workers require localhost or HTTPS.

<details>
<summary><strong>Browser tests and deployment</strong></summary>

With Node.js, npm and Google Chrome installed, run the following from the repository root.

```sh
npm install
npm test
```

The [Playwright tests](tests/) check timer accuracy, alarms, lap export, task synchronization, Pomodoro transitions, layout, reduced motion and offline access. Some tests advance timestamps to simulate long sessions. Temporary files go into `test-results/`.

For local-only functionality, publish the contents of `public/` together. The optional Sites worker is generated by `node server/build.mjs` and requires authenticated Sites request headers and a private R2 binding called BUCKET. Serve it only behind Sites. The backup test uses simulated storage. Update the cache version in [sw.js](public/sw.js) when the app shell changes. The [live site](https://lahza.ampleanchovy512.chatgpt.site/) is hosted separately on ChatGPT Sites. Pushing to GitHub does not redeploy it.

</details>

---

[Open Lahza](https://lahza.ampleanchovy512.chatgpt.site/) · [Report an issue](https://github.com/mohamed-55ai/lahza/issues/new) · [اقرأ بالعربية](README.ar.md)
