<script lang="ts">
	import { untrack } from 'svelte';
	import { createClient } from '$lib/supabaseClient';
	import { todayKey } from '$lib/ledger';
	import { cycleOf, computeCycleLedger, shiftDays, type CycleBound } from '$lib/cycle';
	import { createLimitLookups } from '$lib/settings';
	import type { LimitSetting } from '$lib/types';
	import { formatMoney, parseMoneyInput, pressAmountKey } from '$lib/money';
	import { recentNotes } from '$lib/notes';
	import { computeSpendingAdvice } from '$lib/advice';
	import DotChart from '$lib/DotChart.svelte';
	import CycleSwitcher from '$lib/CycleSwitcher.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import { friendlyError } from '$lib/errors';
	import { APP_TIMEZONE } from '$lib/date';
	import { onMount, tick } from 'svelte';
	import { fly, slide } from 'svelte/transition';
	import { flip } from 'svelte/animate';
	import { cubicIn, expoOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import Spinner from '$lib/Spinner.svelte';
	import ConfirmDialog from '$lib/ConfirmDialog.svelte';
	import MoneyInput from '$lib/MoneyInput.svelte';
	import type { SpendingReminder } from '$lib/payables/domain';

	let { data } = $props();

	const supabase = createClient();

	type EntryType = 'expense' | 'income';

	type ExpenseItem = {
		id: string;
		user_id: string;
		amount: number;
		note: string | null;
		date: string;
		created_at: string;
	};

	// Tra cứu cài đặt theo TỪNG NGÀY từ lịch sử limit_settings (non-retroactive).
	const lookups = $derived(createLimitLookups((data.limitSettings as LimitSetting[] | undefined) ?? []));
	const dayStartForDate = $derived(lookups.dayStartForDate);
	const defaultLimitForDate = $derived(lookups.defaultLimitForDate);
	// Ngày bắt đầu dùng app: không cho ghi/xem trước ngày này (khoản cũ đã nhập bù vẫn được tính).
	const startDate = $derived(lookups.startDate ?? undefined);

	// Toàn bộ chi tiêu + khoản thu của user (đến hôm nay) — nguồn sự thật duy nhất để tính ledger.
	// Khởi tạo bằng snapshot SSR, sau đó đồng bộ lại khi server invalidate (vd sang ngày mới).
	let cycleExpenses = $state<ExpenseItem[]>(untrack(() => data.cycleExpenses));
	let cycleIncomes = $state<ExpenseItem[]>(untrack(() => data.cycleIncomes ?? []));
	$effect(() => {
		cycleExpenses = data.cycleExpenses;
		cycleIncomes = data.cycleIncomes ?? [];
	});

	// Form state — "type" phân khoản chi (expense) vs khoản thu (income).
	let entryType = $state<EntryType>('expense');
	// Chữ số của số tiền đang nhập qua numpad (không có dấu chấm).
	let amountDigits = $state('');
	let noteInput = $state('');
	const noteChips = $derived(recentNotes(entryType === 'expense' ? cycleExpenses : cycleIncomes));
	let dateInput = $state(todayKey());
	let submitting = $state(false);
	let formError = $state('');

	// Payables paid from spending money: shown as reminder chips until an expense marks them paid.
	// Raw state keeps object identity, which the chip selection compares by.
	let payablesDue = $state.raw<{ count: number; spending: SpendingReminder[] }>({ count: 0, spending: [] });
	$effect(() => {
		let stale = false;
		Promise.resolve(data.payablesDue).then((d) => !stale && d && (payablesDue = d));
		return () => (stale = true);
	});
	let reminder = $state.raw<SpendingReminder | null>(null);
	const reminderChips = $derived(entryType === 'expense' ? payablesDue.spending.filter((r) => r.due <= dateInput) : []);
	const activeReminder = $derived(reminder && reminderChips.includes(reminder) ? reminder : null);
	// The expense is saved but the payable is not marked yet: retry only the mark, never the insert.
	let pendingPay = $state.raw<{ reminder: SpendingReminder; paidOn: string; amount: number } | null>(null);

	function pickReminder(r: SpendingReminder) {
		if (activeReminder === r) {
			reminder = null;
			amountDigits = '';
			noteInput = '';
			return;
		}
		reminder = r;
		amountDigits = String(r.amount);
		noteInput = r.name;
	}

	async function markPaid(pay: { reminder: SpendingReminder; paidOn: string; amount: number }): Promise<boolean> {
		const { item_id, sequence, name } = pay.reminder;
		try {
			const response = await fetch('/payables/manage', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'pay', payload: { id: item_id, sequence, paid_on: pay.paidOn, amount: pay.amount } })
			});
			if (!response.ok) throw new Error();
			pendingPay = null;
			payablesDue = { ...payablesDue, count: Math.max(0, payablesDue.count - 1) };
			return true;
		} catch {
			pendingPay = pay;
			formError = `Đã ghi khoản chi nhưng chưa đánh dấu “${name}” đã trả.`;
			return false;
		}
	}

	async function retryPay() {
		if (!pendingPay) return;
		submitting = true;
		formError = '';
		if (await markPaid(pendingPay)) closeSheet();
		submitting = false;
	}

	// Layout tự invalidate khi sang ngày mới, nên `data.today` là nguồn đúng cho
	// "hôm nay" thay vì tính một lần lúc component mount.
	const today = $derived((data as { today?: string }).today ?? todayKey());

	// Vòng hiện tại + tính ledger cả vòng (một lần) mỗi khi dữ liệu/cài đặt/ngày đổi.
	// Dùng `cycleOf(today, ...)` thay vì `currentCycle(...)` để `bound` thực sự phụ
	// thuộc vào `today`; nếu không, qua ngày mới (nhất là mốc đổi vòng) bound sẽ đứng yên.
	const bound = $derived(cycleOf(today, dayStartForDate));
	const rows = $derived.by(() => {
		const spentByDate: Record<string, number> = {};
		for (const e of cycleExpenses) {
			spentByDate[e.date] = (spentByDate[e.date] ?? 0) + e.amount;
		}
		const incomeByDate: Record<string, number> = {};
		for (const inc of cycleIncomes) {
			incomeByDate[inc.date] = (incomeByDate[inc.date] ?? 0) + inc.amount;
		}
		return computeCycleLedger(bound, defaultLimitForDate, spentByDate, incomeByDate, startDate);
	});

	// Nếu người dùng đang để ngày mặc định (hôm nay) mà ngày đổi, cập nhật luôn
	// ngày đang chọn; nếu họ đã chọn ngày khác thì giữ nguyên lựa chọn đó.
	let lastToday = $state(untrack(() => today));
	$effect(() => {
		if (today !== lastToday) {
			if (dateInput === lastToday) dateInput = today;
			lastToday = today;
		}
	});

	const todayRow = $derived(rows.find((r) => r.date === today) ?? null);
	const balance = $derived(todayRow?.balance ?? 0);
	const limitToday = $derived(todayRow?.limit ?? defaultLimitForDate(today));
	const spentToday = $derived(todayRow?.spent ?? 0);
	const incomeToday = $derived(todayRow?.income ?? 0);
	const isSurplus = $derived(balance >= 0);

	// ---- Motion: the "ghi khoản" moment ----
	// Only the row just added (or being deleted) animates, so switching days never replays the list.
	let arrivedId = $state<string | null>(null);
	let leavingId = $state<string | null>(null);
	let arrivedTimer: ReturnType<typeof setTimeout> | undefined;
	function markArrived(id: string) {
		arrivedId = id;
		clearTimeout(arrivedTimer);
		arrivedTimer = setTimeout(() => (arrivedId = null), 1600);
	}
	function rowIn(node: Element, { id }: { id: string }) {
		if (id !== arrivedId) return { duration: 0 };
		if (prefersReducedMotion.current) return { duration: 160, css: (t: number) => `opacity:${t}` };
		const s = slide(node, { duration: 260, easing: expoOut });
		return { ...s, css: (t: number, u: number) => `${s.css?.(t, u) ?? ''};opacity:${t}` };
	}
	function rowOut(node: Element, { id }: { id: string }) {
		if (id !== leavingId) return { duration: 0 };
		if (prefersReducedMotion.current) return { duration: 120, css: (t: number) => `opacity:${t}` };
		const s = slide(node, { duration: 200, easing: cubicIn });
		return { ...s, css: (t: number, u: number) => `${s.css?.(t, u) ?? ''};opacity:${t}` };
	}
	// Hero figure: the old balance lifts away while the new one settles in.
	const heroIn = (node: Element) => fly(node, { y: prefersReducedMotion.current ? 0 : 14, duration: 320, easing: expoOut });
	const heroOut = (node: Element) => fly(node, { y: prefersReducedMotion.current ? 0 : -14, duration: 160, easing: cubicIn });

	// Gợi ý chi/ngày cho phần còn lại của vòng (từ mai), dựa trên số dư hiện tại
	// và hạn mức mặc định của các ngày còn lại. Xem `$lib/advice.ts`.
	const advice = $derived(computeSpendingAdvice(rows, today, defaultLimitForDate));
	const adviceBadge = $derived.by(() => {
		if (!advice) return { label: 'Chưa đủ dữ liệu', className: 'bg-canvas text-muted' };
		switch (advice.status) {
			case 'surplus':
				return { label: 'Đang dư', className: 'bg-surplus-bg text-surplus' };
			case 'deficit':
				return { label: 'Đang âm', className: 'bg-deficit-bg text-deficit' };
			case 'over-budget':
				return { label: 'Vượt khả năng', className: 'bg-deficit-bg text-deficit' };
			case 'last-day':
				return { label: 'Ngày cuối vòng', className: 'bg-canvas text-muted' };
			default:
				return { label: 'Ngang mục tiêu', className: 'bg-canvas text-muted' };
		}
	});

	// Nhãn vòng, ví dụ "Vòng 21/07 – 20/08"
	const boundLabel = $derived.by(() => formatRange(bound));

	function formatRange(b: CycleBound): string {
		const { start, end } = b;
		const lbl = (s: string) => {
			const [y, m, d] = s.split('-').map(Number);
			return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
		};
		return `${lbl(start)} – ${lbl(end)}`;
	}

	// Chi tiêu theo ngày đang chọn (mới nhất lên đầu); cả khoản chi và thu đều hiển thị.
	const selectedExpenses = $derived(
		cycleExpenses
			.filter((e) => e.date === dateInput)
			.sort((a, b) => a.created_at.localeCompare(b.created_at))
			.reverse()
	);
	const selectedIncomes = $derived(
		cycleIncomes
			.filter((inc) => inc.date === dateInput)
			.sort((a, b) => a.created_at.localeCompare(b.created_at))
			.reverse()
	);
	// Nhãn ngày cho phần danh sách
	const selectedDateLabel = $derived.by(() => {
		const d = new Date(dateInput.length === 10 ? dateInput + 'T00:00:00' : dateInput);
		if (Number.isNaN(d.getTime())) return dateInput === today ? 'hôm nay' : dateInput;
		return d.toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' });
	});

	async function addEntry(e: SubmitEvent) {
		e.preventDefault();
		formError = '';
		const userId = data.user?.id;
		if (!userId) {
			formError = 'Phiên đăng nhập không hợp lệ.';
			return;
		}
		// Không cho nhập ngày trong tương lai
		if (dateInput > today) {
			formError = 'Không thể nhập khoản cho ngày trong tương lai.';
			return;
		}
		const amount = Number(amountDigits) || null;
		if (amount === null) {
			formError = 'Nhập số tiền hợp lệ (số dương).';
			return;
		}
		submitting = true;
		const pay = activeReminder ? { reminder: activeReminder, paidOn: dateInput, amount } : null;
		try {
			const table = entryType === 'expense' ? 'expenses' : 'incomes';
			const { data: inserted, error } = await supabase
				.from(table)
				.insert({
					user_id: userId,
					amount,
					note: noteInput.trim() ? noteInput.trim() : null,
					date: dateInput
				})
				.select('id, user_id, amount, note, date, created_at');

			if (error) {
				formError = friendlyError(error, `lưu khoản ${entryType === 'expense' ? 'chi' : 'thu'}`);
				return;
			}
			const row = inserted?.[0];
			if (row) {
				// Cập update danh sách để ledger/hiển thị phản ánh ngày đã chọn
				markArrived(row.id);
				if (entryType === 'expense') {
					cycleExpenses = [...cycleExpenses, row as ExpenseItem];
				} else {
					cycleIncomes = [...cycleIncomes, row as ExpenseItem];
				}
				amountDigits = '';
				noteInput = '';
				reminder = null;
				if (pay) {
					payablesDue = { ...payablesDue, spending: payablesDue.spending.filter((r) => r !== pay.reminder) };
					if (!(await markPaid(pay))) return;
				}
				closeSheet();
			}
		} catch (err) {
			formError = friendlyError(err, `lưu khoản ${entryType === 'expense' ? 'chi' : 'thu'}`);
		} finally {
			submitting = false;
		}
	}

	let deletingId = $state<string | null>(null);
	let savingId = $state<string | null>(null);

	// --- Xoá: dùng hộp thoại xác nhận (cả chi và thu đều qua confirmTarget) ---
	let confirmTarget = $state<{ type: EntryType; item: ExpenseItem } | null>(null);

	function requestRemove(type: EntryType, item: ExpenseItem) {
		confirmTarget = { type, item };
	}

	async function removeEntry() {
		const target = confirmTarget;
		if (!target || deletingId) return;
		const id = target.item.id;
		deletingId = id;
		const table = target.type === 'expense' ? 'expenses' : 'incomes';
		const { error } = await supabase.from(table).delete().eq('id', id);
		if (!error) {
			leavingId = id;
			if (target.type === 'expense') {
				cycleExpenses = cycleExpenses.filter((e) => e.id !== id);
			} else {
				cycleIncomes = cycleIncomes.filter((inc) => inc.id !== id);
			}
			confirmTarget = null;
		}
		deletingId = null;
	}

	// --- Sửa khoản chi/thu (amount + note, giữ nguyên ngày) ---
	let editingTarget = $state<{ type: EntryType; id: string } | null>(null);
	let editAmount = $state('');
	let editNote = $state('');
	let editError = $state('');

	function editingType(): EntryType | null {
		return editingTarget?.type ?? null;
	}
	function fromTarget(type: EntryType): ExpenseItem[] {
		return type === 'expense' ? cycleExpenses : cycleIncomes;
	}
	function replaceTarget(type: EntryType, item: ExpenseItem) {
		if (type === 'expense') {
			cycleExpenses = cycleExpenses.map((e) => (e.id === item.id ? item : e));
		} else {
			cycleIncomes = cycleIncomes.map((inc) => (inc.id === item.id ? item : inc));
		}
	}

	function startEdit(type: EntryType, item: ExpenseItem) {
		editingTarget = { type, id: item.id };
		editAmount = String(item.amount);
		editNote = item.note ?? '';
		editError = '';
	}

	function cancelEdit() {
		editingTarget = null;
		editAmount = '';
		editNote = '';
		editError = '';
	}

	async function saveEdit(type: EntryType, current: ExpenseItem) {
		editError = '';
		const amount = parseMoneyInput(editAmount);
		if (amount === null) {
			editError = 'Nhập số tiền hợp lệ (số dương).';
			return;
		}
		savingId = current.id;
		const table = type === 'expense' ? 'expenses' : 'incomes';
		const { error } = await supabase
			.from(table)
			.update({ amount, note: editNote.trim() ? editNote.trim() : null })
			.eq('id', current.id);
		if (error) {
			editError = friendlyError(error, 'sửa khoản');
		} else {
			replaceTarget(
				type,
				{ ...current, amount, note: editNote.trim() ? editNote.trim() : null }
			);
			cancelEdit();
		}
		savingId = null;
	}

	// ---- Tiêu đề: lời chào theo giờ của múi giờ nghiệp vụ ----
	const greeting = $derived.by(() => {
		void today; // tính lại khi layout invalidate (sang ngày mới)
		const hour = Number(
			new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: APP_TIMEZONE }).format(new Date())
		);
		if (hour < 11) return 'Chào buổi sáng!';
		if (hour < 13) return 'Chào buổi trưa!';
		if (hour < 18) return 'Chào buổi chiều!';
		return 'Chào buổi tối!';
	});

	function longDate(key: string): string {
		const [y, m, d] = key.split('-').map(Number);
		const text = new Date(y, m - 1, d).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
		return text.charAt(0).toUpperCase() + text.slice(1);
	}

	// Phần dư/thiếu mang sang từ hôm qua (ngày đầu vòng không có).
	const carry = $derived(todayRow && todayRow.cycleDay > 1 && today !== startDate ? limitToday - defaultLimitForDate(today) : null);
	const heroNote = $derived.by(() => {
		if (!isSurplus) return { text: `Vượt ${formatMoney(-balance)} so với hạn mức hôm nay`, bad: true };
		if (today === startDate) return { text: 'Ngày đầu tiên bạn dùng Tideline', bad: false };
		if (carry === null) return { text: 'Ngày đầu vòng chi tiêu', bad: false };
		if (carry > 0) return { text: `+${formatMoney(carry)} mang sang từ hôm qua`, bad: false };
		if (carry < 0) return { text: `Trừ ${formatMoney(-carry)} thiếu từ hôm qua`, bad: true };
		return { text: 'Hôm qua chi vừa đúng hạn mức', bad: false };
	});

	// ---- Biểu đồ chấm: chi tiêu từng ngày của vòng, bấm cột để chọn ngày ----
	const chartDays = $derived(
		rows.map((r) => ({ date: r.date, value: r.date <= today && (!startDate || r.date >= startDate) ? r.spent : null }))
	);

	// Danh sách khoản phía trên đổi chiều cao theo ngày: cuộn bù để biểu đồ đứng yên dưới con trỏ.
	let chartEl: HTMLElement | undefined = $state();
	async function pickChartDay(date: string) {
		const top = chartEl?.getBoundingClientRect().top ?? 0;
		dateInput = date;
		await tick();
		if (chartEl) window.scrollBy({ top: chartEl.getBoundingClientRect().top - top, behavior: 'instant' });
	}

	// ---- Panel nhập khoản ----
	const selectedRow = $derived(rows.find((r) => r.date === dateInput) ?? null);
	const amountValue = $derived(Number(amountDigits) || 0);
	const afterEntry = $derived(
		selectedRow ? selectedRow.balance + (entryType === 'expense' ? -amountValue : amountValue) : null
	);
	const dayWord = $derived(dateInput === today ? 'hôm nay' : 'ngày này');

	// Cột phải trên desktop; bottom sheet trên mobile (mở bằng nút Chi/Thu).
	let isDesktop = $state(true);
	let sheetOpen = $state(false);
	let sheetOpener: HTMLElement | null = null;
	let panelEl: HTMLFormElement | undefined = $state();
	const panelHidden = $derived(!isDesktop && !sheetOpen);

	onMount(() => {
		const mq = window.matchMedia('(min-width: 64rem)');
		const sync = () => {
			isDesktop = mq.matches;
			if (isDesktop) sheetOpen = false;
		};
		sync();
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});

	async function openEntry(type: EntryType, opener: HTMLElement) {
		entryType = type;
		if (!isDesktop) {
			sheetOpener = opener;
			sheetOpen = true;
			await tick();
		}
		panelEl?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
	}

	function closeSheet() {
		if (!sheetOpen) return;
		sheetOpen = false;
		sheetOpener?.focus();
	}

	function openDatePicker(e: MouseEvent & { currentTarget: HTMLInputElement }) {
		try {
			e.currentTarget.showPicker();
		} catch {
			e.currentTarget.focus();
		}
	}

	// Gõ phím số / Backspace / Enter khi không đứng trong ô nhập nào.
	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && sheetOpen) {
			closeSheet();
			return;
		}
		if (panelHidden || e.metaKey || e.ctrlKey || e.altKey || confirmTarget || editingTarget) return;
		if (document.querySelector('[aria-modal="true"]:not(#entry-panel)')) return;
		const target = e.target as HTMLElement;
		if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
		if (/^\d$/.test(e.key)) {
			amountDigits = pressAmountKey(amountDigits, e.key);
			e.preventDefault();
		} else if (e.key === 'Backspace') {
			amountDigits = pressAmountKey(amountDigits, 'back');
			e.preventDefault();
		} else if (e.key === 'Enter' && target === document.body && amountValue > 0) {
			panelEl?.requestSubmit();
		}
	}
