// Spreadsheet stays private. Only server-signed requests can access records.
const RS_SHEET_ID = '1VvKJXMcGbwFFj83zYloAEPTNc_bzibp-oX2Rw7mUDLg';
const RS_LIMIT = 5001;
const RS_HEADERS = {
  employees: ['Ажилтны ID','Регистрийн дугаар','Овог','Нэр','Албан тушаал','Алба'],
  registrations: ['Бүртгэлийн дугаар','Бүртгэсэн цаг','Ажилтны ID','Овог','Нэр','Албан тушаал','Алба','Арга хэмжээний ID','Эхлэх цаг','Байршил'],
  events: ['Арга хэмжээний ID','Эхлэх цаг','Байршил','Танхим','Бүртгэл хаах цаг','Бүртгэл нээлттэй']
};

function rsText(v) { return typeof v === 'string' ? v.trim().normalize('NFC') : ''; }
function rsHex(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function rsReply(code, id) { const r = {ok: code === 'saved', code: code}; if(id) r.submissionId=id; return r; }
function rsJson(v) { return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return rsJson({ok:false,code:'forbidden'}); }

function doPost(e) {
  let locked = false;
  const lock = LockService.getScriptLock();
  try {
    const body = e && e.postData && e.postData.contents;
    if (!body || body.length > 8192) return rsJson({ok:false,code:'forbidden'});
    const envelope = JSON.parse(body);
    const secret = PropertiesService.getScriptProperties().getProperty('RSVP_SCRIPT_SECRET');
    if (!secret || secret.length < 32 || typeof envelope.payload !== 'string' || !/^[a-f0-9]{64}$/.test(envelope.signature)) return rsJson({ok:false,code:'forbidden'});
    const expected = rsHex(Utilities.computeHmacSha256Signature(envelope.payload,secret,Utilities.Charset.UTF_8));
    let difference = 0;
    for(let i=0;i<expected.length;i++) difference |= expected.charCodeAt(i) ^ envelope.signature.charCodeAt(i);
    if(difference) return rsJson({ok:false,code:'forbidden'});
    const request = JSON.parse(envelope.payload);
    if(typeof request.timestamp !== 'number' || Math.abs(Date.now()-request.timestamp)>120000 || !['status','register'].includes(request.action)) return rsJson({ok:false,code:'forbidden'});
    locked=lock.tryLock(10000);
    if(!locked) return rsJson(request.action==='status'?{ready:false}:rsReply('unavailable'));
    const result = rsProcess(request, SpreadsheetApp.openById(RS_SHEET_ID), Date.now());
    return rsJson(result);
  } catch (_) {
    // Do not log requests, registry numbers, secrets or employee records.
    return rsJson(rsReply('unavailable'));
  } finally {
    if(locked) { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
  }
}

function rsRows(book,name,headers) {
  const sheet=book.getSheetByName(name);
  if(!sheet || sheet.getLastRow()>RS_LIMIT) throw Error('Invalid sheet');
  const actual=sheet.getRange(1,1,1,headers.length).getDisplayValues()[0];
  if(actual.some((v,i)=>v!==headers[i])) throw Error('Invalid headers');
  const count=Math.max(0,sheet.getLastRow()-1);
  return {sheet:sheet,rows:count?sheet.getRange(2,1,count,headers.length).getValues():[]};
}

function rsProcess(request,book,now) {
  const employees=rsRows(book,'Ажилтнууд',RS_HEADERS.employees).rows.filter(r=>r.some(v=>v!==''));
  const ids=new Set(),registers=new Set();
  for(const row of employees) {
    const id=rsText(row[0]), reg=rsText(row[1]).toUpperCase();
    if(!/^[0-9]{6}$/.test(id) || !/^[А-ЯӨҮ]{2}[0-9]{8}$/.test(reg) || row.slice(2).some(v=>!rsText(v)) || ids.has(id) || registers.has(reg)) throw Error('Invalid employee roster');
    ids.add(id);registers.add(reg);
  }
  const events=rsRows(book,'Арга хэмжээ',RS_HEADERS.events).rows.filter(r=>r[0]);
  const registrations=rsRows(book,'Бүртгэл',RS_HEADERS.registrations);
  const isOpen=r=>r[5]===true && r[1] instanceof Date && r[4] instanceof Date && now<Math.min(r[1].getTime(),r[4].getTime());
  if(request.action==='status') return {ready:employees.length>0 && events.some(isOpen)};
  const value=request.value || {};
  const id=rsText(value.employeeId), reg=rsText(value.registerNumber).toUpperCase(), session=rsText(value.sessionId), submission=rsText(value.submissionId);
  if(!/^[0-9]{6}$/.test(id) || !/^[А-ЯӨҮ]{2}[0-9]{8}$/.test(reg) || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(submission) || !session) return rsReply('invalid');
  // Shared script lock makes cache counters and duplicate-check/write serial.
  const cache=CacheService.getScriptCache();
  const bucket=Math.floor(now/60000);
  const key='attempt:'+bucket+':'+id;
  const totalKey='total:'+bucket;
  const attempts=Number(cache.get(key)||0),total=Number(cache.get(totalKey)||0);
  if(attempts>=10 || total>=200) return rsReply('rate_limited');
  cache.put(key,String(attempts+1),120);cache.put(totalKey,String(total+1),120);
  const employee=employees.find(row=>rsText(row[0])===id && rsText(row[1]).toUpperCase()===reg);
  if(!employee) return rsReply('mismatch');
  const sameSubmission=registrations.rows.filter(row=>row[0]===submission);
  if(sameSubmission.length) {
    if(sameSubmission.length!==1 || sameSubmission[0][2]!==id || sameSubmission[0][7]!==session) return rsReply('conflict');
    return rsReply('saved',submission);
  }
  if(registrations.rows.some(row=>row[2]===id)) return rsReply('already_registered');
  const matches=events.filter(row=>row[0]===session);
  if(matches.length!==1) return rsReply('invalid');
  const event=matches[0];
  if(!isOpen(event)) return rsReply('closed');
  if(registrations.sheet.getLastRow()>=RS_LIMIT) return rsReply('unavailable');
  // Prefix formula-like strings so roster values never execute as formulas.
  const safe=v=>{const s=String(v);return /^[=+\-@']/.test(s)?"'"+s:s;};
  const row=[submission,new Date(now),id,...employee.slice(2).map(safe),session,event[1],safe(event[2])];
  try {
    registrations.sheet.getRange(registrations.sheet.getLastRow()+1,1,1,10).setValues([row]);
    SpreadsheetApp.flush();
    return rsReply('saved',submission);
  } catch (_) { return rsReply('uncertain'); }
}
