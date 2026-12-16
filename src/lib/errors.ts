/**
 * Đổi lỗi kỹ thuật (Supabase, mạng) thành câu tiếng Việt nói rõ cách xử lý.
 * `action` là việc đang làm, ví dụ "lưu khoản chi". Lỗi gốc vẫn ghi ra console để gỡ lỗi.
 */
export function friendlyError(error: unknown, action = 'lưu'): string {
	console.error(error);
	const e = (error ?? {}) as { message?: unknown; code?: unknown; status?: unknown };
	const message = typeof e.message === 'string' ? e.message.toLowerCase() : '';
	const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
	if (offline || /failed to fetch|fetch failed|network|load failed/.test(message)) {
		return `Mất kết nối nên chưa ${action} được. Kiểm tra mạng rồi thử lại.`;
	}
	if (e.status === 401 || e.code === 'PGRST301' || message.includes('jwt')) {
		return 'Phiên đăng nhập đã hết. Tải lại trang để đăng nhập lại.';
	}
	if (e.code === '42501' || message.includes('row-level security')) {
		return `Tài khoản không có quyền ${action}. Tải lại trang rồi thử lại.`;
	}
	return `Chưa ${action} được. Thử lại sau ít phút.`;
}
