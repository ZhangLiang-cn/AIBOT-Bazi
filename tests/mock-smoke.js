'use strict';
const assert=require('assert');
const {createReading}=require('../scripts/bazi');
const stems=['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const branches=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
function gzForYear(y){const i=((y-1984)%60+60)%60;return stems[i%10]+branches[i%12];}
function makeSolar(y,m,d,h,mi){return {getYear:()=>y,getMonth:()=>m,getDay:()=>d,getHour:()=>h,getMinute:()=>mi,toYmd:()=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,toYmdHms:()=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')} ${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}:00`};}
function makeLiuNian(year){return {getYear:()=>year,getAge:()=>year-1991+1,getGanZhi:()=>gzForYear(year),getLiuYue:()=>Array.from({length:12},(_,i)=>({getMonthInChinese:()=>['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'][i],getGanZhi:()=>stems[(i+2)%10]+branches[(i+2)%12],getXun:()=>'',getXunKong:()=>''}))};}
function makeDaYun(index){const start=1998+(index-1)*10;return {getIndex:()=>index,getGanZhi:()=>stems[(index+1)%10]+branches[(index+1)%12],getStartYear:()=>index===0?1991:start,getEndYear:()=>index===0?1997:start+9,getStartAge:()=>index===0?1:start-1991+1,getEndAge:()=>index===0?7:start-1991+10,getXun:()=>'',getXunKong:()=>'',getLiuNian:()=>Array.from({length:10},(_,i)=>makeLiuNian(start+i))};}
const solarBirth=makeSolar(1991,3,15,18,0);
const lunar={getSolar:()=>solarBirth,getYearInGanZhiExact:()=> '辛未',getEightChar:()=>ec};
const vals={
  getYear:'辛未',getYearGan:'辛',getYearZhi:'未',getYearHideGan:['己','丁','乙'],getYearShiShenZhi:['七杀','偏财','食神'],getYearShiShenGan:'偏印',getYearNaYin:'路旁土',getYearDiShi:'墓',getYearXun:'甲子旬',getYearXunKong:'戌亥',
  getMonth:'辛卯',getMonthGan:'辛',getMonthZhi:'卯',getMonthHideGan:['乙'],getMonthShiShenZhi:['食神'],getMonthShiShenGan:'偏印',getMonthNaYin:'松柏木',getMonthDiShi:'长生',getMonthXun:'甲申旬',getMonthXunKong:'午未',
  getDay:'癸酉',getDayGan:'癸',getDayZhi:'酉',getDayHideGan:['辛'],getDayShiShenZhi:['偏印'],getDayShiShenGan:'日主',getDayNaYin:'剑锋金',getDayDiShi:'病',getDayXun:'甲寅旬',getDayXunKong:'子丑',
  getTime:'辛酉',getTimeGan:'辛',getTimeZhi:'酉',getTimeHideGan:['辛'],getTimeShiShenZhi:['偏印'],getTimeShiShenGan:'偏印',getTimeNaYin:'石榴木',getTimeDiShi:'病',getTimeXun:'甲寅旬',getTimeXunKong:'子丑'
};
const ec={setSect:()=>{},getDayGan:()=> '癸',getDayGanIndex:()=>9,getYun:(gender,sect)=>({isForward:()=>gender===0,getStartYear:()=>7,getStartMonth:()=>2,getStartDay:()=>3,getStartHour:()=>0,getStartSolar:()=>makeSolar(1998,5,18,0,0),getDaYun:()=>Array.from({length:10},(_,i)=>makeDaYun(i))})};
for(const [k,v] of Object.entries(vals)) ec[k]=()=>v;
const lib={Solar:{fromYmdHms:(y,m,d,h,mi)=>({getLunar:()=>y===1991?lunar:{getYearInGanZhiExact:()=>gzForYear(y)}})},Lunar:{fromYmdHms:()=>lunar}};
const result=createReading({date:'1991-03-15',time:'18:00',calendar:'solar',gender:'female',place:'北京',timezone:'8','target-year':'2026','day-boundary':'23:00'},lib);
assert.strictEqual(result.plugin,'四柱八字');
assert.strictEqual(result.chart.pillars.length,4);
assert.strictEqual(result.yun.monthly.length,12);
assert.strictEqual(result.yun.annual.length,10);
assert(result.lifeTopics.career&&result.lifeTopics.wealth&&result.lifeTopics.marriage_relationship&&result.lifeTopics.health);
assert.strictEqual(result.interpretationRequirements.generateDocuments,false);
console.log('PASS: 完整排盘编排链路 mock 冒烟测试（四柱、十神、十年流年、十二流月、全部主题）。');
const unknownTime=createReading({date:'1991-03-15',calendar:'solar',gender:'female',timezone:'8','target-year':'2026'},lib);
assert.strictEqual(unknownTime.normalizedBirth.solarTime,'不详');
assert.strictEqual(unknownTime.chart.pillars[3].known,false);
assert.strictEqual(unknownTime.yun.approximate,true);
console.log('PASS: 出生时辰不详时不伪造时柱，并标记大运估算。');

const unknownGender=createReading({date:'1991-03-15',calendar:'solar',gender:'unknown',timezone:'unknown','target-year':'2026'},lib);
assert.strictEqual(unknownGender.yun.direction,'未计算（性别未提供）');
assert.strictEqual(unknownGender.yun.daYun.length,0);
assert.strictEqual(unknownGender.input.timezoneOffset,null);
assert(unknownGender.limitations.some(x=>x.includes('未提供性别')));
assert(unknownGender.limitations.some(x=>x.includes('UTC 时区偏移')));
console.log('PASS: 性别/时区缺省时不擅自推定大运方向或出生地时区。');
