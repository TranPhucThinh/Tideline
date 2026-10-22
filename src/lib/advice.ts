/**
 * Gợi ý chi tiêu cho phần còn lại của vòng.
 *
 * Ý tưởng: số dư hôm nay là phần tiền còn lại sau khi đã chi hôm nay. Từ mai đến
 * hết vòng, mỗi ngày vẫn có thêm `default_limit` mới. Nếu chia đều tổng khả năng
 * chi (số dư hiện tại + tổng default_limit các ngày còn lại) cho số ngày còn lại,
 * ta được mức chi/ngày để vừa về 0 vào ngày cuối vòng.
 *
 * Hệ quả trực tiếp:
 *  - số dư hiện tại > 0  -> gợi ý CAO HƠN mục tiêu/ngày;
 *  - số dư hiện tại < 0  -> gợi ý THẤP HƠN mục tiêu/ngày;
 *  - số dư hiện tại = 0  -> gợi ý đúng bằng mục tiêu/ngày.
 *
 * "Mục tiêu/ngày" là trung bình `default_limit` của các ngày còn lại (thường
 * chính là hạn mức mặc định user đặt). Công thức không tính hôm nay vì phần còn
 * lại của hôm nay đã nằm trong số dư hiện tại; nhờ vậy dấu của chênh lệch luôn
 * khớp với dấu của số dư.
 *
 * Lưu ý: đây là gợi ý cho chi tiêu thường ngày, KHÔNG bao gồm khoản phải trả
 * (`/payables`) vì module đó độc lập với ledger thu chi.
 */

import type { CycleLedgerRow } from './cycle.ts';

export type SpendingAdviceStatus =
	| 'surplus' // còn dư -> gợi ý cao hơn mục tiêu
	| 'deficit' // đang âm -> gợi ý thấp hơn mục tiêu
	| 'on-target' // vừa đúng mục tiêu
	| 'last-day' // hôm nay là ngày cuối vòng, không còn "ngày mai"
	| 'over-budget'; // kể cả không chi thêm vẫn âm vào cuối vòng

export interface SpendingAdvice {
	/** Số ngày còn lại SAU hôm nay (không tính hôm nay). */
	days: number;
	/** Số dư của hôm nay (đã gồm chi/thu hôm nay). */
	balance: number;
	/** Mục tiêu/ngày: trung bình default_limit của các ngày còn lại. */
	target: number;
	/** Gợi ý chi/ngày, đã làm tròn xuống và không âm. */
	suggested: number;
	/** suggested - target (dương: được chi nhiều hơn; âm: phải chi ít hơn). */
	delta: number;
	/** Tổng khả năng chi từ giờ đến hết vòng nếu không chi thêm. */
	capacity: number;
	/** Số dư cuối vòng nếu chi đúng `suggested` mỗi ngày còn lại (>= 0). */
	endBalance: number;
	/** Nếu capacity < 0: số tiền còn thiếu dù không chi thêm. */
	shortfall: number;
	status: SpendingAdviceStatus;
}

/**
 * Tính gợi ý từ ledger của vòng hiện tại (đã tính đủ các ngày, kể cả tương lai).
 * Trả `null` nếu `today` không nằm trong ledger (dữ liệu chưa sẵn sàng).
 */
export function computeSpendingAdvice(
	rows: CycleLedgerRow[],
	today: string,
	defaultLimitForDate: (date: string) => number
): SpendingAdvice | null {
	const index = rows.findIndex((row) => row.date === today);
	if (index === -1) return null;

	const balance = rows[index].balance;
	const futureRows = rows.slice(index + 1);

	if (futureRows.length === 0) {
		// Ngày cuối vòng: không còn "ngày mai" để chia đều.
		return {
			days: 0,
			balance,
			target: defaultLimitForDate(today),
			suggested: Math.max(0, Math.floor(balance)),
			delta: 0,
			capacity: balance,
			endBalance: balance,
			shortfall: Math.max(0, -balance),
			status: 'last-day'
		};
	}

	const futureLimitTotal = futureRows.reduce(
		(sum, row) => sum + defaultLimitForDate(row.date),
		0
	);
	const target = futureLimitTotal / futureRows.length;
	const capacity = balance + futureLimitTotal;
	const suggested = Math.max(0, Math.floor(capacity / futureRows.length));
	const delta = suggested - target;
	const endBalance = capacity - suggested * futureRows.length;
	const shortfall = Math.max(0, -capacity);

	let status: SpendingAdviceStatus;
	if (capacity < 0) status = 'over-budget';
	else if (delta > 0) status = 'surplus';
	else if (delta < 0) status = 'deficit';
	else status = 'on-target';

	return {
		days: futureRows.length,
		balance,
		target,
		suggested,
		delta,
		capacity,
		endBalance,
		shortfall,
		status
	};
}
