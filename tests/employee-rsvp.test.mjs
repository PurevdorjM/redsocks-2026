import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHmac} from 'node:crypto';
import {validateEmployeeRsvp} from '../src/lib/employee-rsvp.ts';

const session='ukhaa-khudag-24';
const payload={submissionId:'74037bb4-48aa-428b-869d-7607112c98b2',employeeId:'001234',registerNumber:'АБ12345678',sessionId:session};
const now=Date.parse('2026-12-03T04:00:00Z');
const secret='test-only-secret-32-characters-long';
const employeeHeaders=['Ажилтны ID','Регистрийн дугаар','Овог','Нэр','Албан тушаал','Алба'];
const registrationHeaders=['Бүртгэлийн дугаар','Бүртгэсэн цаг','Ажилтны ID','Овог','Нэр','Албан тушаал','Алба','Арга хэмжээний ID','Эхлэх цаг','Байршил'];
const eventHeaders=['Арга хэмжээний ID','Эхлэх цаг','Байршил','Танхим','Бүртгэл хаах цаг','Бүртгэл нээлттэй'];
const code=fs.readFileSync(new URL('../apps-script/Code.gs',import.meta.url),'utf8');

function harness() {
 const data={Ажилтнууд:[employeeHeaders,[payload.employeeId,payload.registerNumber,'Овог','Нэр','=FORMULA()','Алба']],Бүртгэл:[registrationHeaders], 'Арга хэмжээ':[eventHeaders,[session,new Date('2026-12-24T11:00:00Z'),'Ухаа худаг','Заал',new Date('2026-12-24T08:00:00Z'),true]]};
 let writes=0,held=false,canLock=true;
 const cache=new Map();
 const book={getSheetByName(name){const rows=data[name];if(!rows)return null;return {getLastRow:()=>rows.length,getRange(row,col,count,width){return {getDisplayValues:()=>rows.slice(row-1,row-1+count).map(r=>r.slice(col-1,col-1+width).map(String)),getValues:()=>rows.slice(row-1,row-1+count).map(r=>r.slice(col-1,col-1+width)),setValues(value){assert.equal(held,true,'writes require the shared lock');writes++;rows[row-1]=value[0];}};}};}};
 const ctx=vm.createContext({Date,Set,PropertiesService:{getScriptProperties:()=>({getProperty:()=>secret})},Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(p,s)=>[...createHmac('sha256',s).update(p).digest()]},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},LockService:{getScriptLock:()=>({tryLock(){if(!canLock || held)return false;held=true;return true;},releaseLock(){held=false;}})},SpreadsheetApp:{openById:()=>book,flush(){}},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})}});
 vm.runInContext(code,ctx);
 function send(value=payload,action='register',valid=true){const p=JSON.stringify({action,timestamp:Date.now(),value});return ctx.doPost({postData:{contents:JSON.stringify({payload:p,signature:valid?createHmac('sha256',secret).update(p).digest('hex'):'0'.repeat(64)})}});}
 return {ctx,data,send,get writes(){return writes;},set canLock(v){canLock=v;},clearCache(){cache.clear();}};
}

test('full registry and six-digit string ID normalize without losing leading zero',()=>{
 const result=validateEmployeeRsvp({...payload,registerNumber:' аб12345678 ',employeeId:' 001234 '},[{id:session}]);
 assert.equal(result.ok,true);assert.equal(result.value.employeeId,'001234');assert.equal(result.value.registerNumber,'АБ12345678');
 for(const change of [{employeeId:1234},{employeeId:'12345'},{employeeId:'1234567'},{registerNumber:'AB12345678'},{registerNumber:'АБ1234'},{sessionId:'unknown'},{submissionId:'bad'}]) assert.equal(validateEmployeeRsvp({...payload,...change},[{id:session}]).ok,false);
});
test('signed write derives employee fields, protects formulas and never stores full registry',()=>{
 const h=harness();const reply=h.send();assert.equal(reply.code,'saved');assert.equal(h.writes,1);
 const row=h.data.Бүртгэл[1];assert.equal(row.length,10);assert.equal(row[2],'001234');assert.equal(row[3],'Овог');assert.equal(row[5],"'=FORMULA()");assert.ok(!row.includes(payload.registerNumber));
});
test('same retry is idempotent, new UUID or another event cannot duplicate employee',()=>{
 const h=harness();assert.equal(h.send().code,'saved');assert.equal(h.send().code,'saved');
 assert.equal(h.send({...payload,submissionId:'e4037bb4-48aa-428b-869d-7607112c98b2'}).code,'already_registered');
 assert.equal(h.send({...payload,sessionId:'other'}).code,'conflict');assert.equal(h.writes,1);
});
test('registry and ID must match the same employee; mismatch reveals no personal data',()=>{
 const h=harness();h.data.Ажилтнууд.push(['001235','АБ12345679','Өөр','Нэр','Ажил','Алба']);
 const reply=h.send({...payload,employeeId:'001235'});assert.equal(reply.code,'mismatch');assert.deepEqual(Object.keys(reply).sort(),['code','ok']);assert.equal(h.writes,0);
});
test('forged signature, stale timestamp and contended lock fail without writes',()=>{
 const h=harness();assert.equal(h.send(payload,'register',false).code,'forbidden');
 const p=JSON.stringify({action:'register',timestamp:Date.now()-180000,value:payload});
 assert.equal(h.ctx.doPost({postData:{contents:JSON.stringify({payload:p,signature:createHmac('sha256',secret).update(p).digest('hex')})}}).code,'forbidden');
 h.canLock=false;assert.equal(h.send().code,'unavailable');assert.equal(h.writes,0);
});
test('empty/duplicate/invalid employee roster never reports ready or writes',()=>{
 const h=harness();h.data.Ажилтнууд.push([...h.data.Ажилтнууд[1]]);assert.equal(h.send().code,'unavailable');assert.equal(h.writes,0);
 h.data.Ажилтнууд.splice(1);assert.equal(h.send(undefined,'status').ready,false);assert.equal(h.send().code,'mismatch');
});
test('event disable and exact deadline close writes; earlier committed retry still works',()=>{
 const h=harness();h.data['Арга хэмжээ'][1][5]=false;assert.equal(h.send().code,'closed');
 h.data['Арга хэмжээ'][1][5]=true;assert.equal(h.send().code,'saved');
 h.data['Арга хэмжээ'][1][4]=new Date(now);assert.equal(h.send().code,'saved');
 const h2=harness();h2.data['Арга хэмжээ'][1][4]=new Date();assert.equal(h2.send().code,'closed');assert.equal(h2.writes,0);
});
test('per-employee attempt limit stops repeated guesses',()=>{
 const h=harness();for(let i=0;i<10;i++)assert.equal(h.send({...payload,registerNumber:'АБ00000000'}).code,'mismatch');
 assert.equal(h.send().code,'rate_limited');assert.equal(h.writes,0);
});
