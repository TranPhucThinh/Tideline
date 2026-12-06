import { computeMonthLedger, addMonths, monthIsAfter, monthKeyToString, parseMonthKey } from '../src/lib/ledger.ts';
import { formatMoney, formatSignedMoney, parseMoneyInput, pressAmountKey } from '../src/lib/money.ts';
import { createLimitLookups } from '../src/lib/settings.ts';
import { recentNotes } from '../src/lib/notes.ts';

// ---- Ví dụ spec mục 3 ----
const spentByDate = { '2023-02-01': 90000, '2023-02-02': 160000, '2023-02-03': 30000 };
const rows = computeMonthLedger({ year: 2023, month: 2, defaultLimitForDate: () => 100000, spentByDate });
const row = (d) => rows.find((r) => r.day === d);
let fail = 0;
const checks = [
  ['N1 limit', row(1).limit, 100000], ['N1 balance', row(1).balance, 10000],
  ['N2 limit', row(2).limit, 110000], ['N2 balance', row(2).balance, -50000],
  ['N3 limit', row(3).limit, 50000], ['N3 balance', row(3).balance, 20000],
  ['N4 limit', row(4).limit, 120000],
];
for (const [n, got, want] of checks) { const ok = got === want; if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${got} / ${want}`); }

// ---- Reset ngày 1 tháng mới ----
const febRows = computeMonthLedger({ year: 2023, month: 2, defaultLimitForDate: () => 100000, spentByDate: {} });
// tháng mới reset: ngày 1 limit = defaultLimit bất kể số dư hôm trước là gì
const febEndBalance = febRows[febRows.length - 1].balance; // hôm nay là last ngày
// Mô phỏng: ngày 1 tháng 3 tới phải reset về 100000, không cộng dồn
const marRows = computeMonthLedger({ year: 2023, month: 3, defaultLimitForDate: () => 100000, spentByDate: {} });
const resetOk = marRows[0].limit === 100000;
if (!resetOk) fail++;
console.log(`${resetOk ? 'PASS' : 'FAIL'} Reset tháng mới: ngày 1 limit = 100000 (không cộng dồn từ tháng trước, balance tháng trước cuối = ${febEndBalance})`);

// ---- helper month ----
const m = { year: 2023, month: 2 };
const next = addMonths(m, 1);
const okNext = next.year === 2023 && next.month === 3;
if (!okNext) fail++;
console.log(`${okNext ? 'PASS' : 'FAIL'} addMonths tháng sau`);
const okPrev = addMonths(m, -1).month === 1;
if (!okPrev) fail++;
console.log(`${okPrev ? 'PASS' : 'FAIL'} addMonths tháng trước`);
const okKey = monthKeyToString(m) === '2023-02';
if (!okKey) fail++;
console.log(`${okKey ? 'PASS' : 'FAIL'} monthKeyToString`);
const okParse = JSON.stringify(parseMonthKey('2023-02')) === JSON.stringify(m);
if (!okParse) fail++;
console.log(`${okParse ? 'PASS' : 'FAIL'} parseMonthKey`);
const okIsAfter = monthIsAfter({year:2023,month:3}, {year:2023,month:2}) && !monthIsAfter({year:2023,month:2},{year:2023,month:2});
if (!okIsAfter) fail++;
console.log(`${okIsAfter ? 'PASS' : 'FAIL'} monthIsAfter`);

// ---- money ----
const f1 = formatMoney(1234567); const okF1 = f1 === '1.234.567 đ';
if (!okF1) fail++;
console.log(`${okF1 ? 'PASS' : 'FAIL'} formatMoney ${f1}`);
const fs = formatSignedMoney(10000); const okFs = fs === '+10.000 đ';
if (!okFs) fail++;
console.log(`${okFs ? 'PASS' : 'FAIL'} formatSignedMoney ${fs}`);
const p1 = parseMoneyInput('50000'); const okP1 = p1 === 50000;
if (!okP1) fail++;
console.log(`${okP1 ? 'PASS' : 'FAIL'} parseMoneyInput số nguyên`);
const p2 = parseMoneyInput('1.234.000'); const okP2 = p2 === 1234000;
if (!okP2) fail++;
console.log(`${okP2 ? 'PASS' : 'FAIL'} parseMoneyInput có dấu chấm`);
const p0 = parseMoneyInput('0'); const okP0 = p0 === null;
if (!okP0) fail++;
console.log(`${okP0 ? 'PASS' : 'FAIL'} parseMoneyInput chặn 0/âm`);
const pNeg = parseMoneyInput('-5'); const okNeg = pNeg === null;
if (!okNeg) fail++;
console.log(`${okNeg ? 'PASS' : 'FAIL'} parseMoneyInput chặn âm`);

// ---- Numpad nhập số tiền ----
for (const [name, ok] of [
  ['numpad: 5 rồi 000 thành 5000', pressAmountKey(pressAmountKey('', '5'), '000') === '5000'],
  ['numpad: bỏ số 0 ở đầu', pressAmountKey('', '000') === '' && pressAmountKey('', '0') === ''],
  ['numpad: xoá một chữ số', pressAmountKey('1250', 'back') === '125' && pressAmountKey('', 'back') === ''],
  ['numpad: chặn quá 12 chữ số', pressAmountKey('123456789012', '3') === '123456789012' && pressAmountKey('1234567890', '000') === '1234567890'],
  ['numpad: bỏ qua phím lạ', pressAmountKey('12', 'x') === '12' && pressAmountKey('12', '00') === '12']
]) {
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
}

// ---- Chip ghi chú hay dùng ----
{
  const at = (h) => `2026-12-0${h}T08:00:00Z`;
  const items = [
    { note: 'Cà phê', created_at: at(1) }, { note: ' cà phê ', created_at: at(3) }, { note: 'Ăn trưa', created_at: at(2) },
    { note: 'Gửi xe', created_at: at(4) }, { note: null, created_at: at(5) }, { note: '  ', created_at: at(5) }
  ];
  for (const [name, ok] of [
    ['notes: dùng nhiều nhất lên đầu, gộp hoa/thường và khoảng trắng', JSON.stringify(recentNotes(items)) === JSON.stringify(['cà phê', 'Gửi xe', 'Ăn trưa'])],
    ['notes: giới hạn số chip', recentNotes(items, 1).length === 1],
    ['notes: không có ghi chú thì rỗng', recentNotes([{ note: null, created_at: at(1) }]).length === 0]
  ]) {
    if (!ok) fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  }
}

// ---- NON-RETROACTIVE: đổi default_limit giữa tháng ----
// default 100k từ đầu tháng 2; đổi lên 150k có hiệu lực từ 2023-02-05.
const nrSettings = [
  { id: 'a', default_limit: 100000, day_start: 1, effective_from: '2023-02-01', created_at: '2023-02-01T00:00:00Z' },
  { id: 'b', default_limit: 150000, day_start: 1, effective_from: '2023-02-05', created_at: '2023-02-05T00:00:00Z' }
];
const { defaultLimitForDate } = createLimitLookups(nrSettings);
const nrRows = computeMonthLedger({ year: 2023, month: 2, defaultLimitForDate, spentByDate: {} });
const nr = (d) => nrRows.find(r => r.day === d);
// Không chi tiêu: balance = limit.
// day4 (trước ngày đổi 05/02): base 100k -> limit = 100k + balance(day3) = 400k
const nrDay4Ok = nr(4).limit === 400000;
if (!nrDay4Ok) fail++;
console.log(`${nrDay4Ok ? 'PASS' : 'FAIL'} non-retroactive: ngày 04/02 trước khi đổi giữ nguyên limit 400000 (100k) — got ${nr(4).limit}`);
// day5 (từ ngày đổi 05/02): base mới 150k -> limit = 150k + balance(day4) = 150000 + 400000 = 550000
const nrDay5Ok = nr(5).limit === 550000;
if (!nrDay5Ok) fail++;
console.log(`${nrDay5Ok ? 'PASS' : 'FAIL'} non-retroactive: ngày 05/02 từ ngày đổi dùng default mới 150k -> limit 550000 — got ${nr(5).limit}`);

console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
