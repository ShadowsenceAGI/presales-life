# V13.1 连接处校准

- 顾言：领口去除头像末端黑圈；前斜/侧面/后斜远臂向肩窝内上归位并做透视收短；裤脚末端半径4.1、沿小腿伸入0.7，五视角四鞋姿前缘在裤脚后重绘。
- 阿禾：仅正面/前斜/侧面及镜像头颈连接修正，其余动作像素保持。
- 小岚、小麦：同方向头颈归位、缩短外露颈长。
- 原头像、服装、鞋片保持原文件，不重新生成面部。连接在Canvas运行图层中处理：原颈部肤色接到衣领，再用原衣领前沿完成遮挡。
- 腿骨、脚踝、脚跟/脚尖落点、位移与步频未改；自定义Canvas骨架/IK，不是原生Spine。

## 再构建

在项目根目录依次运行：

1. `node source/author-npc-v13-1.mjs`（读取已保存的连接点与鞋口边界，保留旧素材）
2. `node source/build-npc-v13-1.mjs`（逐级调用V11/V12/V13并应用本次修正）
3. `node source/stamp-assets.mjs`
4. `node source/test-npc-v13-1.mjs`
5. `node source/review-npc-v13-1.mjs --video`

## 交付

- `exports/npc-v13-1/连接修正对照.png`：V13与V13.1同方向、同姿势实际渲染。
- `exports/npc-v13-1/npc-v13-1-motion.mp4`：18秒、1280×720、540帧、H264 Constrained Baseline，八方向站走跑及75px实际尺寸。
- `exports/npc-v13-1/验收记录.json`：原素材哈希、阿禾授权区外像素、主角、腿骨/支撑/路线、左右臂与裁切检查。
- `work/npc-v13-1/qa`：各方向及关键帧、真实页面和浏览器验收。
