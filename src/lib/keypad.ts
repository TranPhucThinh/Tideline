/**
 * Logic thuần cho bàn phím số trên màn hình (form "Thêm khoản").
 *
 * Đầu vào/đầu ra là chuỗi đã định dạng giống hệt `MoneyInput` (vd "1.234.000"):
 * chỉ giữ chữ số, bỏ số 0 đứng đầu, chèn dấu chấm phân cách hàng nghìn. Vì vậy
 * bấm phím trên màn hình và gõ bàn phím vật lý cho ra cùng một giá trị.
 */

/** Số chữ số tối đa bàn phím trên màn hình cho phép (đủ cho 999 tỷ). */
export const KEYPAD_MAX_DIGITS = 12;

/** Định dạng như MoneyInput: chỉ chữ số, bỏ số 0 đầu, chấm phân cách nghìn. */
export function formatAmountDigits(raw: string): string {
	const digits = raw.replace(/[^0-9]/g, '').replace(/^(0+)(?=\d)/, '');
	return digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
}

/** Thêm một chữ số vào cuối; bỏ qua nếu đã đủ `max` chữ số. */
export function keypadDigit(value: string, digit: string, max = KEYPAD_MAX_DIGITS): string {
	const current = formatAmountDigits(value);
	if (!/^[0-9]$/.test(digit)) return current;
	const digits = current.replace(/\./g, '');
	if (digits.length >= max) return current;
	return formatAmountDigits(digits + digit);
}

/** Xoá chữ số cuối cùng. */
export function keypadBackspace(value: string): string {
	const digits = formatAmountDigits(value).replace(/\./g, '');
	return formatAmountDigits(digits.slice(0, -1));
}
