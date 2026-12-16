import { friendlyError } from '../src/lib/errors.ts';

let fail = 0;
const T = (name, cond, got) => {
	if (!cond) fail++;
	console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ` — got ${JSON.stringify(got)}`}`);
};
console.error = () => {};

let m = friendlyError(new TypeError('Failed to fetch'), 'lưu khoản chi');
T('mạng: nói mất kết nối', m.startsWith('Mất kết nối nên chưa lưu khoản chi được'), m);
m = friendlyError({ message: 'JWT expired', code: 'PGRST301' });
T('hết phiên: bảo đăng nhập lại', m.includes('đăng nhập lại'), m);
m = friendlyError({ message: 'new row violates row-level security policy', code: '42501' }, 'sửa khoản');
T('quyền: nói không có quyền', m.includes('không có quyền sửa khoản'), m);
m = friendlyError({ message: 'duplicate key value', code: '23505' }, 'lưu hạn mức');
T('khác: không lộ lỗi gốc', m === 'Chưa lưu hạn mức được. Thử lại sau ít phút.', m);
m = friendlyError(undefined);
T('không có lỗi cụ thể: vẫn ra câu', m === 'Chưa lưu được. Thử lại sau ít phút.', m);

console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
