# 阿禾 V12.2 · 前斜远侧左臂

本轮只替换前斜（SE）远侧左臂的放松与屈肘素材；SW使用对应镜像。绿袖肩头无奶白顶边，腕部奶白袖口保留。素材通过当前任务内置 image_gen 生成，提示词见 prompts.json；运行 PNG 只经 FFmpeg 无损移除元数据，保留原尺寸与透明度。

文件：ahe-far-se-source.png（原图）、ahe-far-se-rgba.png（运行图）、far-se-attachments.json（裁片与骨点注册）。新素材独立于近侧手臂，未替换其他方向。

重建顺序：如需重建整个资源清单，先依次运行 author-npc-v11.mjs、author-npc-v12.mjs、author-npc-v12-1.mjs，再运行 author-npc-v12-2.mjs。仅重建本轮时运行后者即可。接着运行 build-npc-v12.mjs 和 stamp-assets.mjs。

验收：test-npc-v12-2.mjs 比较上一版骨点和未涉及画面，检查远臂图层与肩头颜色；review-npc-v12-2.mjs 输出静帧和完整循环；video-npc-v12-2.mjs 通过实际 NPCRig 渲染14秒同相位视频。
