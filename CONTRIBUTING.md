# 参与开发 · Contributing

第一次打开工程，请先看 [运行与游玩说明](README.md)。[English quick start](README.en.md) · [日本語ガイド](README.ja.md)

## 本地启动

建议使用 Node.js 22 或更高版本。在项目根目录运行 `npm start`。启动器只监听本机，默认端口为 18796。共享截图或日志前请检查客户信息和本地路径。

To keep the browser closed, use `node tools/serve.mjs --no-open --port 18796`. Use the address printed by the launcher. Running the game and the core checks requires no package installation.

| 想改什么 | 在哪里预览 | 先读这些文件 |
| --- | --- | --- |
| 角色比例、支撑脚、转向 | `motion-preview.html?mode=duo` | `source/star-rig.js`、`actor-motion.js`、`promenade.js` |
| 五向原画、服饰与手持物 | `character-lab.html`、`motion-preview.html?dir=SE` | `source/consultant.js`、`team-art.js`、`v17-sprite-rig.js` |
| 工作街、房间与人物对话 | `index.html#town` | `source/layouts.js`、`room-scene.js`、`cozy-acting.js` |
| 闯关、工位、导出 | 工作街 → 继续项目 | `source/presales-games.js`、`workbench.js`、`project-notes.js` |
| 生活街、小家、商店 | `life.html#street`、`life.html#home` | `source/life.js`、`life-scene.js`、`life-store.js` |
| 触控、键盘和界面布局 | 工作街、生活街和小家的设置与伙伴菜单 | `source/cozy-hud.js`、`play-shell.js`、`play-shell.css`、`desk.css` |

## 改完怎样检查

```sh
npm run stamp:assets
npm test
npm run test:server
```

- 修改页面引用的脚本或样式后，第一条命令会刷新所有入口的版本号。请把更新后的页面一起提交。
- `npm test` 校验资源、工位、路线、存档、奖励和角色动作。`npm run test:server` 会临时打开一个本机端口，检查重复启动、静态资源和分段读取，结束后自动关闭。
- 只检查项目流程可运行 `npm run validate:project`。调整骨架或原画后，还要验证渲染。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run test:render
npm run validate:motion
```

These optional checks use the pinned Node canvas dependency. Keep the browser runtime in plain JavaScript, CSS and Canvas. Test both a desktop window and a narrow touch viewport. For changes to a gesture, include the actor, direction, time or frame, and steps to trigger it inside a scene.

### 三个容易漏掉的交互

| 场景 | 操作 | 预期 |
| --- | --- | --- |
| 工作街 | 靠近巡逻中的顾言，按 `F` 问好 | 最近的一人回应。说话时停步，回复结束后从原处继续巡逻。气泡避开两人的脸。 |
| 触屏移动 | 按住左下方空地，依次轻推、推远、回中停一秒，再反向推并松手 | 先走后跑，回中时停住。反向能重新起步，松手后不会再走向触点。 |
| 小家 | 点「沙发小憩」，到达前改点「找妈妈」。对话后再坐下 | 第一次取消不加数值。坐稳后只结算一次，恢复提示在两侧按钮之间。 |

更换角色原画或调整头像坐标后，用 `node tools/render-portraits.mjs` 更新头像。用 `npm run preview:motion` 更新说明页的默认形象动画。安装 FFmpeg 后可用 `npm run preview:duo` 在 `dist/` 导出两套星澈的同屏视频。历史研究命令 `validate:motion:legacy` 需要早期研究时保存的本地对照稿，日常开发使用 `validate:motion`。图鉴页底部保留早期动作台。早期 B 组的部件索引可在安装渲染依赖后用 `node source/author-cast-b.mjs --base` 从公开图集重新生成。

## 贡献和打包

1. 从 `main` 创建分支。保留已有存档键名，新增字段时测试旧存档、无存档和写入失败三种情况。画面改动请参考 [设计说明](DESIGN.md)。
2. 按上面的步骤验证并提交源码。请勿提交 `node_modules/`、`work/`、`exports/`、运行时、个人路径或真实客户材料。
3. 如需交付本地副本，在 Git 工作区运行 `npm run package:local`。脚本从本地最新提交生成 `dist/` 下的 ZIP 和 SHA-256 文件。交付文件存在未提交改动时会停止。解压到新目录再走一次首关并检查存档。
4. 在 PR 中说明复现路径、影响范围和测试结果。视觉改动附前后截图或短视频。安全问题请走 [单独的反馈渠道](SECURITY.md)。

Local packaging does not publish a release. The repository's release workflow can publish a GitHub Release and update GHCR when a release tag is pushed or the workflow is dispatched manually.
