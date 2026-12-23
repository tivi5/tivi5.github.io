const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const dir=fs.readFileSync('candidate-directory.js','utf8');
const context={window:{}};
vm.runInNewContext(fs.readFileSync('candidate-data.js','utf8'),context);
const age=vm.runInNewContext('('+dir.match(/function candidateAge\([\s\S]*?\n\}/)[0]+')');
for(const value of [null,undefined,'','1985','1985-02-29','2030-01-01'])
  assert.equal(age(value,new Date('2026-12-23T12:00Z')),null);
for(const [iso,time,before] of [
  ['1988-01-02','2027-01-01T23:00Z',38],
  ['1968-08-05','2027-08-04T22:00Z',58],
  ['2000-01-01','2026-12-31T23:00Z',26],
  ['2000-02-29','2028-02-28T23:00Z',27]
]){
  assert.equal(age(iso,new Date(Date.parse(time)-1)),before);
  assert.equal(age(iso,new Date(time)),before+1);
}
const people=context.window.TIVI5_CANDIDATES;
assert.equal(new Set(people.map(c=>c.id)).size,people.length);
for(const c of people.filter(c=>c.birthDate)){
  assert.match(c.birthSource,/^https:\/\//);
  assert.ok(age(c.birthDate,new Date('2026-12-23T12:00Z'))>0);
}
console.log('Paris birthdays and candidate records OK');
