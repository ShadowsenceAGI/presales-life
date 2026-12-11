import fs from 'node:fs';
const dest='exports/hero-v14';fs.mkdirSync(dest,{recursive:true});
const report=JSON.parse(fs.readFileSync('work/hero-v14/test-runtime-checks.json','utf8'));
const panels=[['内侧臂与跑步肩根','compare-run-SE'],['侧跑：腿部与翻脚分开','compare-run-E'],['后斜跑步与肩背连接','compare-run-NE'],['前斜走路内侧遮挡','compare-walk-SE'],['连续挥手 · 正面','compare-wave-S'],['连续挥手 · 侧面','compare-wave-E'],['伸手：保留原手，补齐肩袖','compare-reach-SE'],['后斜伸手：衣摆与裤根','compare-reach-NE']];
for(const file of ['current-contact','eight-directions','eight-wave','eight-reach',...panels.map(p=>p[1])])fs.copyFileSync('work/hero-v14/renders/'+file+'.png',dest+'/'+file+'.png');
const failed=report.checks.filter(x=>!x.pass);
const mirror=report.checks.find(x=>x.name.includes('reflect the actual full figure pixels'));
const mirrorViolations=mirror?.detail?.pixelViolations||[];
const mirrorNote=mirrorViolations.length?`在 ${mirror.detail.pairs} 组实际画布镜像中，有 ${mirrorViolations.length} 组 75 px 挥手超出低幅像素数量门限。超限帧均无大于 32/255 的颜色差，骨架最大镜像误差约 ${mirror.detail.maxJointError.toExponential(1)} px。`:'实际画布和骨架均通过镜像检查。';
const evidence=Object.fromEntries(['final-hero-controls','diagonal-mirror','scene-smoke','video-playback'].flatMap(key=>{const file=`work/hero-v14/browser/${key}.json`;return fs.existsSync(file)?[[key,JSON.parse(fs.readFileSync(file,'utf8'))]]:[];}));
const playback=evidence['video-playback'];
const browserNotes=[
 evidence['final-hero-controls']&&'动作台核对了正常速度下的完整挥手周期、185/75 px 切换及后斜伸手。',
 evidence['diagonal-mirror']&&'前斜走路使用 0.25 倍慢放与同相位左右切换，另查验了前斜跑步。',
 evidence['scene-smoke']&&`现场打开生活街与小家，切换并核对 ${evidence['scene-smoke'].workrooms.length} 间工作室。`,
 playback?.ended&&`对照视频在浏览器从头播放至 ${playback.duration} 秒，播放器报告正常结束。`,
].filter(Boolean);
fs.writeFileSync(dest+'/主角动作对照.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>主角 V14 · 动作与连接对照</title><style>
*{box-sizing:border-box}body{margin:0;background:#edf3ee;color:#18365d;font:16px/1.75 "Microsoft YaHei",sans-serif}main{max-width:1180px;margin:auto;padding:32px 24px 80px}nav{display:flex;gap:24px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid #cad9d0}a{color:#163d78;text-underline-offset:4px}header{padding:32px 0 18px}small{letter-spacing:.1em;color:#0c8b89}h1{font-size:36px;line-height:1.3;margin:12px 0 18px}h2{font-size:22px;margin:30px 0 10px}p{color:#587374;margin:8px 0}video,img{display:block;width:100%;background:#f8f5eb;border-radius:8px}video{max-height:720px}.note{border-left:3px solid #13aead;padding-left:18px;margin:24px 0}table{width:100%;border-collapse:collapse;background:#fff9ed}td,th{padding:13px 16px;border-bottom:1px solid #d4dfd5;text-align:left}th{font-size:14px;color:#6c8179}details{border-top:1px solid #cad9d0;padding:20px 0}summary{cursor:pointer;font-size:20px;font-weight:600}details img{margin-top:16px}footer{margin-top:30px;font-size:14px;color:#6e8079}@media(max-width:650px){main{padding:24px 14px}h1{font-size:27px}td{font-size:14px}}
</style><main><nav><a href="../../hero-lab.html?v=hero-v14&action=run&direction=SW">实时动作台 ↗</a><a href="../../hero-lab.html?v=hero-v14&action=run&direction=W&speed=0.25">侧跑慢放 ↗</a><a href="../../hero-lab.html?v=hero-v14&action=wave&direction=S">正面挥手 ↗</a><a href="../../hero-lab.html?v=hero-v14&action=reach&direction=NW">后斜伸手 ↗</a></nav>
<header><small>HERO V14 · 2026.11.05</small><h1>肩袖接起来，腿脚各自运动。</h1><p>根据本轮六张标注修整。保留原头脸、棕发、蓝外套与橙背包，左右使用整个人物的同一份动作镜像。</p></header>
<table><tr><th>本轮问题</th><th>处理</th></tr><tr><td>斜向内侧臂凸出、跑臂肩根错位</td><td>肩根收入衣身，按原画肩线校准袖帽；远侧由身体自然遮挡。</td></tr><tr><td>侧跑整条小腿跟着鞋倾斜</td><td>髋膝踝继续驱动裤管，仅裤口末端跟随鞋口；降低鞋自身翻转幅度，保持落脚点。</td></tr><tr><td>挥手僵硬且肩袖断接</td><td>重画五向完整袖臂，肩肘腕连续摆动；补上原衣身下的无臂底图。</td></tr><tr><td>伸手切口与空缺</td><td>保留原手掌、腕点和三阶段动作，只补肩袖，收好抬臂时露出的旧裤根。</td></tr></table>
<h2>27 秒前后对照</h2><p>上排 V13，下排 V14；跑步、¼速侧跑、走路、连续挥手、¼速挥手、伸手和75px左右镜像。</p><video controls preload="metadata" poster="current-contact.png" src="hero-v14-review.mp4"></video>
<div class="note"><p>逐帧图均为上排 V13、下排 V14，同一动作周期内八个相位。SE/E/NE为母版；SW/W/NW连同头、骨架和遮挡整体反射。</p></div>
${panels.map(([title,file],i)=>`<details${i===0?' open':''}><summary>${title}</summary><a href="${file}.png" target="_blank"><img loading="lazy" alt="${title}：上V13下V14" src="${file}.png"></a></details>`).join('')}
<h2>八方向与75px</h2><p>大图检查肩袖，小图检查场景中的可读性。</p><img loading="lazy" src="eight-wave.png" alt="八方向挥手及75像素"><img loading="lazy" src="eight-reach.png" alt="八方向伸手及75像素"><img loading="lazy" src="eight-directions.png" alt="跑步与阅读八方向">
<footer>专项检查 ${report.passed}/${report.checks.length} 项通过。${mirrorNote} <a href="验收说明.md">查看实际验收与素材说明</a>。</footer></main></html>`);
fs.copyFileSync('work/hero-v14/test-runtime-checks.json',dest+'/test-runtime-checks.json');
fs.writeFileSync(dest+'/验收说明.md',`# 主角 V14 · 验收与素材

本版对应2026-11-05的六张标注。实时入口： http://127.0.0.1:8796/hero-lab.html?v=hero-v14&action=run&direction=SW 。

## 改动边界

收斜向远肩、校准跑臂袖帽；侧跑裤口只在末端跟鞋，鞋自身少量减小翻转；五向连续挥手；新无臂底图补原衣身空缺；伸手原手图、腕点和三阶段保持。原NPC、B组、场景、经济及存档源不改。

## 数值检查

当前运行时：${report.version}。结果：${report.passed}/${report.checks.length}项通过。创建时间：${report.createdAt}。

${report.checks.map(c=>'- '+(c.pass?'通过':'未通过')+'：'+c.name+(c.error?' — '+c.error:'')).join('\n')}

${mirrorNote} ${failed.length?'严格镜像像素门限及逐帧差异见 test-runtime-checks.json。':''}

## 实际浏览器

${browserNotes.map(note=>'- '+note).join('\n')}

## 保留的动作特性

伸手沿用V13原三阶段动作，阶段切换固有跳跃未增大；本轮没有改成新连续手势。挥手为新2.8秒连续周期。站立、阅读和抱物逐像素对照V13，NPC另作7680个运动姿态和288帧实际画布回归。数字检查不能替代动态观察。

## 素材与可编辑源

- assets/hero-v14：原生成图、运行位图、完整提示词、registration.json、原画肩带像素。
- source/hero-v14-renderer.js：当前编辑源；source/build-hero-v14.mjs：嵌入source/rig.js。
- source/author-hero-v14-assets.mjs：登记与运行图制作。生成图RGB和alpha<240细边保持；alpha≥240内部归一至255，原件保留。
- work/hero-v14/baseline：V13基线。work/hero-v14/browser：实际页面控件与播放证据。
- source/render-hero-v14.mjs：对照图、27秒60fps视频；source/test-hero-v14.mjs：实际绘制与回归检查。

历史生成辅助程序只在显式--rebuild-from-v13时替换当前编辑源，不能误运行覆盖后续修正。
`);
console.log(dest+'/主角动作对照.html');