</script>

<svelte:head>
	<title>Hôm nay — chi tiêu & thu</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<div class="grid gap-4 md:grid-cols-2 md:gap-5 lg:mr-[25rem] lg:grid-cols-1 xl:mr-[27.5rem] 2xl:grid-cols-2">
	<div class="col-span-full">
		<PageHeader title={greeting} context={`Vòng ${boundLabel}${todayRow ? ` · ngày\u00a0${todayRow.cycleDay}/${rows.length}` : ''}`} />
	</div>

	<!-- Gợi ý chi tiêu cho phần còn lại của vòng -->
	{#if advice}
		<section class="flex flex-wrap items-start gap-3 rounded-[1.25rem] bg-white/62 p-3 pr-4 text-sm col-span-full md:flex-nowrap md:items-center md:rounded-full md:text-[0.9375rem]" aria-label="Gợi ý chi tiêu" aria-live="polite">
			<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas" aria-hidden="true">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></svg>
			</span>
			<p class="min-w-0 flex-[1_1_calc(100%-3rem)] text-muted md:flex-1">
				{#if advice.days === 0}
					Hôm nay là ngày cuối vòng.
					{#if advice.balance >= 0}Còn lại <strong class="font-semibold text-ink">{formatMoney(advice.balance)}</strong> cho hôm nay.{:else}Đang vượt <strong class="font-semibold text-deficit">{formatMoney(-advice.balance)}</strong> so với hạn mức hôm nay.{/if}
				{:else if advice.status === 'over-budget'}
					Kể cả không chi thêm, cuối vòng vẫn thiếu <strong class="font-semibold text-deficit">{formatMoney(advice.shortfall)}</strong>. Cần bổ sung thu nhập hoặc cắt giảm các khoản khác.
				{:else}
					Chi tối đa <strong class="font-semibold whitespace-nowrap text-ink">{formatMoney(advice.suggested)}/ngày</strong> trong {advice.days} ngày còn lại để hết vòng không bị âm (mục tiêu {formatMoney(advice.target)}). Chưa gồm khoản phải trả.
				{/if}
			</p>
			<span class="ml-12 shrink-0 rounded-full px-2.5 py-1 text-[0.8125rem] font-semibold md:ml-0 {adviceBadge.className}">{adviceBadge.label}</span>
		</section>
	{/if}

	<div class="grid content-start gap-4 lg:gap-5">
		<!-- Card vàng: còn lại hôm nay -->
		<section class="ui-card p-2.5" aria-live="polite" aria-labelledby="hero-label">
			<div class="rounded-[1.25rem] bg-yellow px-5 pt-6 pb-6.5 text-center">
				<p id="hero-label" class="font-display text-lg font-semibold">{isSurplus ? 'Còn lại hôm nay' : 'Đã vượt hạn mức'}</p>
				<p class="mt-1.5 text-[0.8125rem] text-ink/70">{longDate(today)}</p>
				<p class="money mt-3 grid text-[clamp(2.25rem,11vw,3rem)] leading-[1.05] font-bold [overflow-wrap:anywhere] lg:text-[clamp(2.5rem,4.4vw,3.5rem)] {isSurplus ? '' : 'text-deficit'}">
					<span class="sr-only">{isSurplus ? '' : '−'}{formatMoney(Math.abs(balance))}</span>
					{#key balance}
						<span class="[grid-area:1/1]" aria-hidden="true" in:heroIn out:heroOut>{isSurplus ? '' : '−'}{formatMoney(Math.abs(balance)).replace(' đ', '')}<small class="ml-1 text-[0.6em] font-semibold">đ</small></span>
					{/key}
				</p>
				<p class="mt-2.5 font-display font-semibold {heroNote.bad ? 'text-deficit' : 'text-surplus'}">{heroNote.text}</p>
			</div>
			<div class="grid grid-cols-3 pt-4 pb-2">
				<button type="button" onclick={(e) => openEntry('expense', e.currentTarget)} class="action-btn">
					<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 14.5 14.5 9.5M10 9.5h4.5V14" /></svg>
					Chi
				</button>
				<button type="button" onclick={(e) => openEntry('income', e.currentTarget)} class="action-btn border-l border-line">
					<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M14.5 9.5 9.5 14.5M14 14.5H9.5V10" /></svg>
					Thu
				</button>
				<a href="/payables" class="action-btn border-l border-line">
					<span class="relative">
						<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="16" rx="3" /><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" /></svg>
						{#if payablesDue.count}<span aria-hidden="true" class="absolute -top-1.5 left-[1.125rem] min-w-5 rounded-full bg-deficit px-1.5 text-center text-xs leading-5 font-semibold text-white">{payablesDue.count > 9 ? '9+' : payablesDue.count}</span>{/if}
					</span>
					Phải trả
					{#if payablesDue.count}<span class="sr-only">, {payablesDue.count} khoản quá hạn hoặc đến hạn hôm nay</span>{/if}
				</a>
			</div>
		</section>

		<!-- 3 card số của hôm nay -->
		<div class="grid grid-cols-3 gap-3" role="group" aria-label="Tóm tắt hôm nay">
			{@render StatCard({ label: 'Hạn mức', value: limitToday, tone: 'limit' })}
			{@render StatCard({ label: 'Đã chi', value: spentToday, tone: 'out' })}
			{@render StatCard({ label: 'Đã thu', value: incomeToday, tone: 'in' })}
		</div>
	</div>

	<!-- Danh sách khoản chi & thu cho ngày đang chọn -->
	<section class="min-w-0" aria-labelledby="entries-title">
		<div class="mb-3.5 flex items-baseline justify-between gap-4">
			<h2 id="entries-title" class="section-title">Khoản trong ngày</h2>
			<a href="/history" class="text-[0.9375rem] text-muted hover:text-ink hover:underline">Xem tất cả</a>
		</div>
		<div class="mb-3.5">
			<CycleSwitcher
				label={selectedDateLabel}
				groupLabel="Chuyển ngày"
				prevLabel="Ngày trước"
				nextLabel="Ngày sau"
				prevDisabled={!!startDate && dateInput <= startDate}
				nextDisabled={dateInput >= today}
				onprev={() => (dateInput = shiftDays(dateInput, -1))}
				onnext={() => (dateInput = shiftDays(dateInput, 1))}
			>
				<input
					type="date"
					value={dateInput}
					min={startDate}
					max={today}
					onchange={(e) => e.currentTarget.value && (dateInput = e.currentTarget.value)}
					onclick={openDatePicker}
					aria-label="Chọn ngày xem khoản"
					class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
				/>
			</CycleSwitcher>
		</div>

		{#if selectedExpenses.length === 0 && selectedIncomes.length === 0}
			<p class="rounded-panel border border-dashed border-input-line/50 bg-white/50 px-4 py-6 text-center text-sm text-muted">
				Ngày này chưa có khoản.
			</p>
		{:else}
			<ul class="grid gap-2.5">
				{#each selectedIncomes as inc (inc.id)}
					{@const isEditing = editingType() === 'income' && editingTarget?.id === inc.id}
					<li class="min-w-0" animate:flip={{ duration: prefersReducedMotion.current ? 0 : 240, easing: expoOut }} in:rowIn={{ id: inc.id }} out:rowOut={{ id: inc.id }}>
						{@render EntryRow({ type: 'income', item: inc, isEditing })}
					</li>
				{/each}
				{#each selectedExpenses as exp (exp.id)}
					{@const isEditing = editingType() === 'expense' && editingTarget?.id === exp.id}
					<li class="min-w-0" animate:flip={{ duration: prefersReducedMotion.current ? 0 : 240, easing: expoOut }} in:rowIn={{ id: exp.id }} out:rowOut={{ id: exp.id }}>
						{@render EntryRow({ type: 'expense', item: exp, isEditing })}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<div class="col-span-full min-w-0" bind:this={chartEl}>
		<DotChart days={chartDays} selected={dateInput} onselect={pickChartDay} />
	</div>
</div>

<!-- Panel nhập khoản: cột phải cố định trên desktop, bottom sheet trên mobile -->
<!-- Backdrop fades with the sheet (no blur: a full-screen filter is costly while the sheet moves). -->
<div
	class="fixed inset-0 z-30 bg-ink/40 transition-opacity lg:hidden {sheetOpen ? 'opacity-100 duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)]' : 'pointer-events-none opacity-0 duration-[160ms] ease-[cubic-bezier(0.4,0,1,1)]'}"
	aria-hidden="true"
	onclick={closeSheet}
></div>
<form
	id="entry-panel"
	bind:this={panelEl}
	onsubmit={addEntry}
	inert={panelHidden}
	role={isDesktop ? undefined : 'dialog'}
	aria-modal={isDesktop ? undefined : true}
	aria-label="Thêm khoản"
	class="entry-panel fixed inset-x-0 bottom-0 z-40 flex max-h-[92dvh] flex-col rounded-t-[1.75rem] bg-white pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgb(20_40_30/18%)] transition-[translate,opacity] md:mx-auto md:max-w-[28rem] lg:inset-y-0 lg:right-0 lg:left-auto lg:z-10 lg:mx-0 lg:max-h-none lg:w-[25rem] lg:max-w-none lg:translate-y-0 lg:rounded-none lg:py-5 lg:shadow-none xl:w-[27.5rem] {sheetOpen ? 'translate-y-0 duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)]' : 'translate-y-[105%] opacity-0 duration-[160ms] ease-[cubic-bezier(0.4,0,1,1)] lg:opacity-100'}"
>
	<!-- *:shrink-0: on short screens the fields scroll instead of squashing their rows. -->
	<div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-5 pb-1 *:shrink-0 lg:px-8 xl:px-10">
		<div class="flex items-center justify-between lg:justify-center">
			<div class="ui-segment grid-cols-2" role="group" aria-label="Loại khoản">
				{#each (['expense', 'income'] as const) as t (t)}
					<button type="button" aria-pressed={entryType === t} onclick={() => (entryType = t)} class="min-w-[5.5rem] lg:min-w-[6.5rem]">
						{t === 'expense' ? 'Chi' : 'Thu'}
					</button>
				{/each}
			</div>
			<button type="button" onclick={closeSheet} aria-label="Đóng" class="flex h-11 w-11 items-center justify-center rounded-full bg-canvas lg:hidden">
				<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
			</button>
		</div>

		<!-- Ngày ghi khoản: input date gốc phủ cả dòng để mở picker của trình duyệt -->
		<div class="date-control relative flex h-[2.375rem] items-center gap-3 rounded-control">
			<span class="flex h-[2.375rem] w-[2.375rem] shrink-0 items-center justify-center rounded-full bg-canvas" aria-hidden="true">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /></svg>
			</span>
			<span class="min-w-0 flex-1 truncate text-[0.9375rem] font-medium">{longDate(dateInput)}</span>
			<span class="text-[0.9375rem] text-muted" aria-hidden="true">Đổi</span>
			<input
				type="date"
				value={dateInput}
				min={startDate}
				max={today}
				onchange={(e) => e.currentTarget.value && (dateInput = e.currentTarget.value)}
				onclick={openDatePicker}
				aria-label="Ngày ghi khoản"
				class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
			/>
		</div>

		<div class="flex flex-col items-center justify-center text-center lg:flex-1">
			<output class="money text-[2.5rem] leading-10 font-bold [overflow-wrap:anywhere] {amountValue ? '' : 'text-muted'}" aria-live="polite" aria-label="Số tiền">
				{formatMoney(amountValue).replace(' đ', '')}<small class="ml-1 text-[0.6em] leading-none font-semibold">đ</small>
			</output>
		</div>

		{#if formError}
			<p role="alert" class="rounded-control bg-deficit-bg px-3 py-2 text-sm text-deficit">
				{formError}
				{#if pendingPay}<button type="button" onclick={retryPay} disabled={submitting} class="ml-1 font-semibold underline underline-offset-2">Thử lại</button>{/if}
			</p>
		{/if}

		<!-- Quick-pick chips come right after the amount so short screens still show them; the balance preview goes last. -->
		{#if reminderChips.length}
			<div class="flex gap-2 overflow-x-auto pr-6 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none]" role="group" aria-label="Khoản phải trả cần ghi">
				{#each reminderChips as r (r.item_id + ':' + r.sequence)}
					<button
						type="button"
						aria-pressed={activeReminder === r}
						onclick={() => pickReminder(r)}
						class="group min-h-9 shrink-0 rounded-full border px-3.5 text-sm whitespace-nowrap {r.due < today ? 'border-deficit' : 'border-warning'} aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
					>{r.name} · {formatMoney(r.amount)} · <span class="font-medium group-aria-pressed:text-white {r.due < today ? 'text-deficit' : 'text-warning'}">{r.due < today ? `quá hạn ${r.due.slice(8)}/${r.due.slice(5, 7)}` : 'hạn hôm nay'}</span></button>
				{/each}
			</div>
		{/if}

		{#if noteChips.length}
			<!-- Fade the right edge so a clipped chip reads as "scroll for more". -->
			<div class="flex gap-2 overflow-x-auto pr-6 pb-1 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none]" role="group" aria-label="Ghi chú hay dùng">
				{#each noteChips as chip (chip)}
					<button
						type="button"
						aria-pressed={noteInput.trim() === chip}
						onclick={() => (noteInput = noteInput.trim() === chip ? '' : chip)}
						class="min-h-9 shrink-0 rounded-full bg-canvas px-3.5 text-sm whitespace-nowrap text-ink hover:bg-canvas-hover aria-pressed:bg-ink aria-pressed:text-white"
					>{chip}</button>
				{/each}
			</div>
		{/if}

		<label class="flex h-12 items-center gap-2.5 rounded-control border border-transparent bg-canvas px-4 focus-within:border-ink focus-within:bg-white">
			<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 text-muted"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12.5h5" /></svg>
			<span class="sr-only">Ghi chú</span>
			<input
				type="text"
				bind:value={noteInput}
				placeholder={entryType === 'expense' ? 'Ghi chú, ví dụ: cà phê sáng' : 'Ghi chú, ví dụ: lương'}
				class="min-w-0 flex-1 bg-transparent text-base outline-none focus-visible:outline-none"
			/>
		</label>

		{#if selectedRow && afterEntry !== null}
			<dl class="grid gap-2 text-[0.9375rem]">
				<div class="flex justify-between gap-4"><dt class="text-muted">Còn lại sau khoản này</dt><dd class="font-medium tabular-nums {afterEntry < 0 ? 'text-deficit' : ''}">{afterEntry < 0 ? '−' : ''}{formatMoney(Math.abs(afterEntry))}</dd></div>
				<div class="flex justify-between gap-4"><dt class="text-muted">Hạn mức {dayWord}</dt><dd class="font-medium tabular-nums">{formatMoney(selectedRow.limit)}</dd></div>
			</dl>
		{/if}
	</div>

	<!-- Numpad + submit stay in thumb reach; only the fields above scroll. -->
	<div class="mx-5 mt-1 grid shrink-0 gap-3 border-t border-line pt-3 lg:mx-8 lg:mt-3 lg:border-0 lg:pt-0 xl:mx-10">
		<div class="grid grid-cols-3 gap-2.5" role="group" aria-label="Bàn phím số">
			{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'] as key (key)}
				<button type="button" onclick={() => (amountDigits = pressAmountKey(amountDigits, key))} class="pad-key {key === '000' ? 'text-lg' : ''}">{key}</button>
			{/each}
			<button type="button" onclick={() => (amountDigits = pressAmountKey(amountDigits, 'back'))} aria-label="Xoá một chữ số" class="pad-key">
				<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h11v14H9l-6-7z" /><path d="m12.5 9.5 5 5M17.5 9.5l-5 5" /></svg>
			</button>
		</div>
		<button type="submit" disabled={submitting || amountValue === 0} class="ui-button ui-button-primary min-h-14 w-full text-[1.0625rem]">
			{#if submitting}
				<Spinner color="white" size={16} />
				Đang lưu…
			{:else if amountValue === 0}
				Nhập số tiền
			{:else}
				{entryType === 'expense' ? 'Thêm khoản chi' : 'Thêm khoản thu'}{activeReminder ? ` · đánh dấu ${activeReminder.name} đã trả` : ''}
			{/if}
		</button>
	</div>
</form>

<!-- Hộp thoại xác nhận xoá -->
<ConfirmDialog
	open={confirmTarget !== null}
	title={confirmTarget?.type === 'income' ? 'Xoá khoản thu?' : 'Xoá khoản chi?'}
	message={confirmTarget
		? `Bạn có chắc muốn xoá khoản ${formatMoney(confirmTarget.item.amount)}${confirmTarget.item.note ? ` “${confirmTarget.item.note}”` : ''}? Thao tác này không thể hoàn tác.`
		: ''}
	confirmLabel="Xoá"
	cancelLabel="Huỷ"
	danger
	busy={deletingId !== null}
	onconfirm={removeEntry}
	oncancel={() => (confirmTarget = null)}
/>

{#snippet StatCard(opts: { label: string; value: number; tone: 'limit' | 'out' | 'in' })}
	{@const { label, value, tone } = opts}
	<div class="ui-card flex min-h-[7.5rem] min-w-0 flex-col justify-between p-3.5 lg:min-h-[9.5rem] lg:p-4">
		<span class="flex h-10 w-10 items-center justify-center rounded-full {tone === 'limit' ? 'bg-canvas' : tone === 'out' ? 'bg-deficit-bg text-deficit' : 'bg-surplus-bg text-surplus'}" aria-hidden="true">
			<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
				{#if tone === 'limit'}<path d="M3.34 19a10 10 0 1 1 17.32 0" /><path d="m12 14 4-4" />{:else if tone === 'out'}<path d="M7 17 17 7M8 7h9v9" />{:else}<path d="M17 7 7 17M16 17H7V8" />{/if}
			</svg>
		</span>
		<div class="@container min-w-0">
			<span class="block text-sm text-muted">{label}</span>
			<span class="money mt-0.5 block text-[clamp(0.8125rem,17cqi,1.125rem)] font-semibold [overflow-wrap:anywhere]">{formatMoney(value).replace(' đ', '')}<small class="ml-0.5 text-[0.6em] font-semibold">đ</small></span>
		</div>
	</div>
{/snippet}

{#snippet EntryRow(opts: { type: EntryType; item: ExpenseItem; isEditing: boolean })}
	{@const { type, item: exp, isEditing } = opts}
	{@const isIncome = type === 'income'}
	{@const typeLabel = isIncome ? 'Thu' : 'Chi'}
	{#if isEditing}
		<!-- Form sửa khoản chi/thu -->
		<div class="ui-card grid gap-3 p-4">
			{#if editError}
				<p role="alert" class="rounded-control bg-deficit-bg px-3 py-2 text-sm text-deficit">{editError}</p>
			{/if}
			<MoneyInput id="edit-amount" label="Số tiền (đ)" value={editAmount} onchange={(v) => (editAmount = v)} compact />
			<div>
				<label for="edit-note" class="text-sm font-medium text-muted">Ghi chú</label>
				<input id="edit-note" type="text" placeholder="Ví dụ: cà phê sáng" bind:value={editNote} class="ui-input mt-1 w-full px-4 py-2 text-base" />
			</div>
			<div class="flex gap-2">
				<button type="button" onclick={() => saveEdit(type, exp)} disabled={savingId === exp.id} class="ui-button ui-button-primary flex-1">
					{#if savingId === exp.id}
						<Spinner color="white" size={16} />
						Đang lưu…
					{:else}
						Lưu
					{/if}
				</button>
				<button type="button" onclick={cancelEdit} disabled={savingId === exp.id} class="ui-button ui-button-secondary">Huỷ</button>
			</div>
		</div>
	{:else}
		<div class="entry-row ui-card {exp.id === arrivedId ? 'entry-arrived' : ''}">
			<span class="entry-icon flex h-10 w-10 items-center justify-center rounded-full lg:h-12 lg:w-12 {isIncome ? 'bg-surplus-bg text-surplus' : 'bg-ink text-white'}" aria-hidden="true">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
					{#if isIncome}<path d="M17 7 7 17M16 17H7V8" />{:else}<path d="M7 17 17 7M8 7h9v9" />{/if}
				</svg>
			</span>
			<div class="entry-body min-w-0">
				<p class="truncate font-medium">{exp.note || (isIncome ? 'Khoản thu' : 'Khoản chi')}</p>
				<p class="text-sm text-muted">{typeLabel}</p>
			</div>
			<p class="entry-amount money text-base font-semibold whitespace-nowrap lg:text-lg {isIncome ? 'text-surplus' : 'text-deficit'}">
				{isIncome ? '+' : '−'}{formatMoney(exp.amount)}
			</p>
			<div class="entry-tools flex items-center gap-1">
				<button type="button" onclick={() => startEdit(type, exp)} aria-label={`Sửa khoản ${typeLabel}${exp.note ? ` ${exp.note}` : ''}`} class="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink">
					<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>
				</button>
				<button
					type="button"
					onclick={() => requestRemove(type, exp)}
					aria-label={`Xoá khoản ${typeLabel}${exp.note ? ` ${exp.note}` : ''}`}
					disabled={deletingId === exp.id}
					class="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-deficit-bg hover:text-deficit"
				>
					{#if deletingId === exp.id}
						<Spinner color="deficit" size={18} />
					{:else}
						<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
					{/if}
				</button>
			</div>
		</div>
	{/if}
{/snippet}

<style>
	.action-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.375rem;
		padding: 0.375rem;
		color: var(--color-muted);
		font-size: 0.9375rem;
		text-decoration: none;
	}
	.action-btn:hover {
		color: var(--color-ink);
	}
	.action-btn svg {
		color: var(--color-ink);
	}

	.pad-key {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 3.25rem;
		border-radius: 1rem;
		background: var(--color-canvas);
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 500;
		transition: background-color 120ms;
	}
	.pad-key:hover {
		background: var(--color-canvas-hover);
	}
	.pad-key:active {
		transform: translateY(1px);
		background: var(--color-canvas-active);
	}

	/* Khoản vừa ghi: nền vàng nhạt rồi tan dần về trắng. */
	.entry-arrived {
		animation: entry-arrive 1.4s cubic-bezier(0.16, 1, 0.3, 1) 120ms both;
	}
	@keyframes entry-arrive {
		from { background-color: color-mix(in srgb, var(--color-yellow) 60%, var(--color-white)); }
		to { background-color: var(--color-white); }
	}

	/* Dòng khoản: mobile xếp số tiền trên nút sửa/xoá; desktop nút hiện khi rê chuột. */
	.entry-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-areas: 'icon body amount' 'icon body tools';
		column-gap: 0.75rem;
		padding: 0.75rem;
	}
	.entry-icon { grid-area: icon; align-self: center; }
	.entry-body { grid-area: body; align-self: center; }
	.entry-amount { grid-area: amount; justify-self: end; }
	.entry-tools { grid-area: tools; justify-self: end; margin-right: -0.5rem; }

	@media (min-width: 64rem) {
		.pad-key { height: 3.5rem; }
		.entry-row {
			position: relative;
			grid-template-areas: 'icon body amount';
			align-items: center;
			column-gap: 0.875rem;
			padding: 0.875rem 1.125rem 0.875rem 0.875rem;
		}
		.entry-tools {
			position: absolute;
			right: 0.75rem;
			top: 50%;
			translate: 0 -50%;
			margin: 0;
			padding-left: 1.5rem;
			background: linear-gradient(90deg, transparent, var(--color-white) 1.5rem);
		}
	}
	/* Short screens: trade key height (still ≥44px) for room to show the quick-pick chips. */
	@media (max-height: 50rem) {
		.pad-key { height: 2.875rem; }
	}
	@media (min-width: 64rem) and (hover: hover) {
		.entry-tools { opacity: 0; transition: opacity 120ms; }
		.entry-row:hover .entry-tools,
		.entry-row:focus-within .entry-tools { opacity: 1; }
	}
	/* Desktop không rê chuột được (tablet ngang): giữ nút luôn hiện ở cột riêng. */
	@media (min-width: 64rem) and (hover: none) {
		.entry-row { grid-template-areas: 'icon body amount' 'icon body tools'; }
		.entry-tools { position: static; translate: none; padding: 0; background: none; justify-self: end; }
	}
</style>
