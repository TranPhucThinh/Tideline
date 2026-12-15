import { cycleOf, computeCycleLedger, shiftDays, prevCycle, nextCycle, currentCycle } from '../src/lib/cycle.ts';
import { createLimitLookups, constLimit } from '../src/lib/settings.ts';

let fail = 0;
const T = (name, cond) => { if (!cond) fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

// 1) dayStart=1 => vòng = tháng dương lịch
let c = cycleOf('2026-08-15', 1);
T('mặc định S=1: start 1/8', c.start === '2026-08-01');
T('mặc định S=1: end 31/8', c.end === '2026-08-31');

// 2) payday S=21: ngày 15/8 thuộc vòng bắt đầu 21/7
c = cycleOf('2026-08-15', 21);
T('S=21, ngày 15/8: start 21/7', c.start === '2026-07-21');
T('S=21, ngày 15/8: end 20/8', c.end === '2026-08-20');

// ngày 25/8 thuộc vòng bắt đầu 21/8
c = cycleOf('2026-08-25', 21);
T('S=21, ngày 25/8: start 21/8', c.start === '2026-08-21');
T('S=21, ngày 25/8: end 20/9', c.end === '2026-09-20');

// 3) chính xác ngày start: 21/8 thuộc vòng 21/8
c = cycleOf('2026-08-21', 21);
T('S=21, đúng 21/8: start 21/8', c.start === '2026-08-21');

// 4) S=31 vào tháng 2 (clamp về cuối tháng)
c = cycleOf('2026-02-25', 31);
T('S=31, 25/2: vẫn trong vòng 31/1 (vì 28/2 > 25/2)', c.start === '2026-01-31');

// 5) prev/next cycle
const pc = prevCycle({ start: '2026-08-21', end: '2026-09-20' }, 21);
T('prev cycle start 21/7', pc.start === '2026-07-21');
const nc = nextCycle({ start: '2026-08-21', end: '2026-09-20' }, 21);
T('next cycle start 21/9', nc.start === '2026-09-21');

// 6) ledger reset + carry trong vòng payday
// vòng 21/7 -> 20/8, defaultLimit=100000
const spent = { '2026-07-21': 90000, '2026-07-22': 160000, '2026-07-23': 30000 };
const rows = computeCycleLedger({ start: '2026-07-21', end: '2026-08-20' }, constLimit(100000), spent);
const row = (d) => rows.find((r) => r.date === d);
T('cycle ngày1 limit reset 100000', row('2026-07-21').limit === 100000);
T('cycle ngày1 balance +10000', row('2026-07-21').balance === 10000);
T('cycle ngày2 limit 110000', row('2026-07-22').limit === 110000);
T('cycle ngày2 balance -50000', row('2026-07-22').balance === -50000);
T('cycle ngày3 limit 50000', row('2026-07-23').limit === 50000);
T('cycle ngày3 balance +20000', row('2026-07-23').balance === 20000);
T('cycle ngày4 limit 120000', row('2026-07-24').limit === 120000);

// ---- Khoản thu (income): cộng vào số dư và mang du sang ngày kế tiếp ----
// Vòng 21/7 -> 20/8, defaultLimit=100000. Ngày21 nhân lương 500000; ngày22 chi 160000.
const incomeSpent = { '2026-07-22': 160000 };
const incomeRows = computeCycleLedger(
  { start: '2026-07-21', end: '2026-08-20' },
  constLimit(100000),
  incomeSpent,
  { '2026-07-21': 500000 }
);
const irow = (d) => incomeRows.find((r) => r.date === d);
// Ngày 21: balance = limit - spent + income = 100000 - 0 + 500000 = 600000
T('income: ngày1 income +500000', irow('2026-07-21').income === 500000);
T('income: ngày1 balance = 100k + 500k = 600000', irow('2026-07-21').balance === 600000);
// Ngày 22: limit = default + balance(21) = 100k + 600k = 700000
T('income: ngày2 limit = 100k + 600k = 700000 (khoản thu mang du sang sang ngày sau)', irow('2026-07-22').limit === 700000);
// Ngày 22: balance = 700000 - 160000 + 0 = 540000
T('income: ngày2 balance = 700k - 160k = 540000', irow('2026-07-22').balance === 540000);
// Ngày 23 (không chi/thu): balance = limit = 100k + 540k = 640000
T('income: ngày3 balance 640000 (balance mang du tiếp)', irow('2026-07-23').balance === 640000);

// ---- NON-RETROACTIVE: đổi default_limit giữa vòng ----
// Vòng 21/7 -> 20/8. default 100k từ 01/7; đổi lên 150k có hiệu lực từ 2026-07-25.
const nrSettings = [
  { id: 'a', default_limit: 100000, day_start: 21, effective_from: '2026-07-01', created_at: '2026-07-01T00:00:00Z' },
  { id: 'b', default_limit: 150000, day_start: 21, effective_from: '2026-07-25', created_at: '2026-07-25T00:00:00Z' }
];
const { defaultLimitForDate, dayStartForDate } = createLimitLookups(nrSettings);
const nrRows = computeCycleLedger({ start: '2026-07-21', end: '2026-08-20' }, defaultLimitForDate, spent);
const nrr = (d) => nrRows.find((r) => r.date === d);
// Ngày trước ngày đổi (24/7) vẫn dùng default 100k: limit = 100k + balance(23/7)=100k+20k=120k
T('non-retroactive: 24/7 trước khi đổi vẫn dùng default 100k (limit 120000)', nrr('2026-07-24').limit === 120000);
// Ngày từ 25/7 trở đi dùng default mới 150k: limit = 150k + balance(24/7) = 150k + 120k = 270k
T('non-retroactive: 25/7 từ ngày đổi dùng default 150k (limit 270000)', nrr('2026-07-25').limit === 270000);

// ---- NON-RETROACTIVE day_start: đổi day_start giữa vòng, vòng đang chạy giữ ranh giới (option a) ----
// user đang trong vòng 21/7 -> 20/8 (day_start=21). Đổi day_start sang 1 có hiệu lực 2026-08-05
// (GIỮA vòng). Vòng đang chạy phải GIỮ ranh giới cũ 21/7 -> 20/8.
const dsSettings = [
  { id: 'a', default_limit: 100000, day_start: 21, effective_from: '2026-07-01', created_at: '2026-07-01T00:00:00Z' },
  { id: 'b', default_limit: 100000, day_start: 1, effective_from: '2026-08-05', created_at: '2026-08-05T00:00:00Z' }
];
const { dayStartForDate: dsDayStart } = createLimitLookups(dsSettings);
const dsCycle = cycleOf('2026-08-10', dsDayStart);
T('day_start đổi giữa vòng: vòng hiện tại giữ ranh giới cũ start 21/7', dsCycle.start === '2026-07-21');
T('day_start đổi giữa vòng: vòng hiện tại giữ ranh giới cũ end 20/8', dsCycle.end === '2026-08-20');

// ---- USER MỚI ĐĂNG KÝ GIỮA VÒNG: đăng ký 15/12, chọn day_start=5 ngay hôm đó ----
// Dòng tự tạo lúc đăng ký (day_start=1) + dòng onboarding cùng ngày (day_start=5, tạo sau) -> dòng sau thắng.
const newSettings = [
  { id: 'a', default_limit: 100000, day_start: 1, effective_from: '2026-12-15', created_at: '2026-12-15T01:00:00Z' },
  { id: 'b', default_limit: 150000, day_start: 5, effective_from: '2026-12-15', created_at: '2026-12-15T01:05:00Z' }
];
const nu = createLimitLookups(newSettings);
const nuCycle = cycleOf('2026-12-15', nu.dayStartForDate);
T('user mới: day_start chọn lúc onboarding áp dụng ngay, start 5/12', nuCycle.start === '2026-12-05');
T('user mới: end 4/1', nuCycle.end === '2027-01-04');
T('user mới: startDate = ngày đăng ký', nu.startDate === '2026-12-15');
const nuRows = computeCycleLedger(nuCycle, nu.defaultLimitForDate, { '2026-12-15': 20000 }, {}, nu.startDate);
const nuRow = (d) => nuRows.find((r) => r.date === d);
T('user mới: ngày trước đăng ký hạn mức 0', nuRow('2026-12-05').limit === 0 && nuRow('2026-12-14').balance === 0);
T('user mới: ngày đầu được đúng 1 ngày hạn mức', nuRow('2026-12-15').limit === 150000);
T('user mới: số dư ngày đầu = 150k - 20k', nuRow('2026-12-15').balance === 130000);
T('user mới: ngày sau cộng dồn bình thường', nuRow('2026-12-16').limit === 280000);
// Khoản cũ trước mốc vẫn được tính (Q7): chi 30k ngày 10/12 -> ngày đầu còn 150k - 30k.
const oldRows = computeCycleLedger(nuCycle, nu.defaultLimitForDate, { '2026-12-10': 30000 }, {}, nu.startDate);
T('khoản trước mốc vẫn trừ vào số dư', oldRows.find((r) => r.date === '2026-12-15').limit === 120000);
// Không truyền startDate -> giữ hành vi cũ.
T('không có startDate: hành vi cũ', computeCycleLedger(nuCycle, nu.defaultLimitForDate, {}, {})[0].limit === 150000);
// Sửa cài đặt từ ngày hôm sau trở đi -> vòng hiện tại giữ nguyên (non-retroactive).
const later = createLimitLookups([...newSettings, { id: 'c', default_limit: 150000, day_start: 25, effective_from: '2026-12-16', created_at: '2026-12-16T00:00:00Z' }]);
T('đổi day_start hôm sau: vòng hiện tại giữ start 5/12', cycleOf('2026-12-20', later.dayStartForDate).start === '2026-12-05');

console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
