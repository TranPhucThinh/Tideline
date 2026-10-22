import { computeSpendingAdvice } from '../src/lib/advice.ts';
import { computeCycleLedger } from '../src/lib/cycle.ts';
import { constLimit } from '../src/lib/settings.ts';

let fail = 0;
const T = (name, cond, got) => {
	if (!cond) fail++;
	console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ` — got ${JSON.stringify(got)}`}`);
};

const bound = { start: '2026-08-01', end: '2026-08-31' };
const L = 100000;
const adviceAt = (rows, date, lookup = constLimit(L)) => computeSpendingAdvice(rows, date, lookup);

// ---- Dư: chưa chi gì đến 05/08 -> số dư 500k, còn 26 ngày ----
let rows = computeCycleLedger(bound, constLimit(L), {});
let advice = adviceAt(rows, '2026-08-05');
T('dư: 26 ngày còn lại', advice.days === 26, advice);
T('dư: số dư 500.000', advice.balance === 500000, advice);
T('dư: mục tiêu 100.000/ngày', advice.target === 100000, advice);
T('dư: gợi ý CAO hơn mục tiêu', advice.suggested > advice.target, advice);
T('dư: trạng thái surplus', advice.status === 'surplus', advice);
T('dư: cuối vòng không âm', advice.endBalance >= 0, advice);
T('dư: cuối vòng chỉ lệch do làm tròn', advice.endBalance < advice.days, advice);

// ---- Âm: chi 800k ngày 05/08 -> số dư -300k ----
rows = computeCycleLedger(bound, constLimit(L), { '2026-08-05': 800000 });
advice = adviceAt(rows, '2026-08-05');
T('âm: số dư -300.000', advice.balance === -300000, advice);
T('âm: gợi ý THẤP hơn mục tiêu', advice.suggested < advice.target, advice);
T('âm: trạng thái deficit', advice.status === 'deficit', advice);
T('âm: gợi ý 88.461', advice.suggested === 88461, advice);
T('âm: chênh lệch -11.539', advice.delta === -11539, advice);
T('âm: cuối vòng không âm', advice.endBalance >= 0, advice);

// ---- Ngày cuối vòng ----
rows = computeCycleLedger(bound, constLimit(L), {});
advice = adviceAt(rows, '2026-08-31');
T('ngày cuối: 0 ngày còn lại', advice.days === 0, advice);
T('ngày cuối: trạng thái last-day', advice.status === 'last-day', advice);
T('ngày cuối: số dư 3.100.000', advice.balance === 3100000, advice);

// ---- Âm quá nặng: kể cả không chi thêm vẫn thiếu ----
rows = computeCycleLedger(bound, constLimit(L), { '2026-08-05': 4000000 });
advice = adviceAt(rows, '2026-08-05');
T('vượt khả năng: capacity -900.000', advice.capacity === -900000, advice);
T('vượt khả năng: gợi ý 0', advice.suggested === 0, advice);
T('vượt khả năng: thiếu 900.000', advice.shortfall === 900000, advice);
T('vượt khả năng: trạng thái over-budget', advice.status === 'over-budget', advice);

// ---- Thu nhập làm tăng số dư và gợi ý ----
rows = computeCycleLedger(bound, constLimit(L), {}, { '2026-08-05': 500000 });
advice = adviceAt(rows, '2026-08-05');
T('thu nhập: số dư 1.000.000', advice.balance === 1000000, advice);
T('thu nhập: gợi ý CAO hơn mục tiêu', advice.suggested > advice.target, advice);
T('thu nhập: trạng thái surplus', advice.status === 'surplus', advice);

// ---- Mục tiêu thay đổi giữa các ngày còn lại: dùng trung bình ----
const changingLimit = (date) => (date >= '2026-08-06' ? 150000 : 100000);
rows = computeCycleLedger(bound, changingLimit, {});
advice = adviceAt(rows, '2026-08-05', changingLimit);
T('mục tiêu đổi: mục tiêu trung bình 150.000', advice.target === 150000, advice);
T('mục tiêu đổi: số dư vẫn 500.000', advice.balance === 500000, advice);
T('mục tiêu đổi: gợi ý CAO hơn mục tiêu', advice.suggested > advice.target, advice);
T('mục tiêu đổi: cuối vòng không âm', advice.endBalance >= 0, advice);

// ---- Không tìm thấy ngày trong vòng ----
T('ngày ngoài vòng trả null', adviceAt(rows, '2026-07-01') === null);

console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
