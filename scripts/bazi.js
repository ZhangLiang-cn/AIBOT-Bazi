#!/usr/bin/env node
'use strict';

const R = require('./bazi_rules');

function parseArgs(argv) {
  const out = {};
  for (let i=0;i<argv.length;i++) {
    const token=argv[i];
    if (!token.startsWith('--')) continue;
    const key=token.slice(2);
    const value=argv[i+1] && !argv[i+1].startsWith('--') ? argv[++i] : 'true';
    out[key]=value;
  }
  return out;
}

function usage() {
  return [
    '四柱八字排盘引擎（仅输出 JSON 到标准输出，不生成文件）',
    '',
    '必填：--date YYYY-MM-DD --gender male|female',
    '常用：--time HH:mm --calendar solar|lunar --gender male|female|unknown --place 出生地 --timezone 8 --target-year 2026',
    '可选：--leap-month true --longitude 114.05 --solar-time standard|mean|true --day-boundary 23:00|midnight',
    '',
    '示例：node scripts/bazi.js --date 1991-03-15 --time 18:00 --calendar solar --gender female --place 北京 --timezone 8 --target-year 2026'
  ].join('\n');
}

function parseDate(date) {
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date||''));
  if(!m) throw new Error('出生日期格式应为 YYYY-MM-DD。');
  const y=Number(m[1]), mo=Number(m[2]), d=Number(m[3]);
  const dt=new Date(Date.UTC(y,mo-1,d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d) throw new Error('出生日期无效。');
  return {year:y,month:mo,day:d};
}

function parseTime(time) {
  if(!time) return {hour:12,minute:0,unknown:true};
  const m=/^(\d{1,2}):(\d{2})$/.exec(String(time));
  if(!m) throw new Error('出生时间格式应为 HH:mm，例如 08:35；不清楚可不填。');
  const hour=Number(m[1]), minute=Number(m[2]);
  if(hour<0||hour>23||minute<0||minute>59) throw new Error('出生时间超出有效范围。');
  return {hour,minute,unknown:false};
}

function equationOfTimeMinutes(year, month, day) {
  const date=new Date(Date.UTC(year,month-1,day));
  const start=new Date(Date.UTC(year,0,1));
  const dayOfYear=Math.floor((date-start)/86400000)+1;
  const b=2*Math.PI*(dayOfYear-81)/364;
  return 9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b);
}

function adjustSolarTime(dateParts,timeParts,timezone,longitude,mode) {
  if(mode==='standard') return {...dateParts,...timeParts,correctionMinutes:0,mode:'standard'};
  if(longitude===undefined||longitude===null||!Number.isFinite(longitude)) throw new Error('选择平太阳时/真太阳时校正时，必须提供出生地经度 longitude。');
  if(timeParts.unknown) throw new Error('出生时间不详时不能执行太阳时校正。');
  const meridian=timezone*15;
  let correction=4*(longitude-meridian);
  if(mode==='true') correction+=equationOfTimeMinutes(dateParts.year,dateParts.month,dateParts.day);
  const base=Date.UTC(dateParts.year,dateParts.month-1,dateParts.day,timeParts.hour,timeParts.minute);
  const adjusted=new Date(base+Math.round(correction)*60000);
  return {
    year:adjusted.getUTCFullYear(),month:adjusted.getUTCMonth()+1,day:adjusted.getUTCDate(),
    hour:adjusted.getUTCHours(),minute:adjusted.getUTCMinutes(),unknown:false,
    correctionMinutes:Number(correction.toFixed(2)),mode
  };
}

function makePillar(ec, key, position, methods) {
  const get=name=>typeof ec[name]==='function'?ec[name]():null;
  const ganzhi=get(methods.ganzhi);
  const stem=get(methods.stem), branch=get(methods.branch);
  const hidden=get(methods.hidden)||[];
  const hiddenGods=get(methods.hiddenGods)||[];
  const rank=['本气','中气','余气'];
  return {
    key,position,ganzhi,stem,branch,
    stemElement:stem?R.STEM_ELEMENT[stem]:null,
    branchElement:branch?R.BRANCH_ELEMENT[branch]:null,
    stemGod:get(methods.stemGod),
    hiddenStems:hidden.map((s,i)=>({stem:s,element:R.STEM_ELEMENT[s],tenGod:hiddenGods[i]||R.tenGod(ec.getDayGan(),s),rank:rank[i]||`藏干${i+1}`})),
    naYin:get(methods.naYin),diShi:get(methods.diShi),xun:get(methods.xun),xunKong:get(methods.xunKong),known:true
  };
}

function getYearGanzhi(lib, year) {
  return lib.Solar.fromYmdHms(year,7,1,12,0,0).getLunar().getYearInGanZhiExact();
}

