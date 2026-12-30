const assert=require('node:assert/strict');
require('../new-year.js');
const ny=globalThis.TIVI5_NEW_YEAR;
for(const [date,value] of [['2026-12-31T22:59:59Z',false],['2026-12-31T23:00:00Z',true],['2027-01-01T22:59:59Z',true],['2027-01-01T23:00:00Z',false],['2028-01-01T00:00:00Z',false]])assert.equal(ny.isNewYear(new Date(date)),value,date);
console.log('PASS New Year: Paris midnight boundaries, one specific day only.');
