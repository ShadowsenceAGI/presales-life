(function(){'use strict';
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v);};
// Each plane is [top left, top right, bottom left], hand aligned to the accepted painting.
// These are new articulated vector parts, not a wobbling background image.
const spec=(type,plane,verb,reply,npc='point',extra={})=>({type,plane,verb,reply,npc,...extra});
const C={
 'intel-research':spec('radar',[[462,414],[523,431],[459,471]],'唤醒研判屏','研判屏亮起来了。我们先放入题单，再看需要查哪些线索。','type',{secondary:[[540,432],[621,454],[537,487]]}),
 'intel-demand':spec('screen',[[989,485],[1083,461],[993,548]],'展开需求雷达','筛选栏已经展开。先把目标说具体，雷达才知道往哪里找。','type'),
 'intel-feed':spec('screen',[[184,695],[265,674],[191,733]],'展开情报摘要','这条线索有摘要，也要有出处。我把阅读页替你翻开了。','tablet'),
 'intel-brand':spec('board',[[603,116],[970,116],[602,268]],'整理证据墙','把渠道卡片排在同一面墙上，缺哪一格就很清楚了。','point',{cards:['Web 来源','微信入口','App 实测','电话 / 邮件']}),
 'intel-supplier':spec('folder',[[1081,228],[1127,228],[1081,267]],'抽出关系档案','关系档案拿到了。顺着来源看，别把关联线直接当成采购关系。'),
 'intel-capture':spec('screen',[[1270,637],[1368,637],[1271,691]],'切换取证窗口','三个窗口分别记录各自的证据，截图和来源要放在一起。','type',{secondary:[[1387,636],[1480,648],[1381,693]]}),
 'intel-library':spec('folder',[[1253,279],[1293,285],[1251,319]],'拉开资料抽屉','找到资料后，再核对它的原件和索引状态。'),
 'tender-project':spec('folder',[[392,170],[439,170],[391,216]],'展开项目卷宗','项目卷宗打开了。先填项目名称，后面的材料才不会串档。','tablet'),
 'tender-files':spec('scanner',[[167,499],[278,507],[145,539]],'扫描原文页','扫描灯走过一遍。接下来检查正文，不能只看文件名。','tablet'),
 'tender-split':spec('board',[[600,68],[929,68],[600,198]],'排列条款卡','原文拆成条款卡了。逐条对照，再分配证明材料。','point',{cards:['原文位置','条款要求','证明材料','责任分工']}),
 'tender-proof':spec('book',[[370,355],[444,362],[344,398]],'翻看证明材料','证明页就在这里，先看这一页具体支持哪条要求。','tablet'),
 'tender-answer':spec('screen',[[1170,491],[1243,482],[1177,539]],'展开应答编辑器','编辑器准备好了。正文、依据和待确认项可以分开整理。','tablet'),
 'tender-review':spec('pen',[[711,261],[755,261],[699,287]],'逐项划线审校','我把核对位置标出来。动画只是审校演练，批准仍要本人确认。','tablet'),
 'tender-export':spec('binder',[[399,604],[491,604],[375,651]],'压合成册装订机','装订杆压下，章节归拢。这份是内部草稿，出门前还要复核。','offerplan'),
 'solution-project':spec('folder',[[637,144],[685,149],[637,192]],'取出项目档案','这一格保留项目上下文。资料、诉求和方案从这里接起来。','tablet'),
 'solution-material':spec('book',[[113,601],[179,618],[90,638]],'摊开客户材料','资料已经摊开，先检查正文是否完整，再谈方案怎么做。','tablet'),
 'solution-goal':spec('board',[[278,177],[507,89],[282,347]],'贴出需求便签','先贴客户的问题，再贴本次要证明的价值。顺序别反过来。','point',{cards:['客户问题','本次目标','方案范围','验收条件']}),
 'solution-spec':spec('blueprint',[[646,366],[968,468],[532,459]],'铺开方案路径','从输入走到输出，再补一个失败分支。方案这样才讲得清。'),
 'solution-confirm':spec('screen',[[1235,190],[1485,266],[1235,326]],'点亮范围确认屏','范围清单已展开。这里确认好，下一站再去剧场排练。','tablet'),
 'demo-target':spec('server',[[1225,198],[1275,198],[1225,323]],'唤醒环境机柜','机柜就绪灯亮了。真正连接前，先核对项目与目标环境。','repair'),
 'demo-build':spec('screen',[[1044,303],[1118,283],[1045,351]],'推起控制台推杆','控制台按步骤展开。中断时要看记录，从正确位置继续。','type',{secondary:[[1136,283],[1216,276],[1136,333]]}),
 'demo-stage':spec('stage',[[359,43],[849,43],[359,247]],'播放一段场景排练','灯光到位，开始排练。先演正常问题，再试一次没有依据的问题。','point'),
 'demo-validate':spec('board',[[1378,203],[1503,266],[1378,384]],'逐条查看验证卡','把预期和实际摆在一起，哪里不一致就留一张问题卡。','point',{cards:['正常提问','未知问题','人工路径']}),
 'demo-record':spec('pen',[[1392,618],[1453,644],[1371,642]],'登记演练记录','记录台准备好了。通过项与失败项都要留下，不只记好看的结果。','type'),
 'handoff-archive':spec('folder',[[401,367],[441,367],[401,410]],'抽出项目归档盒','归档盒打开了。资料、方案、验证记录，逐样核对。','check'),
 'handoff-report':spec('book',[[899,488],[962,488],[898,520]],'翻开交付报告','我把报告翻到摘要页。每句话都应能找到对应的记录。','check'),
 'handoff-folder':spec('package',[[1226,250],[1285,226],[1256,268]],'整理成果包','把成果和说明放在一起，遗留清单也别落下。','scan'),
 'handoff-owner':spec('pen',[[697,515],[775,515],[691,542]],'填写交接登记','登记页已经铺好。交给谁、交什么，先说清楚再签收。','check'),
 'handoff-issues':spec('board',[[931,99],[1180,99],[931,216]],'贴上遗留问题卡','这两张问题卡先留在板上。把接手人和下次确认时间补齐。','point',{cards:['客户词库待补','失败用例复测']}),
 'library-daily':spec('pen',[[1070,410],[1120,421],[1054,428]],'提笔写下今天','写下今天的产出，也写下卡住的地方。几句实话就很有用。','read'),
 'library-weekly':spec('calendar',[[755,116],[871,133],[755,176]],'翻开本周计划','一周摊开来看，目标和实际进展更容易对齐。','point'),
 'library-case':spec('shelfbook',[[329,467],[350,432],[329,518]],'抽出经验案例册','这本先看适用条件。别急着把别人的做法照搬进新项目。','offerbook'),
 'library-knowledge':spec('shelfbook',[[682,444],[702,412],[682,495]],'取下 IT 书册','找到了。先翻目录，再核对出处和版本。','offerbook'),
 'library-output':spec('book',[[1194,742],[1293,742],[1194,776]],'翻开成果索引','索引翻开了。方案在哪、版本是什么，都能在这里留下线索。','read')
};
const poly=(c,points,fill,stroke)=>{c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}};
function box(c,x,y,w,h,fill,r=4,stroke){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}}
function line(c,a,b,color,width=2){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();}
function plane(c,q,fn){c.save();c.transform((q[1][0]-q[0][0])/200,(q[1][1]-q[0][1])/200,(q[2][0]-q[0][0])/120,(q[2][1]-q[0][1])/120,q[0][0],q[0][1]);fn();c.restore();}
function paper(c,x,y,w,h,color='#fff8df'){box(c,x+2,y+3,w,h,'#17344835',1);box(c,x,y,w,h,color,1,'#a99a7a');for(let i=0;i<5;i++)line(c,[x+w*.15,y+14+i*(h-24)/5],[x+w*(i===4?.64:.86),y+14+i*(h-24)/5],i===0?'#4d849e':'#bdc4bb',2);}
function pulse(t,offset=0){return .45+.55*Math.sin(t*2+offset)**2;}
function screen(c,t,p,kind='screen',active=true){
 box(c,0,0,200,120,'#0f4268',2);const g=c.createLinearGradient(0,0,200,120);g.addColorStop(0,'#1c6d92');g.addColorStop(1,'#0d305e');box(c,2,2,196,116,g,2);c.save();c.beginPath();c.rect(4,4,192,112);c.clip();
 for(let i=0;i<5;i++)line(c,[8,i*24+15],[193,i*24+15],'#52cde120',1);for(let i=0;i<6;i++)line(c,[i*34,4],[i*34,120],'#52cde120',1);
 if(kind==='radar'){c.translate(100,61);for(const r of [18,35,51]){c.strokeStyle='#69dcdf65';c.lineWidth=1.7;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();}c.rotate(t*(active?1.9:.45));const grad=c.createConicGradient?.(0,0,0);if(grad){grad.addColorStop(0,'#78ffe680');grad.addColorStop(.22,'#78ffe600');grad.addColorStop(1,'#78ffe600');c.fillStyle=grad;}else c.fillStyle='#78ffe64d';c.beginPath();c.moveTo(0,0);c.arc(0,0,51,0,.95);c.closePath();c.fill();line(c,[0,0],[51,0],'#9cffe5',2);c.rotate(-t*(active?1.9:.45));for(const [i,pt]of [[-23,15],[30,-20],[14,34]].entries()){c.globalAlpha=pulse(t,i);box(c,pt[0]-3,pt[1]-3,6,6,'#ffe49b',3);}}
 else {for(let i=0;i<4;i++){const h=15+36*(.5+.5*Math.sin(t*1.1+i));box(c,12+i*21,102-h,13,h,i%2?'#9bf1e8':'#63b6e2',1);}for(let i=0;i<5;i++){box(c,108,23+i*15,8,8,i===Math.floor(t)%5?'#ffe29a':'#498cb0',2);line(c,[123,27+i*15],[183,27+i*15],'#78c6dc',3);}box(c,9,9,75,4,'#a1ecf6',2);const scan=(t*.22%1)*120;c.fillStyle='#b0ffff0c';c.fillRect(0,scan,200,13);}
 c.restore();box(c,5,111,190*clamp(p),3,'#9eead4',1);
}
function board(c,t,p,calendar=false,cards=[]){
 box(c,0,0,200,120,calendar?'#fff1d4dd':'#f9f4e6bd',1,'#c6bba488');
 if(calendar){for(let i=0;i<7;i++)line(c,[8+i*27,21],[8+i*27,114],'#d9c5a0',1);for(let i=0;i<4;i++)line(c,[8,21+i*28],[193,21+i*28],'#d9c5a0',1);box(c,8,5,184,11,'#477f77',1);}
 const colors=['#75cad2','#f5c971','#91b9d1','#efac85'];for(let i=0;i<(cards.length||4);i++){let f=ease((p*1.35-i*.12)/.45);const x=calendar?13+i*27:13+(i%2)*95,y=(calendar?30:14+Math.floor(i/2)*52)-28*(1-f);c.globalAlpha=f;box(c,x+2,y+3,calendar?21:77,calendar?23:39,'#17344822',2);box(c,x,y,calendar?21:77,calendar?23:39,colors[i],2);if(!calendar){c.fillStyle='#28516e';c.font='bold 8px "Microsoft YaHei"';c.fillText(cards[i]||'待核对',x+8,y+17);for(let j=0;j<2;j++)line(c,[x+9,y+25+j*6],[x+60-j*8,y+25+j*6],'#28516e70',1.2);box(c,x+34,y+2,5,5,'#e37d52',3);}}
 c.globalAlpha=1;if(!calendar&&p>.65){line(c,[92,33],[108,33],'#6598a6',2);if(cards.length>2)line(c,[51,57],[51,66],'#6598a6',2);if(cards.length>3)line(c,[146,57],[146,66],'#6598a6',2);}
}
function book(c,t,p){
 const f=ease(p*2.8);box(c,-4,2,208,119,'#315b70',3,'#22364d');paper(c,2,4,96,108);paper(c,102,4,96,108);line(c,[100,4],[100,112],'#b39b76',3);
 const q=(t*.62)%1,theta=Math.PI*q,edge=100+96*Math.cos(theta),lift=23*Math.sin(theta)*f;
 poly(c,[[100,4],[edge,4-lift],[edge,108-lift],[100,112]],q<.5?'#fff9e7':'#e9dfc9','#a99d83');if(q<.45){for(let i=0;i<5;i++){const yy=23+i*15;line(c,[103,yy],[edge-8,yy-lift],'#b4c4c1',1.5);}}
}
function pen(c,t,p){paper(c,0,0,200,120);const count=Math.floor(p*26);c.save();c.strokeStyle='#336588';c.lineWidth=2.3;for(let i=0;i<count;i++){const row=Math.floor(i/7),col=i%7,x=25+col*20,y=35+row*19;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+5,y-8,x+10,y);c.quadraticCurveTo(x+15,y+5,x+17,y-3);c.stroke();}const x=25+(count%7)*20,y=35+Math.floor(count/7)*19;c.translate(x,y);c.rotate(.45+Math.sin(t*6)*.04);poly(c,[[0,0],[8,-5],[30,-73],[20,-76]],'#e4b049','#6a563d');poly(c,[[0,0],[8,-5],[3,-12]],'#e9ddbf','#736d65');c.restore();}
function scanner(c,t,p){box(c,-8,-10,216,139,'#293e56',7,'#e9e5d7');c.save();c.beginPath();c.rect(0,0,200,120);c.clip();paper(c,16,-18+36*ease(p*2),169,122);const y=10+(t*.55%1)*103;const g=c.createLinearGradient(0,y-13,0,y+5);g.addColorStop(0,'#7efcea00');g.addColorStop(.8,'#70ffe2bb');g.addColorStop(1,'#edfff6');c.fillStyle=g;c.fillRect(0,y-13,200,18);c.restore();box(c,187,114,7,4,'#a4f4d2',1);}
function binder(c,t,p){paper(c,7,5,186,112);for(let i=0;i<13;i++){c.strokeStyle='#243947';c.lineWidth=3;c.beginPath();c.ellipse(12+i*14,8,3,8,0,0,TAU);c.stroke();}const press=Math.sin(Math.PI*clamp(p/.8));c.save();c.translate(0,18+press*24);box(c,-8,-8,216,17,'#3c5574',4,'#182c42');box(c,5,-6,184,5,'#91b6c1',2);c.restore();if(p>.82)box(c,162,85,28,19,'#d9a849',2);}
function folder(c,t,p){
 const pull=Math.sin(Math.PI*clamp(p/1.8))*26;box(c,0,0,200,120,'#263e4c',2,'#182e42');box(c,6,5,188,100,'#d8c9a2',1);for(let i=0;i<5;i++)box(c,14+i*35,18-pull,27,83,['#e1b14f','#f3e3bb','#719cab','#f3e3bb','#9bc0b9'][i],1,'#687c7a');box(c,0,65+pull,200,53,'#779a99',2,'#324b51');box(c,62,80+pull,75,16,'#e8d9b1',2,'#7f8272');line(c,[81,87+pull],[119,87+pull],'#8d7446',4);
}
function shelfbook(c,t,p){const pull=26*ease(p*3);box(c,0,0,200,120,'#233d3b',1);poly(c,[[0,0],[200,0],[200+pull,20],[pull,20]],'#eedeb5','#5a766b');box(c,pull,20,200,100,'#3b7d7f',2,'#203a47');box(c,pull+10,29,180,5,'#d7b458',1);box(c,pull+10,101,180,5,'#d7b458',1);box(c,pull+72,44,57,39,'#f7e4b2',1);line(c,[pull+84,57],[pull+118,57],'#4b7173',3);line(c,[pull+84,68],[pull+111,68],'#4b7173',3);}
function blueprint(c,t,p){
 box(c,0,0,200,120,'#f4eed9ee',1);for(let i=0;i<8;i++)line(c,[i*28,0],[i*28,120],'#68a9c532',.6);for(let i=0;i<5;i++)line(c,[0,i*26],[200,i*26],'#68a9c532',.6);
 const pts=[[20,57],[66,28],[115,57],[172,30],[172,94],[111,94]],progress=p*5;
 for(let i=1;i<pts.length;i++){const q=clamp(progress-i+1);line(c,pts[i-1],[pts[i-1][0]+(pts[i][0]-pts[i-1][0])*q,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*q],'#328ba7',2.6);}
 pts.forEach((pt,i)=>{if(progress<i-.5)return;box(c,pt[0]-10,pt[1]-9,20,18,i===4?'#eeb967':'#b5dcd6',3,'#3d8497');});
 const i=Math.min(4,Math.floor(progress)),q=clamp(progress-i),a=pts[i],b=pts[i+1];c.save();c.translate(a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q);poly(c,[[0,0],[5,-1],[20,-27],[15,-30]],'#dc9e42','#64543f');c.restore();
}
function stage(c,t,p){
 const g=c.createLinearGradient(0,0,200,120);g.addColorStop(0,'#203e7970');g.addColorStop(1,'#6958a050');box(c,0,0,200,120,g,1);for(let i=0;i<12;i++){const x=(i*43)%190+5,y=(i*19)%80+5;c.fillStyle='#bfe8fd';c.globalAlpha=pulse(t*.5,i)*.6;c.fillRect(x,y,1,1);}c.globalAlpha=1;
 for(let i=0;i<4;i++){const x=14+i*43,q=ease((p-i*.12)*3);box(c,x,84-45*q,30,45*q,'#94bbd633',2,'#9bd6e399');line(c,[x+5,84-36*q],[x+24,84-36*q],'#b9edee',2);}
 const q=clamp(p*1.8),x=20+150*q;c.fillStyle='#ffdb8a';c.beginPath();c.arc(x,98,4,0,TAU);c.fill();line(c,[20,98],[x,98],'#ffdb8a',2);box(c,9,8,57,9,'#c5f4f4',1);c.fillStyle='#295578';c.font='bold 6px sans-serif';c.fillText('DEMO / REHEARSAL',12,14);
 if(p>.38){box(c,28,29,67,17,'#f5f4e6',3);line(c,[34,35],[83,35],'#5d88a2',2);line(c,[34,40],[71,40],'#8cb2bf',1.3);}if(p>.7){box(c,109,52,69,17,'#b0e5d7',3);line(c,[116,59],[167,59],'#3a7d7d',2);}
}
function server(c,t,p){box(c,0,0,200,120,'#263754',2);for(let i=0;i<6;i++){box(c,7,6+i*19,186,13,'#49577d',2);box(c,13,10+i*19,142,4,i/6<p?'#a6e6de':'#857ac7',1);c.fillStyle=(Math.floor(t*3+i)%3)?'#ffe2a0':'#58658a';c.beginPath();c.arc(182,12+i*19,2.5,0,TAU);c.fill();}}
function parcel(c,t,p){box(c,0,0,200,120,'#ab814d',2,'#714f31');box(c,8,8,184,104,'#e6c191',1);const fold=ease(p*2),h=60*fold;poly(c,[[0,0],[200,0],[200,h],[0,h]],'#e0b779','#9c754b');poly(c,[[0,120],[200,120],[200,120-h],[0,120-h]],'#edc58c','#9c754b');if(p>.5){const w=200*ease((p-.5)*2);box(c,0,53,w,14,'#f5ddad',1);for(let x=15;x<w;x+=25)line(c,[x,56],[x+9,64],'#d2af79',1);}}
const renderers={radar:(c,t,p,a)=>screen(c,t,p,'radar',a),screen:(c,t,p,a)=>screen(c,t,p,'screen',a),board:(c,t,p,a,cfg)=>board(c,t,p,false,cfg?.cards),calendar:(c,t,p)=>board(c,t,p,true),book,pen,scanner,binder,folder,shelfbook,blueprint,stage,server,package:parcel};
function draw(c,room,t,interaction){
 // Electronic surfaces have their own quiet life even before a character arrives.
 for(const s of room.stations){const cfg=C[s.id];if(!cfg)continue;const active=interaction&&interaction.station===s.id&&['operating','ready','feedback'].includes(interaction.phase);const ambient=['screen','radar','server'].includes(cfg.type);if(!active&&!ambient)continue;
 const age=active?interaction.elapsed:0,p=active?clamp(age/3.6):.12;const tt=active?(interaction.phase==='ready'?3.6+(age-4.2)*.12:age):t*.28;c.save();c.globalAlpha=active?(.75+.25*ease(age*3)):.56;
 if(cfg.type==='shelfbook'){plane(c,cfg.plane,()=>box(c,0,0,200,120,'#273c37',1));c.translate(18*ease(p*3),9*ease(p*3));}
 plane(c,cfg.plane,()=>renderers[cfg.type](c,tt,p,active,cfg));if(cfg.secondary)plane(c,cfg.secondary,()=>screen(c,tt+.9,p,'radar',active));c.restore();
 }
 // The large wall radar and theatre light spill belong to the room, not a selected hotspot.
 if(room.id==='intel'){c.save();c.globalAlpha=.17;plane(c,[[444,151],[487,143],[444,192]],()=>screen(c,t*.35,.4,'radar',false));c.restore();}
 if(room.id==='demo'){c.save();const active=interaction?.station==='demo-stage'&&interaction.phase!=='walking';c.globalAlpha=active?.09:.025;for(const x of [280,430,610,800]){const dx=Math.sin(t*.32+x)*50;const g=c.createLinearGradient(x,48,x+dx,340);g.addColorStop(0,'#ffe6a0');g.addColorStop(1,'#ffe6a000');poly(c,[[x-3,48],[x+3,48],[x+100+dx,340],[x-80+dx,340]],g);}c.restore();}
}
// Trace the four corners on the working surface. Keep all text in the
// dialogue so it cannot cover a face or a neighbouring desk.
function overlay(c,room,t,interaction){
 if(!interaction?.station || !['operating','feedback'].includes(interaction.phase))return;
 const cfg=C[interaction.station];
 if(!cfg || !room.stations.some(s=>s.id===interaction.station))return;
 const age=interaction.elapsed;
 const [a,b,d]=cfg.plane;
 const points=[a,b,[b[0]+d[0]-a[0],b[1]+d[1]-a[1]],d];
 c.save();
 c.globalAlpha=.88*Math.min(1,age*4,Math.max(0,(4.2-age)*3));
 c.lineWidth=2.6;c.lineCap=c.lineJoin='round';
 c.shadowBlur=7;c.shadowColor='#194760';
 c.strokeStyle=interaction.phase==='operating'?'#99fff0':'#ffdc99';
 const inset=4+2*Math.cos(age*4);
 for(const [i,corner] of points.entries()){
    const [x,y]=corner;
    c.beginPath();
    for(const adjacent of [points[(i+1)%4],points[(i+3)%4]]){
      const u=adjacent[0]-x,v=adjacent[1]-y;
      const length=Math.hypot(u,v);
      const scale=Math.min(.27,(12+inset)/length);
      c.moveTo(x,y);c.lineTo(x+u*scale,y+v*scale);
    }
    c.stroke();
 }
 c.restore();
}
window.PropInteractions={catalog:C,draw,overlay,renderers,plane};
})();
