/* Pure, read-only migration preview. Never writes to either app or Firebase. */
'use strict';
const MONTHS = ['June','July','August','September','October','November','December','January','February','March','April','May'];
const round = n => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
const keyOf = p => String(p.transactionId || p.id);
function previewWeb(db, options = {}) {
  const issues = [], events = [], unapplied = [], students = [];
  const year = String(options.academicYear || db.meta?.academicYear || '');
  if (!/^\\d{4}-\\d{2}$/.test(year)) issues.push({code:'ACADEMIC_YEAR_REQUIRED',message:'Web app academic year must be confirmed.'});
  for (const s of (db.students || [])) {
    students.push({id:String(s.id),name:s.name,monthlyFee:Number(s.monthlyFee||0),
      openingOldBalance:null,oldBalanceStatus:'UNRESOLVED',
      issue:'Legacy oldBalance is a remaining balance, not a trustworthy opening balance.'});
    issues.push({code:'WEB_OPENING_BALANCE_UNRESOLVED',studentId:String(s.id),
      message:'Opening old balance cannot be reconstructed from current remaining oldBalance alone.'});
  }
  const groups = new Map();
  for (const p of (db.payments || [])) {
    if (p.type === 'custom') {
      unapplied.push({paymentId:p.id,studentId:String(p.studentId),amount:round(p.amount),
        date:p.date,reason:'Legacy custom/carry-forward amount requires manual allocation review.'});
      issues.push({code:'WEB_CUSTOM_UNAPPLIED',paymentId:p.id,message:'Custom/carry-forward amount preserved separately; no month invented.'});
      continue;
    }
    const k=keyOf(p); if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p);
  }
  for (const [transactionId, rows] of groups) {
    const first=rows[0], allocations=[]; let valid=true;
    for (const p of rows) {
      if (String(p.studentId)!==String(first.studentId) || String(p.date)!==String(first.date)) {
        valid=false;
        issues.push({code:'WEB_TRANSACTION_METADATA_MISMATCH',transactionId,
          message:'Rows grouped into one transaction have different student IDs or dates.'});
      }
      const rowAmount=Number(p.amount);
      if (!Number.isFinite(rowAmount) || rowAmount<=0) {
        valid=false; issues.push({code:'WEB_INVALID_PAYMENT_AMOUNT',paymentId:p.id,message:'Payment row amount must be positive.'});
        continue;
      }
      if (String(p.type).toLowerCase()==='oldbalance') {
        allocations.push({bucket:'old_balance',amount:round(rowAmount)});
      } else if (p.type==='monthly') {
        const mapped=options.monthYearByPaymentId?.[String(p.id)];
        const academicYear=mapped?.academicYear || mapped?.year || null;
        const month=mapped?.month || p.month;
        if (!academicYear || !MONTHS.includes(month)) {
          valid=false; issues.push({code:'WEB_MONTH_YEAR_UNRESOLVED',paymentId:p.id,
            message:'Month name has no academic-year key. Supply an explicit reviewed mapping for this payment row.'});
        } else allocations.push({bucket:'monthly',academicYear:String(academicYear),month,amount:round(rowAmount)});
      } else { valid=false; issues.push({code:'WEB_UNKNOWN_PAYMENT_TYPE',paymentId:p.id,message:'Unknown payment type.'}); }
    }
    const amount=round(rows.reduce((n,p)=>n+Number(p.amount||0),0));
    if (valid && round(allocations.reduce((n,a)=>n+a.amount,0))===amount) {
      events.push({id:String(transactionId),studentId:String(first.studentId),date:first.date,
        amount,mode:first.mode||'Cash',receipt:first.receipt||'',allocations});
    } else if (valid) issues.push({code:'WEB_ALLOCATION_TOTAL_MISMATCH',transactionId,message:'Split rows do not reconcile to transaction amount.'});
  }
  return {source:'web',academicYear:year,students,events,unapplied,issues,
    ready:issues.length===0};
}
function previewPlanB(db, options = {}) {
  const issues=[],events=[],students=[],unapplied=[];
  const year=String(options.academicYear||'');
  if(!/^\\d{4}-\\d{2}$/.test(year))issues.push({code:'ACADEMIC_YEAR_REQUIRED',message:'Confirm Plan B academic year.'});
  const studentIds=new Set((db.students||[]).map(s=>String(s.id)));
  for(const s of (db.students||[]))students.push({id:String(s.id),name:s.name,
    openingOldBalance:round(s.old),oldBalanceStatus:'AVAILABLE_FROM_PLAN_B_SCHEMA',
    monthlyFee:round(s.fee),joiningDate:s.join});
  for(const p of (db.payments||[])) {
    const allocations=[]; let valid=true;
    for(const a of (p.alloc||[])) {
      if(String(a.sid ?? p.sid)!==String(p.sid)) {
        valid=false; issues.push({code:'PLANB_ALLOCATION_STUDENT_MISMATCH',paymentId:p.id,
          message:'Monthly allocation student ID differs from the payment student ID.'});
      }
      if(!studentIds.has(String(a.sid ?? p.sid))) {
        valid=false; issues.push({code:'PLANB_UNKNOWN_STUDENT',paymentId:p.id,
          message:'Monthly allocation refers to a student not present in the student list.'});
      }
      const parts=String(a.ym||'').match(/^(\\d{4})-(\\d{2})$/);
      const monthIndex=parts?Number(parts[2])-1:-1;
      if(!parts||monthIndex<0||monthIndex>11) {
        valid=false; issues.push({code:'PLANB_INVALID_MONTH_KEY',paymentId:p.id,message:'Invalid alloc.ym calendar key.'});continue;
      }
      const month=new Date(Date.UTC(Number(parts[1]),monthIndex,1)).toLocaleString('en-US',{month:'long',timeZone:'UTC'});
      const academicYear=monthIndex>=5?Number(parts[1])+'-'+String((Number(parts[1])+1)%100).padStart(2,'0'):(Number(parts[1])-1)+'-'+String(Number(parts[1])%100).padStart(2,'0');
      allocations.push({bucket:'monthly',academicYear,month,amount:round(a.amt)});
    }
    for(const a of (p.oldalloc||[])) {
      if(String(a.sid ?? p.sid)!==String(p.sid)) {
        valid=false; issues.push({code:'PLANB_OLD_ALLOCATION_STUDENT_MISMATCH',paymentId:p.id,
          message:'Old-balance allocation student ID differs from the payment student ID.'});
      }
      allocations.push({bucket:'old_balance',amount:round(a.amt)});
    }
    const advance=round(p.advance||0);
    if(advance>0) {
      issues.push({code:'PLANB_ADVANCE_REVIEW',paymentId:p.id,amount:advance,
        message:'Advance amount is held separately until its intended month is confirmed.'});
      unapplied.push({paymentId:p.id,studentId:String(p.sid),amount:advance,date:p.date,
        reason:'Plan B advance; not assigned to a month.'});
    }
    const allocated=round(allocations.reduce((n,a)=>n+a.amount,0));
    const total=round(p.amt);
    if(!studentIds.has(String(p.sid))) {
      valid=false; issues.push({code:'PLANB_UNKNOWN_PAYMENT_STUDENT',paymentId:p.id,message:'Payment refers to a student not present in the student list.'});
    }
    if(!Number.isFinite(total)||total<=0) {
      valid=false; issues.push({code:'PLANB_INVALID_PAYMENT_AMOUNT',paymentId:p.id,message:'Payment amount must be positive.'});
    }
    if(round(allocated+advance)!==total) {
      valid=false; issues.push({code:'PLANB_PAYMENT_RECONCILIATION',paymentId:p.id,
        message:'Monthly + old-balance allocations + held advance must equal the actual payment amount.'});
    }
    // A transaction containing advance is preserved in unapplied review, not emitted as a complete ledger event.
    if(valid && advance===0) events.push({id:String(p.id),studentId:String(p.sid),date:p.date,
      amount:total,mode:p.method||'Cash',receipt:p.receipt||'',allocations});
  }
  return {source:'planb',academicYear:year,students,events,unapplied,issues,ready:issues.length===0};
}
module.exports={previewWeb,previewPlanB};