function buildAnnualAnalysis(lib, targetYear, birthYear, dayStem, natalPillars, daYunList) {
  const years=[];
  const dayBranch=natalPillars.find(p=>p.key==='day')?.branch;
  for(let year=targetYear;year<targetYear+10;year++) {
    const ganzhi=getYearGanzhi(lib,year), stem=ganzhi[0], branch=ganzhi[1];
    const yearPillar={key:'annual',position:`流年${year}`,ganzhi,stem,branch,hiddenStems:(R.HIDDEN_STEMS[branch]||[]).map((s,i)=>({stem:s,tenGod:R.tenGod(dayStem,s),rank:['本气','中气','余气'][i]||'藏干'}))};
    const branchRelations=R.findBranchRelations([...natalPillars,yearPillar]).filter(x=>(x.positions||x.pair||[]).includes(`流年${year}`));
    const stemRelations=R.findStemRelations([...natalPillars,yearPillar]).filter(x=>(x.pair||[]).includes(`流年${year}`));
    const triggers=branchRelations.filter(x=>(x.positions||x.pair||[]).includes('日柱')||(x.positions||[]).includes(`流年${year}`));
    const age=year-birthYear+1;
    const currentDaYun=daYunList.find(d=>year>=d.startYear&&year<=d.endYear);
    years.push({
      year,nominalAge:age,ganzhi,stemTenGod:R.tenGod(dayStem,stem),branchHiddenStems:yearPillar.hiddenStems,
      currentDaYun:currentDaYun?currentDaYun.ganzhi:'起运前/大运范围外',
      stemRelations,branchRelations,triggers,
      readingFocus:[
        `流年天干${stem}对应${R.tenGod(dayStem,stem)}，先按该十神的传统象义观察主题。`,
        `流年地支${branch}与原局的合冲刑害破须结合落宫位置判断，不单凭一个关系断吉凶。`
      ]
    });
  }
  return years;
}

