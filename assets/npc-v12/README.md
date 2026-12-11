# NPC V12

阿禾：保留原五向头脸，短开衫、奶油色衬衫、领结、青色及膝裙与深色打底袜。新衣身与完整袖臂由当前 Codex 内置 image_gen 生成，提示词见 prompts.json。原生成图与无损规范化运行图均保留；规范化只移除不兼容 PNG 元数据，不改尺寸和像素。

五个视角分别绘制。ahe-attachments.json 记录每个衣身的裁切、领口及每个完整手臂的肩、肘、腕。后斜衣身镜像匹配原头脸朝向，远臂先绘制。裙摆只在腰下跟随走跑轻摆，领口和肩根固定在上身。

四人腿根重新固定在躯干骨点，鞋偏移只作用在鞋附件。保留每人原有步频与腿骨长。其他三人的静止美术和主角动作不变。

构建顺序：node source/author-npc-v12.mjs → node source/build-npc-v12.mjs → node source/stamp-assets.mjs。使用自定义 Canvas 骨架、IK 和附件网格；不是原生 Spine 文件。
