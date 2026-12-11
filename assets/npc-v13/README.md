# 三位伙伴 V13

顾言：修长利落的浅紫西装、马甲和青色领带。小岚：橙色短工装马甲、深蓝长袖、紧凑体型。小麦：黄色配送夹克、海军蓝肩背和口袋、卡其裤、厚实肩背。原脸部、发型、护目镜与帽子保留。阿禾 V12.2 和主角保持不变。

## 素材与提示词

- 三张 `<id>-outfit-rgba.png` 是运行图集，每张五方向衣身＋五方向两侧放松臂＋五方向两侧屈肘臂，共15件衣身、60件完整手臂。
- `<id>-outfit-source.png` 保留内置 image_gen 原始输出；顾言和小岚的 `-clean.png` 是同一内置工具清理肩头边条后的版本。PNG无损移除元数据后接入运行，不通过图像脚本重画素材。
- `prompts.json` 与 `cleanup-prompts.json` 保存完整生成及定向修订提示词。
- `attachments.json` 保存体型、衣身裁框、领口、肩窝、每侧每视角手臂的肩肘腕注册。NE素材按实际绘图朝向单独镜像，不假设所有视角相同。
- `shoe-fit.json` 保存三人60个实际鞋口定位及源图哈希；鞋子原画位于 `assets/npc-v11/`。

## 编辑与重建

修改 `source/author-npc-v13.mjs` 后运行它，再运行 `source/build-npc-v13.mjs`、`source/stamp-assets.mjs`。V13构建以保留的V12构建为基底，只添加三人分支。若重建更早资源块，须先完成V11、V12、V12.1、V12.2 author步骤，再运行V13，避免旧author截断后面的新增资源。

这是Canvas骨架、IK和分方向附件系统，不是原生Spine工程。静止、走跑和职业动作统一使用新衣身与双侧素材；远侧手臂在衣身后。新人物站立使用同一套平踏鞋，避免起步变鞋大小。正背鞋近共线锚点使用纵向映射，避免重新定位鞋口后产生巨大剪切。

## 验收与预览

- `source/test-npc-v13.mjs`：阿禾与主角像素锁、新人物骨长、图层、双侧素材和185/75px边界。
- `source/test-npc-v13-routes.mjs`：走跑起停、转弯、反向、改目标的完整路线。
- `source/review-npc-v13.mjs`：形象前后对照、三人职业动作画面。
- `source/render-npc-v13.mjs --video`：公开NPCRig输出八方向动作图与22秒视频，另导出兼容浏览器的H.264 Baseline版本。
- 同一套资源被 `npc-lab.html`、`life.html` 与工作场景使用。