function createReading(args, lib) {
  const date=parseDate(args.date);
  const time=parseTime(args.time);
  const gender=String(args.gender||'').toLowerCase();
  if(!['male','female','男','女','unknown','unspecified','不提供','未知'].includes(gender)) throw new Error('性别参数必须为 male、female 或 unknown。');
  const genderKey=(gender==='male'||gender==='男')?'male':(gender==='female'||gender==='女')?'female':'unknown';
  const calendar=String(args.calendar||'solar').toLowerCase();
  if(!['solar','lunar'].includes(calendar)) throw new Error('--calendar 只能是 solar 或 lunar。');
  const timezoneOffset=(args.timezone===undefined||String(args.timezone).toLowerCase()==='unknown')?null:Number(args.timezone);
  if(timezoneOffset!==null&&(!Number.isFinite(timezoneOffset)||timezoneOffset < -12 || timezoneOffset > 14)) throw new Error('时区偏移应为 -12 至 +14，例如中国标准时间填写 8。');
  const longitude=args.longitude===undefined?null:Number(args.longitude);
  if(longitude!==null&&(!Number.isFinite(longitude)||longitude < -180||longitude>180)) throw new Error('经度应为 -180 至 180。');
  const solarMode=String(args['solar-time']||'standard').toLowerCase();
  if(!['standard','mean','true'].includes(solarMode)) throw new Error('--solar-time 只能是 standard、mean 或 true。');
  if(solarMode!=='standard'&&timezoneOffset===null) throw new Error('进行平太阳时/真太阳时校正前，必须提供出生地当地 UTC 时区偏移。');
  const timezone=timezoneOffset===null?8:timezoneOffset;
  const dayBoundary=String(args['day-boundary']||'23:00');
  if(!['23:00','midnight'].includes(dayBoundary)) throw new Error('--day-boundary 只能是 23:00 或 midnight。');
  const targetYear=Number(args['target-year']||new Date().getFullYear());
  if(!Number.isInteger(targetYear)||targetYear<1600||targetYear>2200) throw new Error('分析年份应为 1600 至 2200 的整数。');

  let corrected={...date,...time,correctionMinutes:0,mode:'standard'};
  if(calendar==='solar') corrected=adjustSolarTime(date,time,timezone,longitude,solarMode);
  else if(solarMode!=='standard') throw new Error('当前版本农历输入不执行太阳时校正；请先提供对应公历出生时刻，或使用标准时排盘。');

  const hour=corrected.hour, minute=corrected.minute;
  let lunar;
  if(calendar==='lunar') {
    const month=args['leap-month']==='true'?-date.month:date.month;
    lunar=lib.Lunar.fromYmdHms(date.year,month,date.day,hour,minute,0);
  } else {
    lunar=lib.Solar.fromYmdHms(corrected.year,corrected.month,corrected.day,hour,minute,0).getLunar();
  }
  const ec=lunar.getEightChar();
  ec.setSect(dayBoundary==='23:00'?1:2);
  const methodMap=[
    {key:'year',position:'年柱',ganzhi:'getYear',stem:'getYearGan',branch:'getYearZhi',hidden:'getYearHideGan',hiddenGods:'getYearShiShenZhi',stemGod:'getYearShiShenGan',naYin:'getYearNaYin',diShi:'getYearDiShi',xun:'getYearXun',xunKong:'getYearXunKong'},
    {key:'month',position:'月柱',ganzhi:'getMonth',stem:'getMonthGan',branch:'getMonthZhi',hidden:'getMonthHideGan',hiddenGods:'getMonthShiShenZhi',stemGod:'getMonthShiShenGan',naYin:'getMonthNaYin',diShi:'getMonthDiShi',xun:'getMonthXun',xunKong:'getMonthXunKong'},
    {key:'day',position:'日柱',ganzhi:'getDay',stem:'getDayGan',branch:'getDayZhi',hidden:'getDayHideGan',hiddenGods:'getDayShiShenZhi',stemGod:'getDayShiShenGan',naYin:'getDayNaYin',diShi:'getDayDiShi',xun:'getDayXun',xunKong:'getDayXunKong'},
    {key:'time',position:'时柱',ganzhi:'getTime',stem:'getTimeGan',branch:'getTimeZhi',hidden:'getTimeHideGan',hiddenGods:'getTimeShiShenZhi',stemGod:'getTimeShiShenGan',naYin:'getTimeNaYin',diShi:'getTimeDiShi',xun:'getTimeXun',xunKong:'getTimeXunKong'}
  ];
  const pillars=methodMap.map(m=>makePillar(ec,m.key,m.position,m));
  if(time.unknown) {
    const p=pillars[3];
    Object.assign(p,{ganzhi:'时辰未知',stem:null,branch:null,stemElement:null,branchElement:null,stemGod:null,hiddenStems:[],naYin:null,diShi:null,xun:null,xunKong:null,known:false,placeholderUsedForDaYun:'12:00（仅用于引擎占位，起运时刻与时柱不可靠）'});
  }
  const natalPillars=pillars.filter(p=>p.known);
  const dayStem=pillars[2].stem;
  const stemRelations=R.findStemRelations(natalPillars);
  const branchRelations=R.findBranchRelations(natalPillars);
  pillars.relations=branchRelations;
  natalPillars.relations=branchRelations;
  const strength=R.calculateStrength(natalPillars,dayStem);
  const pattern=R.determinePattern(natalPillars,dayStem);
  const yongShen=R.selectYongShenCandidates(strength,dayStem,pillars[1].branch);
  const tenGods=R.summarizeTenGods(natalPillars);
  const elements=R.summarizeElements(natalPillars);
  const shenSha=R.calculateShenSha(natalPillars,dayStem);

  const birthSolar=lunar.getSolar();
  const birthYear=birthSolar.getYear();
  let yun=null, startSolar=null, dayunObjects=[], daYunList=[];
  if(genderKey!=='unknown') {
    yun=ec.getYun(genderKey==='male'?1:0,2);
    startSolar=yun.getStartSolar();
    dayunObjects=yun.getDaYun(10).filter(d=>d.getIndex()>0);
    daYunList=dayunObjects.map(d=>({
      index:d.getIndex(),ganzhi:d.getGanZhi(),startYear:d.getStartYear(),endYear:d.getEndYear(),
      startAge:d.getStartAge(),endAge:d.getEndAge(),xun:d.getXun(),xunKong:d.getXunKong()
    }));
  }
  const currentDaYun=daYunList.find(d=>targetYear>=d.startYear&&targetYear<=d.endYear)||null;
  const annual=buildAnnualAnalysis(lib,targetYear,birthYear,dayStem,natalPillars,daYunList);
  let monthly=[];
  const currentD=dayunObjects.find(d=>targetYear>=d.getStartYear()&&targetYear<=d.getEndYear());
  if(currentD) {
    const ln=currentD.getLiuNian(10).find(x=>x.getYear()===targetYear);
    if(ln) monthly=ln.getLiuYue().map(m=>({month:m.getMonthInChinese(),ganzhi:m.getGanZhi(),xun:m.getXun(),xunKong:m.getXunKong()}));
  }
  if(monthly.length===0) {
    const yearGZ=getYearGanzhi(lib,targetYear), yearStem=yearGZ[0];
    const baseMap={甲:2,己:2,乙:4,庚:4,丙:6,辛:6,丁:8,壬:8,戊:0,癸:0};
    const monthNames=['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
    monthly=monthNames.map((name,i)=>({month:name,ganzhi:R.STEMS[(baseMap[yearStem]+i)%10]+R.BRANCHES[(2+i)%12],note:'按五虎遁公式推算；流月交接以节气时刻为准。'}));
  }
  const lifeTopics=R.buildLifeTopics(natalPillars,tenGods,elements,strength,pattern,yongShen,shenSha,genderKey);
  const solarDate=`${birthSolar.getYear()}-${String(birthSolar.getMonth()).padStart(2,'0')}-${String(birthSolar.getDay()).padStart(2,'0')}`;
  const solarTime=`${String(birthSolar.getHour()).padStart(2,'0')}:${String(birthSolar.getMinute()).padStart(2,'0')}`;
  return {
    plugin:'四柱八字',engine:{name:'lunar-javascript',version:'1.7.7',calendarCalculation:'节气精确时刻/干支历法由依赖库计算',analysisRules:'本插件规则层；旺衰初筛为透明启发式，格局与用神需按典籍复核'},
    input:{calendar,originalDate:args.date,originalTime:args.time||'不详',gender:genderKey,birthPlace:args.place||'未提供',timezoneOffset,timezoneStatus:timezoneOffset===null?'未提供，未进行当地时区校正':'用户提供',longitude,solarTimeMode:solarMode,dayBoundary,leapMonth:calendar==='lunar'&&args['leap-month']==='true'},
    normalizedBirth:{solarDate,solarTime:time.unknown?'不详':solarTime,calculationPlaceholderTime:time.unknown?'12:00（仅供大运算法占位）':null,solarTimeCorrectionMinutes:corrected.correctionMinutes,solarTimeMode:corrected.mode,timeUnknown:time.unknown,nominalAgeAtTargetYear:targetYear-birthYear+1},
    chart:{pillars,dayMaster:{stem:dayStem,element:R.STEM_ELEMENT[dayStem],polarity:R.STEM_POLARITY[dayStem]},fiveElements:elements,tenGods,stemRelations,branchRelations,strength,pattern,yongShenCandidates:yongShen,shenSha},
    yun:{direction:yun?(yun.isForward()?'顺排':'逆排'):'未计算（性别未提供）',genderBasis:genderKey,startAge:yun?{years:yun.getStartYear(),months:yun.getStartMonth(),days:yun.getStartDay(),hours:yun.getStartHour()}:null,startSolar:startSolar?startSolar.toYmdHms():null,approximate:time.unknown||genderKey==='unknown',daYun:daYunList,currentDaYun,annual,monthly,unavailableReason:genderKey==='unknown'?'未提供性别，无法按传统男女性别顺逆规则确定大运方向。':null},
    lifeTopics,
    interpretationRequirements:{mustCoverAllTopics:Object.keys(lifeTopics),mustExplainJargon:true,mustCitePillarEvidence:true,mustDistinguishClassicalMethods:true,mustNotInventMissingData:true,outputInChatOnly:true,generateDocuments:false},
    limitations:[
      '四柱排盘是传统历法与命理规则计算，不是现代科学验证的命运预测。',
      '旺衰初筛、格局候选和喜用神候选均需人工/模型按五种典籍规则交叉复核，不得把启发式分数当作古法定论。',
      '神煞只作辅助，不可凌驾月令、格局、旺衰与岁运。',
      '健康内容只讨论传统文化象义，不作医学诊断；财务、婚姻、法律等重大决定不得只依据命理。',
      ...(time.unknown?['出生时辰未知：时柱不输出；大运起运时间仅以12:00占位估算，准确度明显下降。']:[]),
      ...(genderKey==='unknown'?['未提供性别：本命四柱照常计算，但大运顺逆、起运时间和大运列表不作推定。']:[]),
      ...(timezoneOffset===null?['未提供出生地 UTC 时区偏移：按标准钟表时间排盘，不做当地时区校正；若出生地不在中国大陆，应补充当地时区后重算。']:[]),
      ...(solarMode!=='standard'?['太阳时校正为按经度和时区经线的近似计算；真太阳时模式另加简化均时差，不替代专业天文历算。']:[])
    ]
  };
}

function main() {
  const args=parseArgs(process.argv.slice(2));
  if(args.help==='true'||!args.date||!args.gender) { console.log(usage()); process.exit(args.help==='true'?0:2); }
  let lib;
  try { lib=require('lunar-javascript'); }
  catch(e) {
    console.error(JSON.stringify({error:'缺少依赖 lunar-javascript@1.7.7。请在 WorkBuddy 中先征得用户同意，再执行 npm install --no-audit --no-fund --ignore-scripts。',code:'DEPENDENCY_MISSING'}));
    process.exit(3);
  }
  try {
    const result=createReading(args,lib);
    process.stdout.write(JSON.stringify(result,null,2)+'\n');
  } catch(e) {
    console.error(JSON.stringify({error:e.message,code:'INVALID_INPUT'}));
    process.exit(2);
  }
}

if(require.main===module) main();
module.exports={parseArgs,parseDate,parseTime,equationOfTimeMinutes,adjustSolarTime,createReading};
