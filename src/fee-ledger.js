/* Shared fee ledger core — pure functions, no storage/network side effects.
 * Payments are immutable events. Fee changes affect only obligations from their effective month.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.VidyarthiMitraLedger = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MONTHS = ['June','July','August','September','October','November','December','January','February','March','April','May'];
  const num = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
  const id = v => String(v == null ? '' : v).trim();
  const money = v => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  function academicMonths(year) {
    const start = Number(String(year).slice(0,4));
    if (!Number.isInteger(start)) throw new Error('Invalid academic year; expected YYYY-YY');
    return MONTHS.map((month, i) => ({ key: start + (i < 7 ? 0 : 1) + '-' + String(((i + 5) % 12) + 1).padStart(2,'0'), month, index:i }));
  }
  function normalizeFeeChanges(student) {
    const changes = (student.feeChanges || []).map(x => ({ effectiveMonth:id(x.effectiveMonth), monthlyFee:money(x.monthlyFee) }));
    if (!changes.some(x => x.effectiveMonth === 'June')) changes.push({ effectiveMonth:'June', monthlyFee:money(student.monthlyFee ?? student.fee) });
    const order = new Map(MONTHS.map((m,i)=>[m,i]));
    changes.sort((a,b)=>(order.get(a.effectiveMonth) ?? 99)-(order.get(b.effectiveMonth) ?? 99));
    for (const c of changes) if (!order.has(c.effectiveMonth)) throw new Error('Invalid fee effectiveMonth: '+c.effectiveMonth);
    return changes;
  }
  function buildObligations(student, academicYear) {
    const months = academicMonths(academicYear), changes = normalizeFeeChanges(student);
    const join = student.joiningDate || student.join || (String(academicYear).slice(0,4)+'-06-01');
    const joinDate = new Date(join+'T00:00:00');
    if (Number.isNaN(joinDate.getTime())) throw new Error('Invalid joining date');
    let rate = changes[0].monthlyFee, ci = 0;
    return months.filter(m => {
      const date = new Date(Number(m.key.slice(0,4)), Number(m.key.slice(5,7))-1, 1);
      return date >= new Date(joinDate.getFullYear(), joinDate.getMonth(), 1);
    }).map(m => {
      while (ci + 1 < changes.length && MONTHS.indexOf(changes[ci+1].effectiveMonth) <= m.index) rate = changes[++ci].monthlyFee;
      return { studentId:id(student.id), academicYear:String(academicYear), month:m.month, key:m.key, amount:money(rate) };
    });
  }
  function makePaymentEvent(input) {
    const studentId = id(input.studentId || input.sid);
    const amount = money(input.amount ?? input.amt);
    if (!studentId) throw new Error('studentId is required');
    if (!(amount > 0)) throw new Error('Payment amount must be greater than zero');
    if (!input.date) throw new Error('Payment date is required');
    const allocations = (input.allocations || []).map(a => ({
      bucket:a.bucket === 'old_balance' ? 'old_balance' : 'monthly',
      academicYear:a.academicYear ? String(a.academicYear) : null,
      month:a.month ? String(a.month) : null,
      amount:money(a.amount)
    }));
    if (!allocations.length) throw new Error('At least one explicit allocation is required');
    const allocated = money(allocations.reduce((s,a)=>s+a.amount,0));
    if (allocated !== amount) throw new Error('Allocation total must equal actual payment amount');
    if (allocations.some(a => a.amount <= 0 || (a.bucket === 'monthly' && (!a.academicYear || !MONTHS.includes(a.month))))) throw new Error('Invalid payment allocation');
    return Object.freeze({
      id:id(input.id) || 'pay_'+String(input.date).replace(/[^0-9]/g,'')+'_'+studentId,
      studentId, date:String(input.date), amount, mode:String(input.mode || input.method || 'Cash'),
      receipt:String(input.receipt || ''), source:String(input.source || 'admin'),
      allocations:Object.freeze(allocations.map(Object.freeze)),
      createdAt:String(input.createdAt || input.date)
    });
  }
  function summarizeStudent(student, obligations, payments) {
    const sid=id(student.id), relevant=payments.filter(p=>id(p.studentId)===sid);
    let oldPaid=0; const monthPaid=Object.create(null), receipts=[];
    for (const p of relevant) {
      receipts.push({id:p.id,date:p.date,amount:money(p.amount),mode:p.mode,receipt:p.receipt});
      for (const a of p.allocations || []) {
        if (a.bucket==='old_balance') oldPaid=money(oldPaid+a.amount);
        else { const k=String(a.academicYear)+'|'+String(a.month); monthPaid[k]=money((monthPaid[k]||0)+a.amount); }
      }
    }
    const monthly = obligations.map(o=>({ ...o, paid:money(monthPaid[o.academicYear+'|'+o.month]||0), balance:money(Math.max(0,o.amount-(monthPaid[o.academicYear+'|'+o.month]||0))) }));
    const oldOpening=money(student.oldBalance);
    return {
      studentId:sid, oldBalance:{opening:oldOpening,paid:oldPaid,balance:money(Math.max(0,oldOpening-oldPaid))},
      monthly, totalPaid:money(relevant.reduce((s,p)=>s+p.amount,0)),
      totalMonthlyDue:money(monthly.reduce((s,o)=>s+o.amount,0)),
      totalMonthlyPaid:money(monthly.reduce((s,o)=>s+o.paid,0)),
      totalMonthlyBalance:money(monthly.reduce((s,o)=>s+o.balance,0)),
      receipts
    };
  }
  function adaptWebPayment(p) {
    const isOld=String(p.type||'').toLowerCase().includes('old');
    return { id:p.id, studentId:p.studentId, date:p.date, amount:p.amount, mode:p.mode, receipt:p.receipt,
      allocations:[{bucket:isOld?'old_balance':'monthly',academicYear:p.academicYear||null,month:p.month,amount:p.amount}] };
  }
  function adaptPlanBPayment(p, academicYear) {
    const old=String(p.type||'').toLowerCase().includes('old');
    return { id:p.id, studentId:p.studentId??p.sid, date:p.date, amount:p.amount??p.amt, mode:p.method||p.mode, receipt:p.receipt,
      allocations:[{bucket:old?'old_balance':'monthly',academicYear:p.academicYear||academicYear,month:p.month,amount:p.amount??p.amt}] };
  }
  return { MONTHS, academicMonths, buildObligations, makePaymentEvent, summarizeStudent, adaptWebPayment, adaptPlanBPayment };
});
