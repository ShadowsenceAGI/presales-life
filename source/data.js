(function(){
const common=[{id:'idle',label:'自然待机'},{id:'walk',label:'步行巡岗'},{id:'run',label:'小步快跑'},{id:'wave',label:'招手问候'}];
window.TownData={duration:28,characters:[
 {id:'ahe',name:'阿禾',role:'知识与复盘伙伴',place:'复盘书屋',color:'#459f88',tagline:'先找到依据，再把经验留下。',position:[1290,916],
  actions:[...common,{id:'read',label:'翻书查阅'},{id:'carrybook',label:'抱书巡架'},{id:'offerbook',label:'递出参考书'},{id:'point',label:'指引书角'}],
  story:['idle','wave','read','point','offerbook','read'],
  dialogues:[{speaker:'阿禾',text:'早上好，今天想补哪一块知识？'},{speaker:'你',text:'下午有场演示，我想先找一个相似案例。'},{speaker:'阿禾',text:'这份案例标了适用条件，先看蓝色书签。'},{speaker:'阿禾',text:'实现细节在 IT 书角，结论旁边都留了出处。'},{speaker:'阿禾',text:'借你这本。做完演示，再来补上你的新发现。'},{speaker:'你',text:'好，我会把验证结果写进复盘。'}],
  choices:[{label:'找相似案例',reply:'先核对行业、范围和版本，别直接照搬结论。',result:'示例成果：一张带出处的案例卡'},{label:'整理今日复盘',reply:'今天最有用的发现是什么？把过程和结果一起留下。',result:'示例成果：一份待补充的复盘草稿'}]},
 {id:'guyan',name:'顾言',role:'方案顾问',place:'方案工坊',color:'#8761b5',tagline:'先说清问题，再讨论怎么解决。',position:[295,498],
  actions:[...common,{id:'tablet',label:'记录需求'},{id:'point',label:'指讲方案'},{id:'think',label:'停顿思考'},{id:'offerplan',label:'递交方案页'}],
  story:['idle','wave','tablet','think','point','offerplan'],
  dialogues:[{speaker:'顾言',text:'来，先用一句话说清客户要解决什么。'},{speaker:'你',text:'咨询量上来了，但回复慢、知识口径也不一致。'},{speaker:'顾言',text:'我先记下渠道、峰值和现有系统这三项。'},{speaker:'顾言',text:'自动回复覆盖到哪里，还得有证据支撑。'},{speaker:'顾言',text:'把边界画出来，再请小岚验证最关键的链路。'},{speaker:'你',text:'明白，先确认范围，再进入演示。'}],
  choices:[{label:'一起梳理需求',reply:'先补齐现状、目标、约束，再决定功能和优先级。',result:'示例成果：三项待确认需求'},{label:'复核方案边界',reply:'把未验证的能力单独标出来，我们逐条确认。',result:'示例成果：一张方案待确认清单'}]},
 {id:'xiaolan',name:'小岚',role:'演示工程师',place:'演示剧场',color:'#e37b39',tagline:'能跑通的链路，才算演示准备好了。',position:[625,240],
  actions:[...common,{id:'type',label:'调试终端'},{id:'repair',label:'检查连接'},{id:'point',label:'讲解演示'},{id:'celebrate',label:'验证成功'}],
  story:['idle','wave','type','repair','point','celebrate'],
  dialogues:[{speaker:'小岚',text:'来得正好。我们先跑一遍真实使用路径。'},{speaker:'你',text:'我扮客户，先问一个知识库能回答的问题。'},{speaker:'小岚',text:'输入、检索和回复都到了，继续看失败分支。'},{speaker:'小岚',text:'这里没命中，应该提示补充信息，不能编答案。'},{speaker:'小岚',text:'正常链路和兜底都看过，再留一份验证记录。'},{speaker:'你',text:'这下演示的范围和限制都能讲清了。'}],
  choices:[{label:'跑一遍演示',reply:'先按约定脚本验证，结果会留下记录。',result:'示例成果：一份演示验证记录'},{label:'模拟失败分支',reply:'好，这次断开数据源，看提示和恢复是否合理。',result:'示例成果：一个待修复问题及复测步骤'}]},
 {id:'xiaomai',name:'小麦',role:'交付专员',place:'交付驿站',color:'#c38e20',tagline:'交出去的每一项，都要有来处和接手人。',position:[226,824],
  actions:[...common,{id:'carrybox',label:'抱箱搬运'},{id:'scan',label:'扫描核对'},{id:'check',label:'逐项勾选'},{id:'offerplan',label:'移交签收单'}],
  story:['idle','wave','carrybox','scan','check','offerplan'],
  dialogues:[{speaker:'小麦',text:'材料到了。先核对，再装进交付包。'},{speaker:'你',text:'方案、演示记录都在，遗留问题也列出来了。'},{speaker:'小麦',text:'这箱是确认过的内容，未确认的单独放。'},{speaker:'小麦',text:'版本对上了。负责人和验收标准也要核一遍。'},{speaker:'小麦',text:'还有两项待确认，我先挂上黄色提醒。'},{speaker:'你',text:'等责任人确认，再交接给下一位同事。'}],
  choices:[{label:'核对交付包',reply:'逐项看版本、负责人和验收标准，缺项先留待办。',result:'示例成果：一张交付核对表'},{label:'登记遗留问题',reply:'每项都写清影响、接手人和下次确认时间。',result:'示例成果：两项有负责人的遗留任务'}]}
]};})();
