'use strict';
const assert = require('assert');
const R = require('../scripts/bazi_rules');
const E = require('../scripts/bazi');

const expected甲={甲:'比肩',乙:'劫财',丙:'食神',丁:'伤官',戊:'偏财',己:'正财',庚:'七杀',辛:'正官',壬:'偏印',癸:'正印'};
for(const [stem,god] of Object.entries(expected甲)) assert.strictEqual(R.tenGod('甲',stem),god,`甲日主对${stem}的十神`);
assert.strictEqual(R.tenGod('癸','壬'),'劫财');
assert.strictEqual(R.elementRelation('木','水'),'印星');
assert.strictEqual(R.elementRelation('木','火'),'食伤');
assert.strictEqual(R.elementRelation('木','土'),'财星');
assert.strictEqual(R.elementRelation('木','金'),'官杀');

const clash=R.findBranchRelations([{position:'年柱',branch:'子'},{position:'日柱',branch:'午'}]);
assert(clash.some(x=>x.type==='六冲'&&x.pair.includes('年柱')&&x.pair.includes('日柱')));
const harmony=R.findBranchRelations([{position:'年柱',branch:'寅'},{position:'月柱',branch:'亥'}]);
assert(harmony.some(x=>x.type==='六合'));
const triad=R.findBranchRelations([{position:'年柱',branch:'申'},{position:'月柱',branch:'子'},{position:'日柱',branch:'辰'}]);
assert(triad.some(x=>x.type==='三合局'&&x.completeness==='三支齐全'));

const pillars=[
 {key:'year',position:'年柱',stem:'甲',stemGod:'比肩',branch:'子',hiddenStems:[{stem:'癸',tenGod:'正印',rank:'本气'}]},
 {key:'month',position:'月柱',stem:'丙',stemGod:'食神',branch:'寅',hiddenStems:[{stem:'甲',tenGod:'比肩',rank:'本气'},{stem:'丙',tenGod:'食神',rank:'中气'},{stem:'戊',tenGod:'偏财',rank:'余气'}]},
 {key:'day',position:'日柱',stem:'甲',branch:'午',hiddenStems:[{stem:'丁',tenGod:'伤官',rank:'本气'},{stem:'己',tenGod:'正财',rank:'中气'}]},
 {key:'time',position:'时柱',stem:'壬',stemGod:'偏印',branch:'戌',hiddenStems:[{stem:'戊',tenGod:'偏财',rank:'本气'},{stem:'辛',tenGod:'正官',rank:'中气'},{stem:'丁',tenGod:'伤官',rank:'余气'}]}
];
const strength=R.calculateStrength(pillars,'甲');
assert(['偏旺倾向','中和倾向','偏弱倾向'].includes(strength.label));
const pattern=R.determinePattern(pillars,'甲');
assert(pattern.candidate.includes('格'));
const elements=R.summarizeElements(pillars);
assert.strictEqual(elements.visibleStemCounts['木'],2);
const gods=R.summarizeTenGods(pillars);
assert.strictEqual(gods.visibleCounts['食神'],1);
const stars=R.calculateShenSha(pillars,'甲');
assert(Array.isArray(stars.found));

const unknownGenderTopics=R.buildLifeTopics(pillars,gods,elements,strength,pattern,R.selectYongShenCandidates(strength,'甲','寅'),stars,'unknown');
assert(unknownGenderTopics.marriage_relationship.natal_signals.some(x=>x.includes('性别未提供')));
assert(unknownGenderTopics.marriage_relationship.natal_signals.some(x=>x.includes('未按性别映射')));

assert.deepStrictEqual(E.parseDate('1991-03-15'),{year:1991,month:3,day:15});
assert.strictEqual(E.parseTime('18:05').unknown,false);
assert.strictEqual(E.parseTime(undefined).unknown,true);
assert.throws(()=>E.parseDate('1991-02-30'));
assert.throws(()=>E.adjustSolarTime({year:1991,month:3,day:15},{hour:18,minute:0,unknown:false},8,null,'true'));
assert.strictEqual(E.parseArgs(['--gender','unknown']).gender,'unknown');
console.log('PASS: 十神、五行生克、干支关系、旺衰初筛、格局候选、神煞、输入校验。');
try {
  const lib=require('lunar-javascript');
  const lunar=lib.Solar.fromYmdHms(1991,3,15,18,0,0).getLunar();
  const ec=lunar.getEightChar();
  ec.setSect(1);
  assert.strictEqual(ec.getBaZi().length,4);
  assert(ec.getYear()&&ec.getMonth()&&ec.getDay()&&ec.getTime());
  const yun=ec.getYun(0,2);
  assert(yun.getDaYun(3).length===3);
  console.log('PASS: lunar-javascript 实际历法 API 冒烟测试。');
} catch(e) {
  if(e.code==='MODULE_NOT_FOUND') console.log('SKIP: 本地未安装 lunar-javascript；WorkBuddy 首次运行前需经用户同意一键安装。');
  else throw e;
}
