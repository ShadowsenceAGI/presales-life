<div align="center">

# Presales Life · Xingxun Future Street

**A customer wants AI to shorten support queues before a sales event. Which three pieces of evidence would you bring to the first meeting?**

[简体中文](README.md) · English · [日本語](README.ja.md)

[Play locally](#play-locally) · [Your first deal](#your-first-deal) · [Controls](#controls) · [Saves and help](#saves-and-help) · [Contribute](CONTRIBUTING.md)

<img src="docs/images/v110-city.jpg" width="100%" alt="Work Street in the browser. The project card is at the top left and the six destinations are along the bottom.">

**v1.1.0 local preview** · Single player · Chinese interface · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

</div>

Play as Xingche, a presales engineer preparing a customer support upgrade for the fictional company Starbridge. Meet your colleagues, answer live questions and check what the implementation team needs. You can also use the 34 workstations to draft and export your own project notes.

## Play locally

Use a modern browser and [Node.js](https://nodejs.org/) (22 or newer recommended). The game runs without an account, an API key or an npm install.

- **Windows** — Extract the whole ZIP and double-click `启动游戏.cmd`.
- **macOS** — Extract the whole ZIP and double-click `启动游戏.command`. The terminal command below also works.
- **Linux or a source checkout** — Open a terminal in the folder containing `package.json` and run

```sh
npm start
```

Keep the terminal open. Visit [Work Street](http://127.0.0.1:18796/index.html#town) if the browser doesn't open automatically. If the default port is busy, use the address printed in the terminal instead. Stop the server with `Ctrl+C`.

> This guide covers the v1.1.0 preview in this checkout. Check the tag on [GitHub Releases](https://github.com/ShadowsenceAGI/presales-life/releases) before downloading a public build. Earlier builds have different artwork and menus.

<details>
<summary>Public source, custom ports and Docker</summary>

Clone the public branch or use a local checkout. The latest public branch can differ from this preview.

```sh
git clone https://github.com/ShadowsenceAGI/presales-life.git
cd presales-life
npm start
```

To suppress automatic browser launch, run `node tools/serve.mjs --no-open --port 18796`. Use `--port 0` to request a free port.

To build from the files on disk, run these commands and visit [the local container](http://127.0.0.1:8080/index.html#town).

```sh
docker build -t presales-life:local .
docker run --rm -p 127.0.0.1:8080:80 presales-life:local
```

</details>

## Your first deal

1. Click **继续项目** (Continue project) at the lower right of Work Street or use the project card at the top left.
2. Pick three recent, verifiable clues in **情报站**. Click **锁定研判结果** to submit. For a hint, try **NOVA-AI 辅助研判**.
3. Review the reason on each card and choose **继续** to move on. All six stages belong to the same case. Once they are complete, claim the one-time signing bonus of 120 coins.

| Qualifying leads | Answering a customer |
| --- | --- |
| ![Clues with one selected](docs/images/v110-clue.jpg) | ![A live demo question with three possible responses](docs/images/v110-demo.jpg) |

| Stage | Decision | First win |
| --- | --- | ---: |
| 情报站 · Discovery | Which signals can you verify before the visit? | 30 |
| 标书工坊 · Tender review | What needs clarification or formal approval? | 35 |
| 方案工坊 · Solution design | How will the team cite sources and handle an unknown answer? | 35 |
| 演示剧场 · Demo | What can you prove on the spot? | 40 |
| 交付驿站 · Handoff | Who owns each risk and when will they retest? | 30 |
| 复盘书屋 · Retrospective | What can the next team reuse? | 25 |

**Write your own plan.** Close the manual, enter a room and select a workstation along the bottom. Once Xingche arrives, click **打开工作台 → 工位草稿**. Try **查看示例**, add a next step and use **保存草稿** to save. Open **项目手记** to revisit a station or download your saved notes and completed stage summaries as Markdown. Workstation visits and challenge wins count separately.

| Demo room | Home |
| --- | --- |
| ![Stage, seats and mixing desk](docs/images/v110-theatre.jpg) | ![The apartment with a sofa, kitchen and display cabinet](docs/images/v110-home.jpg) |

Visit [Life Street](http://127.0.0.1:18796/life.html#street) to shop and play arcade games. Go [home](http://127.0.0.1:18796/life.html#home) to rest, display collectibles or talk with Mom.

## Controls

![Xingche walks, runs, waves, turns and checks a notebook on the waterfront](docs/images/v110-motion.webp)

Xingche starts with **经典 Q 版**, the round-faced chibi design. Choose **轻盈 Q 版** for longer proportions under **设置 → 星澈的形象**. The browser remembers your choice. With the game running, [restore the classic look](http://127.0.0.1:18796/index.html?look=classic#town) to switch back and keep your progress.

Open the [art book](http://127.0.0.1:18796/character-lab.html) for five-view character sheets. The [motion studio](http://127.0.0.1:18796/motion-preview.html) lets you inspect 13 characters and eight directions. In [the two-build view](http://127.0.0.1:18796/motion-preview.html?mode=duo), use the arrows to step through both performances. The orange guide estimates the projected center of mass. Green marks ground contact.

| Action | Mouse or touch | Keys |
| --- | --- | --- |
| Move | Click the floor to go there. On a touch screen, drag from the lower left to walk and drag farther to run. Return to the starting point or lift your finger to stop. | `WASD` or arrows, hold `Shift` to walk, `Esc` to stop |
| Find a person or place | Tap **伙伴**, a character, a marker or a destination | `N` people, `E` interact, number keys for destinations |
| Emote | Tap Xingche or **动作** | `G` actions, `F` wave |
| Get a suggestion | **AI 智脑** | `Q` |
| Explore | Drag to pan, scroll to zoom | `C` recenter, `V` camera, `H` hide or show controls |

NOVA uses local rules and game progress for hints. Its 60-second bonus adds 25% to challenge payouts. Repeat wins pay roughly half the first-win base. Practice stays in your browser. The game has no external model integration and sends no proposals to customers.

## Saves and help

- Return in the same browser at the same address and port to keep saved drafts, progress, inventory and appearance. Unsubmitted choices and unsaved edits use the current tab's temporary storage.
- **导出项目手记** downloads a readable Markdown file. It doesn't restore a game save. Use fictional or redacted material and review your notes before sharing.
- If the launcher fails, check `node --version` and run `node tools/serve.mjs` from the extracted directory. You can preview the characters by opening `index.html` directly. To resume a save, use the same address and port as before.
- If a reward or draft fails to save, check browser site storage and retry. Clearing site data or closing a private session can erase your progress.

## Contributing

Run `npm test` for the core suite. For pixel checks, run `npm ci` and then `npm run test:render`. Refresh the HTML asset stamps with `npm run stamp:assets` after script or style changes.

[Developer guide](CONTRIBUTING.md) · [Issues](https://github.com/ShadowsenceAGI/presales-life/issues/new/choose) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)
