# 四位伙伴 · V11 动效素材

沿用阿禾、顾言、小岚、小麦原有五向头脸、衣身和静止姿态。主角 V10 保持不变。

## 新增附件

- 每人五方向 × 四阶段鞋片：平踏、落跟、蹬地、回收，共80张。
- 四人五方向 × 松臂/屈臂的完整肩袖与手，共40张。包含被身体遮挡的完整部位；远臂在腿和衣身后方绘制。
- 原始透明图使用当前账号内置 image_gen 生成；提示词与输入引用保存在 `prompts.json`。`*-rgba.png` 只经FFmpeg无尺寸变化的PNG兼容编码，保留透明通道，不另行描绘形象。
- `attachments.json` 是鞋踝/跟/趾、肩/肘/腕与裁切范围的源数据。独立五向绘图可镜像为八方向。

## 继续调整

1. 图像附件与标记：`source/author-npc-v11.mjs`。
2. 鞋关节、落脚朝向和完整袖臂绘制：`source/npc-v11-renderer.js`。
3. 执行 `node source/author-npc-v11.mjs`、`node source/build-npc-v11.mjs` 更新清单和运行文件。
4. 各人步幅/频率在 `source/rig.js` 的 `NPC_GAITS`；位移与周期必须一起调整。
5. 运行 `node source/test-npc-v11.mjs`，并在 `npc-lab.html` 看正常速度、¼慢放、侧面和后斜方向。
6. `node source/render-npc-v11.mjs --video` 导出动效；`node source/stamp-assets.mjs` 更新页面缓存标记。

站立和原有工作姿势使用保留的零姿态绘制。移动中的鞋在承重时保留落脚朝向，离地后再转向；急回头先收脚再起步。动画为现有Canvas骨架、IK与附件绘制，未提供原生Spine工程。
