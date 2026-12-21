# 更新日志 · Changelog

All notable releases of **Presales Life · Xingxun Future Street (售前人生 · 星讯未来街)** are documented in this file.

## [v1.1.0](https://github.com/ShadowsenceAGI/presales-life/releases/tag/v1.1.0) — 2026-12-21

[完整游戏](https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-v1.1.0.zip) · [32 秒实机演示](https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-tour.mp4) · [与 v1.0.0 对比](https://github.com/ShadowsenceAGI/presales-life/compare/v1.0.0...v1.1.0)

### 角色与街区

- 星澈默认使用经典 Q 版，在设置中也可选择修长的轻盈 Q 版。修复了直接打开 HTML 文件时回退到旧人物的问题。12 位伙伴也有了新的五向原画。人物图鉴支持放大查看和跳转到动作坊。
- 重新搭建躯干、双臂、手腕和双腿的骨架。两种比例单独计算步幅与重心，走跑、转向、坐下、挥手和拿物件有连续过渡。动作坊支持八方向、两版同屏、慢放、逐帧和重心参考线。
- 工作街、六个房间、生活街与小家共用操作栏和伙伴入口。点人物会走近交谈，点工位会自动寻路。触屏可控制走跑，随时可以中断行进。
- 开场等主角原画就绪再显示场景。新骨架可用时跳过 60 张旧动作图的后台加载，优先读取房间。

### 项目与存档

- 围绕星桥科技客服升级项目完成六站练习。34 个工位可查看示例、暂存输入、保存草稿并导出项目手记。工位印章与通关进度分别记录。
- 复练、限时加成和一次性签约奖励按实际入账显示。保存失败保留重试入口，沿用同一站点的 v1.0.0 存档。
- 更新中、英、日文入门说明、实机截图、启动脚本和本地打包命令。新增角色渲染、项目流程与解压交付检查。

**升级提示**　先关闭 v1.0.0 的启动窗口，把新包解压到独立目录。用原浏览器、原地址和端口启动，避免存档看起来像被重置。导出的 Markdown 手记用于阅读，不能恢复背包和星币。

**English** · Xingche now starts in the classic chibi style. The new rigs, responsive greetings and room interactions accompany a six-stage case with 34 workstations. Export drafts as Markdown. To keep your save, stop the old server and reuse the same browser, address and port.

## [v1.0.0] — Initial Open-Source Release (2026-12-11)

### ✨ Presales Workflow & Interactive Workbench
- **Six-Stage Enterprise AI Presales District (`index.html`)**: Complete walkable 2.5D workspace spanning **01 Intelligence Hub** → **02 Tender & RAG Bid Review** → **03 Solution Workshop** → **04 XR Demo Theater** → **05 Zero-Trust Delivery Port** → **06 Knowledge Debrief Library**, featuring **34 interactive workstations** and **232 verified indoor navigation routes**.
- **Interactive Scenario Drills & Professional Deal Ledger**: Bite-sized hands-on presales decision drills paired with a persistent sandbox ledger (`localStorage`), tracking full end-to-end deal progress (`0/6 → 6/6`).
- **NOVA-AI Copilot (`[Q]`)**: Holographic district scan wave, tactical stage brief, smart next-station auto-navigation, 60-second `+25%` Star Coin efficiency boost, and AI-assisted hints across all 6 presales stages.
- **After-Hours Recharge Loop (`life.html`)**: Work-life balance spaces including the After-Hours Street, Cloud Smart Loft, 11 quick-break activities, collectible display, and 62 verified routes.

### 🎨 Visual Craft, Animation & Performance
- **Native 2× Retina 60.0 FPS Canvas Engine** (`source/cozy-camera.js`): Zero-dependency vanilla HTML5 Canvas with device-pixel static backdrop caching (`0.54–0.65 ms` avg desktop Metal render, `0.94–2.77 ms` mobile simulation, hotspot accuracy `≤ 0.0235 CSS px`).
- **Free Deadzone & Drag-Pan Camera**: Smooth hero tracking, mouse/touch drag-pan, wheel zoom (`0.96×–1.65×`), click-vs-drag mistap suppression, `[C]` instant recenter, and 4 px/world-unit crisp speech bubbles.
- **13-Character Futuristic Cast & 8-Frame Zero-Deformation Stroll**: Full cast with asynchronous eye blinking, joyful greeting smiles (`^ ^`), stop-facing direction lock, and 112 normalized NPC walk plates achieving `0.0000%` head proportion drift and `0 px` vertical jump.
- **Dual-Polygon Collision & Y-Sorted Foreground Depth**: Separate physical walking footprints and visual foreground silhouettes across buildings, hover shuttles, planters, crystal fountains, and indoor workstations.

### 📦 Open-Source Infrastructure
- Chinese-first multilingual README (`README.md`, `README.en.md`, `README.ja.md`) with 23-second end-to-end demo (`MP4` + auto-playing `WebP`) and 14 curated showcase visuals.
- MIT License, Contributing Guide, Code of Conduct, Security Policy, Issue/PR templates, and zero-dependency GitHub Actions CI running all 7 automated verification suites (`npm test`).
