const test=require('node:test');const assert=require('node:assert/strict');
const {previewWeb,previewPlanB}=require('../src/migration-dry-run.js');
test('web dry run does not guess academic year for month-name-only rows or opening old balance',()=>{
 const r=previewWeb({meta:{academicYear:'2026-27'},students:[{id:'s1',name:'Demo',monthlyFee:800,oldBalance:1800}],payments:[
 {id:'p1',transactionId:'tx1',studentId:'s1',type:'monthly',month:'August',date:'2026-08-10',amount:800,mode:'Cash'},
 {id:'p2',transactionId:'tx1',studentId:'s1',type:'monthly',month:'September',date:'2026-08-10',amount:400,mode:'Cash'},
 {id:'p3',studentId:'s1',type:'custom',month:'Carry Forward / पुढील बाकी',date:'2026-08-10',amount:200}
 ]});
 assert.equal(r.events.length,0);assert.equal(r.unapplied[0].amount,200);assert.equal(r.students[0].openingOldBalance,null);
 assert.ok(r.issues.some(x=>x.code==='WEB_MONTH_YEAR_UNRESOLVED'));
 assert.ok(r.issues.some(x=>x.code==='WEB_OPENING_BALANCE_UNRESOLVED'));
});
test('web dry run creates immutable-shape transaction after explicit reviewed mapping',()=>{
 const db={meta:{academicYear:'2026-27'},students:[{id:'s1',name:'Demo',monthlyFee:800,oldBalance:0}],payments:[
 {id:'p1',transactionId:'tx1',studentId:'s1',type:'monthly',month:'August',date:'2026-08-10',amount:800,mode:'Cash'},
 {id:'p2',transactionId:'tx1',studentId:'s1',type:'monthly',month:'September',date:'2026-08-10',amount:400,mode:'Cash'}]};
 const r=previewWeb(db,{monthYearByPaymentId:{p1:{academicYear:'2026-27'},p2:{academicYear:'2026-27'}}});
 assert.equal(r.events.length,1);assert.equal(r.events[0].amount,1200);assert.equal(r.events[0].allocations.length,2);
});
test('Plan B dry run maps calendar allocations and keeps old balance separate',()=>{
 const r=previewPlanB({students:[{id:'s1',name:'Demo',fee:800,old:3000,join:'2026-06-01'}],payments:[
 {id:'b1',sid:'s1',date:'2026-08-10',amt:1100,method:'Cash',alloc:[{sid:'s1',ym:'2026-08',amt:800}],oldalloc:[{sid:'s1',amt:300}],advance:0}
 ]},{academicYear:'2026-27'});
 assert.equal(r.events.length,1);assert.equal(r.events[0].allocations[0].academicYear,'2026-27');
 assert.equal(r.events[0].allocations[1].bucket,'old_balance');assert.equal(r.students[0].openingOldBalance,3000);
});
test('Plan B advance remains flagged and is never silently assigned to a month',()=>{
 const r=previewPlanB({students:[],payments:[{id:'b2',sid:'s1',date:'2026-08-10',amt:1000,alloc:[{sid:'s1',ym:'2026-08',amt:800}],oldalloc:[],advance:200}]},{academicYear:'2026-27'});
 assert.ok(r.issues.some(x=>x.code==='PLANB_ADVANCE_REVIEW'));assert.equal(r.events.length,0);
});
test('Plan B rejects allocations assigned to a different student',()=>{
 const r=previewPlanB({students:[{id:'s1',name:'One',fee:800,old:0}],payments:[
  {id:'b3',sid:'s1',date:'2026-08-10',amt:800,method:'Cash',alloc:[{sid:'other',ym:'2026-08',amt:800}],oldalloc:[],advance:0}
 ]},{academicYear:'2026-27'});
 assert.equal(r.events.length,0);
 assert.ok(r.issues.some(x=>x.code==='PLANB_ALLOCATION_STUDENT_MISMATCH'));
 assert.ok(r.issues.some(x=>x.code==='PLANB_UNKNOWN_STUDENT'));
});
test('web split rows with conflicting student or date cannot be merged into one transaction',()=>{
 const r=previewWeb({meta:{academicYear:'2026-27'},students:[],payments:[
  {id:'w1',transactionId:'same',studentId:'s1',type:'monthly',month:'August',date:'2026-08-10',amount:500},
  {id:'w2',transactionId:'same',studentId:'s2',type:'monthly',month:'August',date:'2026-08-11',amount:500}
 ]},{monthYearByPaymentId:{w1:{academicYear:'2026-27'},w2:{academicYear:'2026-27'}}});
 assert.equal(r.events.length,0);
 assert.ok(r.issues.some(x=>x.code==='WEB_TRANSACTION_METADATA_MISMATCH'));
});
