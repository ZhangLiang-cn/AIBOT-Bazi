'use strict';

const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const ELEMENTS = ['木','火','土','金','水'];
const STEM_ELEMENT = {甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水'};
const STEM_POLARITY = {甲:'阳',乙:'阴',丙:'阳',丁:'阴',戊:'阳',己:'阴',庚:'阳',辛:'阴',壬:'阳',癸:'阴'};
const BRANCH_ELEMENT = {子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水'};
const HIDDEN_STEMS = {
  子:['癸'], 丑:['己','癸','辛'], 寅:['甲','丙','戊'], 卯:['乙'], 辰:['戊','乙','癸'],
  巳:['丙','戊','庚'], 午:['丁','己'], 未:['己','丁','乙'], 申:['庚','壬','戊'],
  酉:['辛'], 戌:['戊','辛','丁'], 亥:['壬','甲']
};
const GENERATES = {木:'火',火:'土',土:'金',金:'水',水:'木'};
const CONTROLS = {木:'土',土:'水',水:'火',火:'金',金:'木'};
const STEM_COMBINES = {'甲己':'土','己甲':'土','乙庚':'金','庚乙':'金','丙辛':'水','辛丙':'水','丁壬':'木','壬丁':'木','戊癸':'火','癸戊':'火'};
const BRANCH_RELATIONS = {
  六冲: [['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']],
  六合: [['子','丑'],['寅','亥'],['卯','戌'],['辰','酉'],['巳','申'],['午','未']],
  六害: [['子','未'],['丑','午'],['寅','巳'],['卯','辰'],['申','亥'],['酉','戌']],
  六破: [['子','酉'],['丑','辰'],['寅','亥'],['卯','午'],['巳','申'],['未','戌']],
  相刑: [['子','卯'],['寅','巳'],['巳','申'],['申','寅'],['丑','戌'],['戌','未'],['未','丑']]
};
const TRIPLETS = [
  {type:'三合局', branches:['申','子','辰'], element:'水'},
  {type:'三合局', branches:['亥','卯','未'], element:'木'},
  {type:'三合局', branches:['寅','午','戌'], element:'火'},
  {type:'三合局', branches:['巳','酉','丑'], element:'金'},
  {type:'三会方', branches:['寅','卯','辰'], element:'木'},
  {type:'三会方', branches:['巳','午','未'], element:'火'},
  {type:'三会方', branches:['申','酉','戌'], element:'金'},
  {type:'三会方', branches:['亥','子','丑'], element:'水'}
];
const SELF_PUNISH = ['辰','午','酉','亥'];

function tenGod(dayStem, targetStem) {
  const de = STEM_ELEMENT[dayStem], te = STEM_ELEMENT[targetStem];
  if (!de || !te) return '未知';
  const samePolarity = STEM_POLARITY[dayStem] === STEM_POLARITY[targetStem];
  if (de === te) return samePolarity ? '比肩' : '劫财';
  if (GENERATES[de] === te) return samePolarity ? '食神' : '伤官';
  if (CONTROLS[de] === te) return samePolarity ? '偏财' : '正财';
  if (CONTROLS[te] === de) return samePolarity ? '七杀' : '正官';
  if (GENERATES[te] === de) return samePolarity ? '偏印' : '正印';
  return '未知';
}

function elementRelation(dayElement, otherElement) {
  if (dayElement === otherElement) return '比劫';
  if (GENERATES[otherElement] === dayElement) return '印星';
  if (GENERATES[dayElement] === otherElement) return '食伤';
  if (CONTROLS[dayElement] === otherElement) return '财星';
  if (CONTROLS[otherElement] === dayElement) return '官杀';
  return '未知';
}

function countBy(list, keyFn) {
  const out = {};
  for (const item of list) {
    const key = keyFn(item);
    if (key) out[key] = (out[key] || 0) + 1;
  }
  return out;
}

function findStemRelations(pillars) {
  const stems = pillars.filter(p => p && p.stem).map(p => ({stem:p.stem, position:p.position}));
  const out = [];
  for (let i=0;i<stems.length;i++) for (let j=i+1;j<stems.length;j++) {
    const a=stems[i], b=stems[j], key=a.stem+b.stem;
    if (STEM_COMBINES[key]) out.push({type:'天干五合', pair:[a.position,b.position], stems:[a.stem,b.stem], candidateElement:STEM_COMBINES[key], note:'有合象不等于已经合化；须检查月令、化神、根气及争合妒合。'});
  }
  return out;
}

function findBranchRelations(pillars) {
  const branches = pillars.filter(p => p && p.branch).map(p => ({branch:p.branch, position:p.position}));
  const out = [];
  for (const [type,pairs] of Object.entries(BRANCH_RELATIONS)) {
    for (let i=0;i<branches.length;i++) for (let j=i+1;j<branches.length;j++) {
      const a=branches[i], b=branches[j];
      if (pairs.some(pair => pair.includes(a.branch) && pair.includes(b.branch))) {
        out.push({type, pair:[a.position,b.position], branches:[a.branch,b.branch]});
      }
    }
  }
  for (const b of branches) if (SELF_PUNISH.includes(b.branch)) {
    const same = branches.filter(x=>x.branch===b.branch);
    if (same.length>1 && same[0].position===b.position) out.push({type:'自刑', pair:same.map(x=>x.position), branches:same.map(x=>x.branch)});
  }
  for (const group of TRIPLETS) {
    const present = group.branches.filter(x=>branches.some(b=>b.branch===x));
    if (present.length>=2) {
      out.push({type:group.type, branches:present, positions:branches.filter(b=>present.includes(b.branch)).map(b=>b.position), candidateElement:group.element, completeness:present.length===3?'三支齐全':'半合/会候选', note:'两支出现仅记为候选；不得直接断定成局或化气。'});
    }
  }
  return out;
}

function calculateStrength(pillars, dayStem) {
  const dayElement = STEM_ELEMENT[dayStem];
  const month = pillars.find(p=>p.key==='month');
  if (!month || !dayElement) return {label:'无法判断', confidence:'低', reasons:['缺少日干或月柱数据。']};
  const monthHidden = month.hiddenStems || [];
  const monthMain = monthHidden[0];
  const monthMainGod = monthMain ? tenGod(dayStem, monthMain.stem) : '未知';
  let support = 0, restraint = 0;
  const reasons = [];
  if (['比肩','劫财','正印','偏印'].includes(monthMainGod)) {
    support += 2.6;
    reasons.push(`月令主气${monthMain.stem}为${monthMainGod}，对日主形成直接帮扶（权重较高）。`);
  } else if (monthMainGod !== '未知') {
    restraint += 0.8;
    reasons.push(`月令主气${monthMain.stem}为${monthMainGod}，不属于直接帮身力量。`);
  }
  for (const p of pillars) {
    if (!p) continue;
    if (p.key !== 'day' && p.stem) {
      const god=tenGod(dayStem,p.stem);
      if (god==='比肩'||god==='劫财') support+=1.1;
      else if (god==='正印'||god==='偏印') support+=0.9;
      else restraint+=0.45;
    }
    for (let i=0;i<(p.hiddenStems||[]).length;i++) {
      const h=p.hiddenStems[i], god=tenGod(dayStem,h.stem);
      const w=[1,0.55,0.3][i] || 0.2;
      if (god==='比肩'||god==='劫财') support+=1.45*w;
      else if (god==='正印'||god==='偏印') support+=1.05*w;
      else restraint+=0.42*w;
    }
  }
  const score=Number((support-restraint).toFixed(2));
  let label='中和倾向';
  if (score>=3.2) label='偏旺倾向';
  else if (score<=-1.8) label='偏弱倾向';
  reasons.push(`帮扶证据约${support.toFixed(2)}，泄耗克制证据约${restraint.toFixed(2)}；该数值仅用于同一规则集内的初筛，不是古籍统一量表。`);
  reasons.push('最终旺衰必须结合月令司令、根气远近、透干、合化、格局及寒暖燥湿复核，不能只按分数定喜忌。');
  return {label, score, support:Number(support.toFixed(2)), restraint:Number(restraint.toFixed(2)), monthCommand:{mainHiddenStem:monthMain?.stem||null, tenGod:monthMainGod}, confidence:'中低（启发式证据初判）', reasons};
}

function determinePattern(pillars, dayStem) {
  const month=pillars.find(p=>p.key==='month');
  const hidden=month?.hiddenStems||[];
  const main=hidden[0];
  if (!main) return {candidate:'无法判定', status:'缺少月令藏干数据', basis:[]};
  const god=tenGod(dayStem,main.stem);
  const map={正官:'正官格候选',七杀:'七杀格候选',正财:'正财格候选',偏财:'偏财格候选',正印:'正印格候选',偏印:'偏印格候选',食神:'食神格候选',伤官:'伤官格候选',比肩:'建禄格候选',劫财:'月劫格/羊刃格候选'};
  const visible=pillars.filter(p=>p&&p.key!=='day').map(p=>p.stem).filter(Boolean);
  const godRevealed=visible.some(stem=>tenGod(dayStem,stem)===god);
  return {
    candidate:map[god]||'格局候选待复核',
    monthMainQi:main.stem,
    monthMainQiTenGod:god,
    revealed:godRevealed,
    status:godRevealed?'月令主气对应十神有透干呼应':'月令主气未见同类十神透干',
    basis:['以月令为提纲，先看月支藏干主气及透干关系。','格局是否成立、清纯、成败及有无相神救应，需结合全局复核。'],
    caution:'此处只输出格局候选，不以月令主气单点自动定格局高低；建禄、月劫、羊刃及变格尤其需要专项复核。'
  };
}

function selectYongShenCandidates(strength, dayStem, monthBranch) {
  const dayElement=STEM_ELEMENT[dayStem];
  const resource=Object.keys(GENERATES).find(e=>GENERATES[e]===dayElement);
  const output=GENERATES[dayElement];
  const wealth=CONTROLS[dayElement];
  const officer=Object.keys(CONTROLS).find(e=>CONTROLS[e]===dayElement);
  let supportDirection=[];
  if (strength.label==='偏弱倾向') supportDirection=[resource,dayElement];
  else if (strength.label==='偏旺倾向') supportDirection=[output,officer];
  else supportDirection=[resource,output,officer];
  const climate=({亥:'冬令偏寒',子:'冬令偏寒',丑:'冬末湿寒',巳:'夏令偏热',午:'夏令偏热',未:'夏末燥热',寅:'春令渐暖',卯:'春令偏温',辰:'春末湿土',申:'秋令渐凉',酉:'秋令偏燥',戌:'秋末燥土'})[monthBranch]||'季节气候待核';
  return {
    yongShenConclusion:'暂不自动锁定单一用神',
    strengthBasedCandidates:supportDirection,
    methodChecks:{
      扶抑法:`按${strength.label}初判，扶抑候选方向为${supportDirection.join('、')}。`,
      调候法:`月令气候背景：${climate}。须按日主与月令查《穷通宝鉴》具体条目，不能仅凭季节直接指定用神。`,
      病药法:'检查全局是否存在某一五行过旺、受制过重或关键环节失衡，再确定病处与药神；当前只提供结构线索。',
      通关法:'检查相克两端是否有中间五行承接生化；若无明确证据，不强行指定通关用神。'
    },
    referenceElements:{dayMaster:dayElement,resource,output,wealth,officer},
    caution:'喜用神须综合格局用神、扶抑、调候、病药、通关，并检验大运是否助用或破格。若不同方法冲突，应展示冲突及取舍依据，不得给出伪精确的唯一答案。'
  };
}

function calculateShenSha(pillars, dayStem) {
  const dayBranch=pillars.find(p=>p.key==='day')?.branch;
  const yearBranch=pillars.find(p=>p.key==='year')?.branch;
  const positions={};
  for(const p of pillars) if(p&&p.branch) positions[p.branch]=(positions[p.branch]||[]).concat(p.position);
  const found=[];
  const add=(name, target, source)=>{
    if(target && positions[target]) found.push({name, branch:target, positions:positions[target], source});
  };
  const tianYi={甲:['丑','未'],戊:['丑','未'],庚:['丑','未'],乙:['子','申'],己:['子','申'],丙:['亥','酉'],丁:['亥','酉'],壬:['卯','巳'],癸:['卯','巳'],辛:['寅','午']};
  for(const b of (tianYi[dayStem]||[])) add('天乙贵人',b,'以日干起例');
  const groupMap=(b, table)=>{for(const [keys,val] of table) if(keys.includes(b)) return val;return null;};
  const peach=[['申子辰','酉'],['寅午戌','卯'],['巳酉丑','午'],['亥卯未','子']];
  const horse=[['申子辰','寅'],['寅午戌','申'],['巳酉丑','亥'],['亥卯未','巳']];
  const canopy=[['申子辰','辰'],['寅午戌','戌'],['巳酉丑','丑'],['亥卯未','未']];
  const general=[['申子辰','子'],['寅午戌','午'],['巳酉丑','酉'],['亥卯未','卯']];
  for(const [label,table] of [['桃花',peach],['驿马',horse],['华盖',canopy],['将星',general]]) {
    for(const [source,b] of [['以日支起例',dayBranch],['以年支起例',yearBranch]]) {
      const target=groupMap(b,table); if(target) add(label,target,source);
    }
  }
  const yangRen={甲:'卯',乙:'寅',丙:'午',丁:'巳',戊:'午',己:'巳',庚:'酉',辛:'申',壬:'子',癸:'亥'};
  const luShen={甲:'寅',乙:'卯',丙:'巳',丁:'午',戊:'巳',己:'午',庚:'申',辛:'酉',壬:'亥',癸:'子'};
  const wenChang={甲:'巳',乙:'午',丙:'申',丁:'酉',戊:'申',己:'酉',庚:'亥',辛:'子',壬:'寅',癸:'卯'};
  add('羊刃',yangRen[dayStem],'以日干起例');
  add('禄神',luShen[dayStem],'以日干起例');
  add('文昌贵人',wenChang[dayStem],'以日干起例');
  return {found, note:'仅列出当前规则表可核验的常见神煞；神煞为辅助信息，不得凌驾于月令、格局、旺衰和岁运主线。不同典籍、派别的起例可能存在差异。'};
}

function summarizeTenGods(pillars) {
  const visible=[], hidden=[];
  for(const p of pillars) {
    if(!p) continue;
    if(p.key!=='day' && p.stemGod) visible.push({god:p.stemGod,position:p.position,stem:p.stem});
    for(const h of p.hiddenStems||[]) hidden.push({god:h.tenGod,stem:h.stem,branch:p.branch,position:p.position,rank:h.rank});
  }
  return {visible,hidden,visibleCounts:countBy(visible,x=>x.god),hiddenCounts:countBy(hidden,x=>x.god)};
}

function summarizeElements(pillars) {
  const visibleStems=[], branches=[], hiddenStems=[];
  for(const p of pillars) {
    if(!p) continue;
    if(p.stem) visibleStems.push({element:STEM_ELEMENT[p.stem],stem:p.stem,position:p.position});
    if(p.branch) branches.push({element:BRANCH_ELEMENT[p.branch],branch:p.branch,position:p.position});
    for(const h of p.hiddenStems||[]) hiddenStems.push({element:STEM_ELEMENT[h.stem],stem:h.stem,position:p.position,rank:h.rank});
  }
  const counts=items=>Object.fromEntries(ELEMENTS.map(e=>[e,items.filter(x=>x.element===e).length]));
  return {visibleStemCounts:counts(visibleStems),branchCounts:counts(branches),hiddenStemCounts:counts(hiddenStems),visibleStems,branches,hiddenStems,note:'三类统计分开显示，不将简单数量直接等同五行旺衰；旺衰还要看月令、根气、透干、合化与气候。'};
}

function buildLifeTopics(pillars, tenGods, elements, strength, pattern, yongShen, shenSha, gender) {
  const v=tenGods.visibleCounts, h=tenGods.hiddenCounts;
  const total=god=> (v[god]||0)+(h[god]||0);
  const spouseStars=gender==='male'?['正财','偏财']:gender==='female'?['正官','七杀']:[];
  const spouseLabel=gender==='male'?'传统男命以财星观察配偶星':gender==='female'?'传统女命以官杀观察配偶星':'性别未提供，不按男命/女命映射配偶星';
  const dayP=pillars.find(p=>p.key==='day'), timeP=pillars.find(p=>p.key==='time');
  const dayBranchRelations=(pillars.relations||[]).filter(r=>(r.pair||r.positions||[]).includes('日柱'));
  const topic=(title,evidence,reading,caution)=>({title,natal_signals:evidence,interpretation_guidance:reading,caution});
  return {
    overall:topic('整体命局',[`日主旺衰：${strength.label}`,`月令格局候选：${pattern.candidate}`,`扶抑候选：${yongShen.strengthBasedCandidates.join('、')}`],'先以日主和月令为主轴，再看十神分布、干支关系、用神取舍及岁运是否引动。必须先给总体结构，再解释具体领域。','不得把单一神煞或某一五行数量当作命运结论。'),
    personality:topic('性格与行为倾向',[`日主：${dayP?.stem||'未知'}（${STEM_ELEMENT[dayP?.stem]||'未知'}）`,`十神显隐：${JSON.stringify(tenGods.visibleCounts)} / 藏干：${JSON.stringify(tenGods.hiddenCounts)}`],'以日主五行、日干阴阳、月令及显著十神组合解释优势、压力反应、沟通与决策风格；同时说明过度表现时的另一面。','性格描述是传统象义归纳，不是心理测评或人格诊断。'),
    career:topic('事业与职业发展',[`官杀（正官+七杀）：${total('正官')+total('七杀')}`,`印星（正印+偏印）：${total('正印')+total('偏印')}`,`食伤（食神+伤官）：${total('食神')+total('伤官')}`,`格局候选：${pattern.candidate}`],'分别分析规则/组织/管理、专业学习/资质、表达创造/技术输出三类信号；结合格局成败与大运判断职业环境和阶段变化。','不能仅凭官星多少断定官职，也不能保证升职、创业或录用结果。'),
    wealth:topic('财富与资源',[`正财：${total('正财')}`,`偏财：${total('偏财')}`,`日主状态：${strength.label}`,`财星元素：${yongShen.referenceElements.wealth}`],'区分稳定收入、项目/经营/机会型资源等传统象义；重点判断财星与日主承载力、官印食伤之间的关系，再看财星被岁运引动的年份。','不得将命理判断包装成投资建议、收益承诺或具体金额预测。'),
    marriage_relationship:topic('婚恋与伴侣关系',[`${spouseLabel}；对应星：${spouseStars.join('、')}`,`配偶宫（日支）：${dayP?.branch||'未知'}`,`配偶星显隐：${spouseStars.length?spouseStars.map(x=>`${x}${total(x)}`).join('、'):'未按性别映射'}`, `配偶宫相关关系：${dayBranchRelations.length?JSON.stringify(dayBranchRelations):'未发现直接配对关系'}`],'同时分析配偶星、日支配偶宫、冲合刑害、日主与财官关系，以及大运流年是否触动配偶宫；解释为关系模式和阶段议题。','性别映射和配偶星取法存在流派差异；不能断言离婚、出轨、配偶身份或具体婚期。'),
    children:topic('子女与后代',[`食神：${total('食神')}`,`伤官：${total('伤官')}`,`时柱：${timeP?.ganzhi||'出生时辰未知'}`,`时柱藏干：${(timeP?.hiddenStems||[]).map(x=>x.stem).join('、')||'未知'}`],'传统上以食伤和时柱观察子女缘分、互动风格及阶段触发；结合大运流年分析，不做子女数量或性别推断。','不作生育能力、怀孕结果、胎儿性别或医疗判断。'),
    six_relatives:topic('父母、兄弟姐妹与六亲',[`印星：${total('正印')+total('偏印')}`,`财星：${total('正财')+total('偏财')}`,`比劫：${total('比肩')+total('劫财')}`],'以印星、财星、比劫及相关宫位作传统象义观察，说明不同流派六亲映射有差异；不凭单一十神对现实亲属关系作确定判断。','不能据此断言亲属寿夭、疾病或家庭事件。'),
    health:topic('健康与生活习惯',[`五行可见天干：${JSON.stringify(elements.visibleStemCounts)}`,`地支本体：${JSON.stringify(elements.branchCounts)}`,`藏干：${JSON.stringify(elements.hiddenStemCounts)}`,`季节气候：${yongShen.methodChecks.调候法}`],'只从传统五行偏枯、季节寒暖燥湿讨论作息、运动、饮食节律等一般生活管理提醒；必须解释其文化象义来源。','不诊断疾病、不推测器官病变、不建议停药或替代医疗检查。'),
    education_learning:topic('学习、考试与专业能力',[`印星：${total('正印')+total('偏印')}`,`食伤：${total('食神')+total('伤官')}`],'以印星观察吸收、系统学习和资质积累，以食伤观察表达、实践与成果输出；结合具体大运流年讨论适合的学习节奏。','不能保证考试、升学或证书结果。'),
    relocation_change:topic('迁移、环境变化与阶段转折',[`驿马神煞：${shenSha.found.filter(x=>x.name==='驿马').map(x=>x.branch+'（'+x.positions.join('、')+'）').join('；')||'未见'}`,`原局合冲刑害破：需结合关系表逐项复核`],'以驿马、冲动宫位、岁运引动作为迁移、出差、换环境等传统触发信号；逐年说明触发位置和强弱。','触发信号不等于必然搬家、离职或发生事故。')
  };
}

module.exports = {
  STEMS, BRANCHES, ELEMENTS, STEM_ELEMENT, STEM_POLARITY, BRANCH_ELEMENT, HIDDEN_STEMS,
  tenGod, elementRelation, findStemRelations, findBranchRelations, calculateStrength,
  determinePattern, selectYongShenCandidates, calculateShenSha, summarizeTenGods,
  summarizeElements, buildLifeTopics
};
