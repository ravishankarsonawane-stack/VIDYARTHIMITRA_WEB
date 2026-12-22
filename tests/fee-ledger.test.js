const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/fee-ledger.js');

test('academic year correctly maps June-December to start year and January-May to next year', () => {
  const m=L.academicMonths('2026-27');
  assert.equal(m[0].key,'2026-06'); assert.equal(m[6].key,'2026-12');
  assert.equal(m[7].key,'2027-01'); assert.equal(m[11].key,'2027-05');
});
test('fee change takes effect from its effective month; prior obligations remain unchanged', () => {
  const student={id:'s1',joiningDate:'2026-06-01',monthlyFee:900,feeChanges:[{effectiveMonth:'October',monthlyFee:800}]};
  const o=L.buildObligations(student,'2026-27');
  assert.equal(o.find(x=>x.month==='August').amount,900);
  assert.equal(o.find(x=>x.month==='September').amount,900);
  assert.equal(o.find(x=>x.month==='October').amount,800);
});
test('actual payment event is immutable and allocation must reconcile exactly', () => {
  const p=L.makePaymentEvent({id:'p1',studentId:'s1',date:'2026-08-10',amount:2400,mode:'Cash',allocations:[
    {bucket:'monthly',academicYear:'2026-27',month:'June',amount:900},
    {bucket:'monthly',academicYear:'2026-27',month:'July',amount:900},
    {bucket:'monthly',academicYear:'2026-27',month:'August',amount:600}
  ]});
  assert.equal(p.amount,2400);
  assert.throws(()=>L.makePaymentEvent({studentId:'s1',date:'2026-08-10',amount:2400,allocations:[{bucket:'monthly',academicYear:'2026-27',month:'August',amount:2300}]}),/equal actual payment/);
  try { p.amount=800; } catch (_) {}\n  assert.equal(p.amount,2400);
});
test('old balance and monthly collections are reported separately; multiple receipts sum actual amounts', () => {
  const student={id:'s1',joiningDate:'2026-06-01',monthlyFee:900,oldBalance:5000};
  const obligations=L.buildObligations(student,'2026-27');
  const payments=[
    L.makePaymentEvent({id:'p1',studentId:'s1',date:'2026-08-10',amount:3200,allocations:[{bucket:'old_balance',amount:3200}]}),
    L.makePaymentEvent({id:'p2',studentId:'s1',date:'2026-09-01',amount:1200,allocations:[{bucket:'monthly',academicYear:'2026-27',month:'September',amount:1200}]}),
    L.makePaymentEvent({id:'p3',studentId:'s1',date:'2026-09-02',amount:800,allocations:[{bucket:'monthly',academicYear:'2026-27',month:'October',amount:800}]})
  ];
  const s=L.summarizeStudent(student,obligations,payments);
  assert.equal(s.oldBalance.balance,1800);
  assert.equal(s.totalPaid,5200);
  assert.equal(s.totalMonthlyPaid,2000);
  assert.equal(s.monthly.find(x=>x.month==='September').balance,0);
  assert.equal(s.monthly.find(x=>x.month==='October').balance,100);
});
test('Plan B payment adapter preserves actual amount and old-balance distinction', () => {
  const p=L.adaptPlanBPayment({id:'b1',sid:'s1',date:'2026-11-03',amt:3200,type:'old-balance',method:'Cash'},'2026-27');
  const event=L.makePaymentEvent(p);
  assert.equal(event.amount,3200);
  assert.equal(event.allocations[0].bucket,'old_balance');
});
