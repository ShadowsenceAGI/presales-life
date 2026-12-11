# 阿禾 V12.1：肩窝和鞋口

沿用原图像素、V12服饰和步频。前斜远侧左臂的身体局部坐标从(.78,.18)改到(.70,.11)，185px绘制尺度下向左约3.87、向上约5.46；肩、肘、腕一起平移，镜像方向同步，原摆动不变。

鞋口原来复用了主角的20组鞋片pivot，部分落在阿禾鞋子的侧壁。ahe-shoe-fit.json记录阿禾原图1402×1122中重新测量的五向四姿鞋口点；保留鞋片尺寸、heel、toe和unit。ahe-shoe-front-rims.json记录20组口沿窄带，随同鞋片变换在细袜前方绘制。袜末端沿小腿方向插入0.7设计像素，仅影响视觉，不改变骨点或支撑时钟。

构建：先运行source/author-npc-v12.mjs（若需重建服装数据），再运行source/author-npc-v12-1.mjs、source/build-npc-v12.mjs、source/stamp-assets.mjs。

本轮没有生成新图。原图定位网格、前后同相位对照及验证输出位于work/npc-v12-1/。本工程使用Canvas骨架与IK，不是原生Spine。
