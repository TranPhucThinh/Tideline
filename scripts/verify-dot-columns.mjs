import { dotColumn } from '../src/lib/dot-columns.ts';

let fail = 0;
const T = (name, cond, got) => {
	if (!cond) fail++;
	console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ` — got ${JSON.stringify(got)}`}`);
};

// Cột dương cao 60px, rộng 6px, bước 6px -> 1 cột x 10 hàng, mọc lên từ đáy.
let dots = dotColumn(50, 40, 100, 6, 6);
T('dương: 10 chấm', dots.length === 10, dots.length);
T('dương: chấm đầu sát đáy', dots[0].y === 97, dots[0]);
T('dương: chấm cuối không vượt đỉnh', dots.at(-1).y >= 40, dots.at(-1));
T('dương: canh giữa theo x', dots.every((d) => d.x === 50), dots);

// Cột âm: đỉnh nằm dưới đáy -> mọc xuống.
dots = dotColumn(50, 130, 100, 6, 6);
T('âm: 5 chấm mọc xuống', dots.length === 5 && dots.every((d) => d.y > 100 && d.y <= 130), dots);

// Cột rộng -> nhiều cột chấm, canh giữa.
dots = dotColumn(100, 88, 100, 20, 6);
T('rộng: 3 cột x 2 hàng', dots.length === 6, dots.length);
T('rộng: đối xứng quanh tâm', dots[0].x + dots[2].x === 200, dots);

// Giá trị rất nhỏ vẫn có 1 chấm; bằng 0 thì không có.
T('nhỏ: vẫn 1 chấm', dotColumn(0, 99, 100, 4, 6).length === 1);
T('bằng 0: không chấm', dotColumn(0, 100, 100, 4, 6).length === 0);

if (fail) {
	console.log(`\n${fail} FAILED`);
	process.exit(1);
}
console.log('\nAll dot-column checks passed');
