<div align="center">

# 售前人生 · 星讯未来街

**在未来街区，体验 AI 售前全流程。**

简体中文 · [English](README.en.md) · [日本語](README.ja.md)

**[下载 v1.1.0](https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-v1.1.0.zip)** · [▶ 实机 32 秒](https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-tour.mp4) · [版本说明](https://github.com/ShadowsenceAGI/presales-life/releases/tag/v1.1.0)

<a href="https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-tour.mp4"><img src="docs/images/v110-stage.jpg" width="100%" alt="经典 Q 版星澈在演示剧场向观众挥手。点击下载 32 秒实机演示。"></a>

[启动](#马上开玩) · [首单攻略](#第一单怎么玩) · [操作](#人物和操作) · [存档](#存档与排错) · [贡献](CONTRIBUTING.md)

</div>

大促在即，星桥科技想用 AI 缩短客服排队时间。工单数据、客户反馈、同事转述摆在面前，**第一次拜访，你会带上哪三条证据？**

你扮演售前工程师星澈，在 **6 个房间**里找同事、核对标书、上台应对追问。想动手做一份方案，可以在 **34 个工位**边练边写，最后把草稿和通关要点导出为 Markdown 手记。下班后还能去生活街逛逛，或回家布置收藏柜。

## 马上开玩

1. 准备现代浏览器和 [Node.js](https://nodejs.org/)（推荐 22 或更高版本）。无需注册、配置模型密钥或运行 `npm install`。
2. [下载完整游戏 ZIP](https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-v1.1.0.zip)（约 310 MiB），**全部解压到新目录**。打开能看到 `package.json` 的文件夹。
3. 按系统启动游戏。浏览器打开后，点工作街右下角的 **继续项目**。

| 系统 | 启动方式 |
| --- | --- |
| Windows | 双击 `启动游戏.cmd` |
| macOS | 双击 `启动游戏.command`，也可在该目录的终端运行 `npm start` |
| Linux | 在该目录打开终端，运行 `npm start` |

**游玩时保留启动窗口。** 若浏览器没有自动打开，请用窗口里的地址，通常是 [本机工作街](http://127.0.0.1:18796/index.html#town)。端口占用时地址会变。下面的本机链接需在游戏启动后使用。退出时按 `Ctrl+C`。

> **从 v1.0.0 升级**　先关闭旧版启动窗口，再启动新目录里的游戏。用原来的浏览器、地址和端口，就能接续项目进度和背包。新玩家默认使用经典 Q 版，已选过其他形象的玩家可以在 **设置 → 星澈的形象** 里切换。

<details>
<summary>查看开场画面和任务入口</summary>

![工作街实机画面。左上角显示下一步，右下角的「继续项目」打开当前关卡，底栏通往六个房间。](docs/images/v110-city.jpg)

左上角是当前任务，右下角可以继续项目。想先自由探索，点底栏任一房间即可。

</details>

<details>
<summary>校验下载、从源码启动或使用 Docker</summary>

把 [SHA-256 校验文件](https://github.com/ShadowsenceAGI/presales-life/releases/download/v1.1.0/presales-life-v1.1.0.zip.sha256) 与 ZIP 放在同一目录。macOS 可执行 `shasum -a 256 -c presales-life-v1.1.0.zip.sha256`。Windows PowerShell 可用 `Get-FileHash .\presales-life-v1.1.0.zip -Algorithm SHA256` 与校验文件对照。

**从源码运行 v1.1.0**

```sh
git clone --depth 1 --branch v1.1.0 https://github.com/ShadowsenceAGI/presales-life.git
cd presales-life
npm start
```

无需自动打开浏览器时，运行 `node tools/serve.mjs --no-open --port 18796`。用 `--port 0` 可自动选择空闲端口。

**Docker 启动**

```sh
docker run --rm -p 127.0.0.1:8080:80 ghcr.io/shadowsenceagi/presales-life:1.1.0
```

在浏览器打开 [容器内的工作街](http://127.0.0.1:8080/index.html#town)。如果镜像仓库要求登录，也可在解压目录直接构建。

```sh
docker build -t presales-life:local .
docker run --rm -p 127.0.0.1:8080:80 presales-life:local
```

</details>

## 第一单怎么玩

1. 在工作街点击右下角 **继续项目**，或点左上角的星桥科技任务卡。先读客户目标。
2. 在情报站点选三张线索卡，点击 **锁定研判结果**。判断时看信息来自哪里、发生在什么时候、能不能复查。卡住了可以点 **NOVA-AI 辅助研判**。
3. 看每张卡的理由，按结果页的 **继续** 去下一站。六站都完成后，记得领取一次性的 **120 星币** 签约奖励。

| 第一站 · 选证据 | 第四站 · 客户当场追问 |
| --- | --- |
| ![首关的六张线索卡，已选一张](docs/images/v110-clue.jpg) | ![演示剧场中的客户追问和可选应答](docs/images/v110-demo.jpg) |

### 六站任务与奖励

| 地点 | 这次要做的判断 | 首次通关基础奖励 |
| --- | --- | ---: |
| 情报站 | 哪些线索值得带去拜访？ | 30 星币 |
| 标书工坊 | 哪些要求需要澄清或确认授权？ | 35 星币 |
| 方案工坊 | 如何让回答可查证，遇到未知问题怎么办？ | 35 星币 |
| 演示剧场 | 客户要求现场承诺时，怎样给出可验证的回答？ | 40 星币 |
| 交付驿站 | 材料、风险、责任人和复测安排齐了吗？ | 30 星币 |
| 复盘书屋 | 哪些经验能带到下一个项目？ | 25 星币 |

### 留下一份自己的方案

1. 关掉手册，点房间底部的工位。星澈会走到桌旁，和负责这项工作的伙伴交谈。
2. 点 **打开工作台 → 工位草稿 → 查看示例**，写下自己的判断，再点 **保存草稿**。比如在情报站记下「复查近七天排队时长，按渠道拆分高峰时段」。
3. 打开 **项目手记**，可以回到原工位继续写，也可以导出已保存的文字和通关要点。工位印章与六站通关进度分别记录。

| 房间里的互动 | 休息一下 |
| --- | --- |
| ![在演示剧场选择舞台、控制台或验证记录工位](docs/images/v110-theatre.jpg) | ![小家里有收藏柜、沙发和厨房](docs/images/v110-home.jpg) |

下班后从左侧进入 [生活街](http://127.0.0.1:18796/life.html#street)，逛店、玩街机、抽扭蛋。再回 [小家](http://127.0.0.1:18796/life.html#home) 收纳食物、展示收藏，或找妈妈聊聊。

## 人物和操作

![新骨架实机演示。星澈沿海滨步道起步、加速、收步、挥手、折返和翻阅手账。](docs/images/v110-motion.webp)

星澈有两套身形和各自的步幅。喜欢圆脸、大头，选 **经典 Q 版**。偏好修长比例，选 **轻盈 Q 版**。启动后也可以直接点 [用经典 Q 版进入工作街](http://127.0.0.1:18796/index.html?look=classic#town)，保留原有进度。

在 [人物图鉴](http://127.0.0.1:18796/character-lab.html) 中可以放大五向原画。打开 [动作坊](http://127.0.0.1:18796/motion-preview.html) 可切换 13 位人物、查看八个朝向，或在 [两版同屏](http://127.0.0.1:18796/motion-preview.html?mode=duo) 下放慢速度，用左右键逐帧比较。橙色虚线估算重心投影，绿色标出脚底接触位置。

| 想做什么 | 鼠标或触屏 | 键盘 |
| --- | --- | --- |
| 走动、停下 | 点地面前往，点行进提示停下。手机在左下区域轻推慢走，推远跑步，回到起点或松手停步 | `WASD` 或方向键，按住 `Shift` 慢走，`Esc` 停下 |
| 找人、操作物件 | 点人物或左侧 **伙伴**。点家具、地图图标或底栏目的地 | `N` 找伙伴，`E` 互动，数字键选地点 |
| 打招呼 | 点星澈或 **动作** | `G` 动作轮盘，`F` 挥手 |
| 查看下一步 | 点 **AI 智脑** | `Q` |
| 看清场景 | 拖动地图、滚轮缩放，在设置里隐藏界面 | `C` 回中，`V` 切镜头，`H` 隐藏或显示界面 |

「AI 智脑」基于游戏里预设的提示和当前进度推荐下一站。激活后的 60 秒内，闯关基础奖励增加 25%。复练按约一半的基础星币计算。游戏在浏览器本地运行，练习不会调用外部模型或向客户提交材料。

## 存档与排错

- **下次怎么接着玩？** 用原来的浏览器和相同地址（包括端口）进入。已保存的草稿、项目进度、背包和形象偏好保存在本机。未提交的答题选项和未保存的输入只在当前标签页暂存。
- **换电脑怎么办？** 在项目手记中先导出 Markdown，保留可读笔记。该文件只供阅读和整理，无法还原星币和背包。请用虚构或脱敏信息练习，分享文件前检查内容。
- **双击后没打开？** 先运行 `node --version`。把 ZIP 完整解压，在项目目录运行 `node tools/serve.mjs`，用终端显示的地址进入。双击 `index.html` 也能预览人物。要接着上次的进度玩，请使用上次的启动地址和端口。
- **进度或奖励保存失败？** 检查浏览器是否允许本地存储，留出空间后重试。清除站点数据或关闭隐私窗口可能丢失进度。

## 参与开发

运行 `npm test` 可验证项目、房间路线、人物动作和生活区。需要像素检查时再运行 `npm ci` 和 `npm run test:render`。修改脚本和样式后，用 `npm run stamp:assets` 更新入口文件。

[贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/ShadowsenceAGI/presales-life/issues/new/choose) · [安全反馈](SECURITY.md) · [行为准则](CODE_OF_CONDUCT.md) · [更新日志](CHANGELOG.md) · [MIT 许可](LICENSE)
