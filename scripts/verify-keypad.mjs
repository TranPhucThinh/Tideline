// Self-check cho logic bàn phím số (src/lib/keypad.ts).
import { keypadDigit, keypadBackspace, formatAmountDigits, KEYPAD_MAX_DIGITS } from '../src/lib/keypad.ts';
import { parseMoneyInput } from '../src/lib/money.ts';

let fail = 0;
const T = (name, cond, got) => {
	if (!cond) fail++;
	console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ` — got ${JSON.stringify(got)}`}`);
};
// '<' = phím xoá lùi
const press = (keys, start = '') =>
	[...keys].reduce((v, k) => (k === '<' ? keypadBackspace(v) : keypadDigit(v, k)), start);

T('thêm chữ số: 1234000 -> 1.234.000', press('1234000') === '1.234.000', press('1234000'));
T('số 0 đầu bị bỏ: 0 0 5 -> 5', press('005') === '5', press('005'));
T('chỉ số 0 giữ nguyên', press('0') === '0', press('0'));
T('xoá lùi: 1.234.000 -> 123.400', keypadBackspace('1.234.000') === '123.400', keypadBackspace('1.234.000'));
T('xoá lùi đến rỗng', press('12<<') === '', press('12<<'));
T('xoá lùi trên rỗng vẫn rỗng', keypadBackspace('') === '', keypadBackspace(''));
const max = press('9'.repeat(KEYPAD_MAX_DIGITS + 3));
T(`giới hạn ${KEYPAD_MAX_DIGITS} chữ số`, max.replace(/\./g, '').length === KEYPAD_MAX_DIGITS, max);
T('đủ giới hạn vẫn xoá lùi được', keypadBackspace(max).replace(/\./g, '').length === KEYPAD_MAX_DIGITS - 1, keypadBackspace(max));
T('bỏ qua phím không phải chữ số', keypadDigit('12', 'a') === '12', keypadDigit('12', 'a'));
T('nối tiếp giá trị gõ từ bàn phím vật lý', keypadDigit('1.234', '5') === '12.345', keypadDigit('1.234', '5'));
T('cùng định dạng với MoneyInput', formatAmountDigits('1234567') === '1.234.567', formatAmountDigits('1234567'));
T('parseMoneyInput đọc đúng kết quả', parseMoneyInput(press('250000')) === 250000, parseMoneyInput(press('250000')));

if (fail) {
	console.error(`${fail} keypad check(s) failed`);
	process.exit(1);
}
