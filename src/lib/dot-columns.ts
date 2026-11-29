/** Vị trí tâm các chấm tròn lấp một cột của biểu đồ chấm. */
export type Dot = { x: number; y: number };

/**
 * Chia một cột (tâm `x`, đỉnh `y`, đáy `base`, rộng `width`, đơn vị px) thành lưới chấm
 * cách đều nhau `pitch` px. Chấm xếp từ đáy ra đỉnh nên giá trị âm (y > base) mọc xuống dưới.
 * Cột có giá trị khác 0 luôn có ít nhất một hàng để không biến mất.
 */
export function dotColumn(x: number, y: number, base: number, width: number, pitch: number): Dot[] {
	const height = Math.abs(base - y);
	if (height < 0.5 || pitch <= 0) return [];
	const dir = y < base ? -1 : 1;
	const cols = Math.max(1, Math.floor(width / pitch));
	const rows = Math.max(1, Math.floor(height / pitch));
	const left = x - ((cols - 1) * pitch) / 2;
	const dots: Dot[] = [];
	for (let r = 0; r < rows; r++) {
		const cy = base + dir * (r + 0.5) * pitch;
		for (let c = 0; c < cols; c++) dots.push({ x: left + c * pitch, y: cy });
	}
	return dots;
}
