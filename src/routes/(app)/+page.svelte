<script lang="ts">
	import { untrack } from 'svelte';
	import { createClient } from '$lib/supabaseClient';
	import { todayKey } from '$lib/ledger';
	import { cycleOf, computeCycleLedger, type CycleBound } from '$lib/cycle';
	import { createLimitLookups } from '$lib/settings';
	import type { LimitSetting } from '$lib/types';
	import { formatMoney, parseMoneyInput } from '$lib/money';
	import { computeSpendingAdvice } from '$lib/advice';
	import DateField from '$lib/DateField.svelte';
	import Spinner from '$lib/Spinner.svelte';
	import ConfirmDialog from '$lib/ConfirmDialog.svelte';
	import MoneyInput from '$lib/MoneyInput.svelte';
	import AmountKeypad from '$lib/AmountKeypad.svelte';
	import { formatSignedMoney } from '$lib/money';
	import TransactionRow from '$lib/TransactionRow.svelte';
	import ReceiptText from '@lucide/svelte/icons/receipt-text';
	import { Alert } from '$lib/components/ui/alert';
	import { Badge, type BadgeVariant } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ArrowDownLeft from '@lucide/svelte/icons/arrow-down-left';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Target from '@lucide/svelte/icons/target';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';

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
	let amountInput = $state('');
	let noteInput = $state('');
	let dateInput = $state(todayKey());
	let submitting = $state(false);
	let formError = $state('');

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
		return computeCycleLedger(bound, defaultLimitForDate, spentByDate, incomeByDate);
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
	// Chênh lệch trong ngày (thu − chi) cho dòng dưới số dư.
	const netToday = $derived(incomeToday - spentToday);

	// Thao tác nhanh: chọn loại khoản rồi đưa người dùng tới form "Thêm khoản".
	function openEntryForm(type: EntryType) {
		entryType = type;
		const amount = document.getElementById('amount');
		const target = amount?.closest('form') ?? amount;
		target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		amount?.focus({ preventScroll: true });
	}

	// Gợi ý chi/ngày cho phần còn lại của vòng (từ mai), dựa trên số dư hiện tại
	// và hạn mức mặc định của các ngày còn lại. Xem `$lib/advice.ts`.
	const advice = $derived(computeSpendingAdvice(rows, today, defaultLimitForDate));
	const adviceBadge = $derived.by((): { label: string; variant: BadgeVariant } => {
		if (!advice) return { label: 'Chưa đủ dữ liệu', variant: 'neutral' };
		switch (advice.status) {
			case 'surplus':
				return { label: 'Đang dư', variant: 'surplus' };
			case 'deficit':
				return { label: 'Đang âm', variant: 'deficit' };
			case 'over-budget':
				return { label: 'Vượt khả năng', variant: 'deficit' };
			case 'last-day':
				return { label: 'Ngày cuối vòng', variant: 'neutral' };
			default:
				return { label: 'Ngang mục tiêu', variant: 'neutral' };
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

	// Chi tiêu theo ngày đang chọn (mới nhất lên đầu) — koliko cheap/thu đều hiển thị.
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

	// "Số dư sau khoản này": số dư cộng dồn của vòng, nên khoản ở bất kỳ ngày nào
	// trong vòng (đến hôm nay) đều làm số dư hôm nay đổi đúng bằng số tiền đó.
	const entryInCycle = $derived(dateInput >= bound.start && dateInput <= today);
	const balanceAfterEntry = $derived.by(() => {
		const amount = parseMoneyInput(amountInput) ?? 0;
		if (!entryInCycle) return balance;
		return entryType === 'expense' ? balance - amount : balance + amount;
	});
	// Giờ tạo khoản (HH:mm) cho dòng phụ của hàng giao dịch.
	function timeLabel(createdAt: string): string {
		const d = new Date(createdAt);
		return Number.isNaN(d.getTime())
			? ''
			: d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
	}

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
		const amount = parseMoneyInput(amountInput);
		if (amount === null) {
			formError = 'Nhập số tiền hợp lệ (số dương).';
			return;
		}
		submitting = true;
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
				formError = error.message;
				return;
			}
			const row = inserted?.[0];
			if (row) {
				// Cập update danh sách để ledger/hiển thị phản ánh ngày đã chọn
				if (entryType === 'expense') {
					cycleExpenses = [...cycleExpenses, row as ExpenseItem];
				} else {
					cycleIncomes = [...cycleIncomes, row as ExpenseItem];
				}
				amountInput = '';
				noteInput = '';
			}
		} catch (err) {
			formError = err instanceof Error ? err.message : 'Không thể lưu khoản chi.';
		} finally {
			submitting = false;
		}
	}

	let deletingId = $state<string | null>(null);
	let savingId = $state<string | null>(null);

	// --- Xoá: dùng hộp diálogo xác nhận (chiraz chi và thu đều qua confirmTarget) ---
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
			editError = error.message;
		} else {
			replaceTarget(
				type,
				{ ...current, amount, note: editNote.trim() ? editNote.trim() : null }
			);
			cancelEdit();
		}
		savingId = null;
	}
</script>

<svelte:head>
	<title>Hôm nay — chi tiêu & thu</title>
</svelte:head>

<div class="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-start">

<!-- Hero: card số dư + thao tác nhanh + 3 ô chỉ số -->
<div class="grid min-w-0 gap-4 md:col-start-1 md:row-start-1">
	<Card.Root class="p-2 md:p-2">
		<div class="rounded-[1.125rem] bg-lemon px-5 py-6 text-center" aria-live="polite">
			<p class="text-sm font-semibold">Vòng {boundLabel}</p>
			<p class="mt-1 text-sm font-medium {isSurplus ? 'text-ink' : 'text-deficit'}">
				{isSurplus ? 'Còn lại hôm nay' : 'Đã vượt hạn mức'}
			</p>
			<p
				class="money mt-2 text-[clamp(2.25rem,10vw,3rem)] font-semibold leading-[1.1] tracking-[-0.03em] [overflow-wrap:anywhere] {isSurplus ? 'text-ink' : 'text-deficit'}"
			>
				{formatMoney(Math.abs(balance))}
			</p>
			<p class="money mt-2 text-sm font-semibold {netToday > 0 ? 'text-surplus' : netToday < 0 ? 'text-deficit' : 'text-muted'}">
				{netToday > 0 ? '+' : netToday < 0 ? '−' : ''}{formatMoney(Math.abs(netToday))}
				<span class="font-sans font-medium">hôm nay</span>
			</p>
		</div>

		<div class="grid grid-cols-3 pt-2" role="group" aria-label="Thao tác nhanh">
			<button type="button" class="quick-action" onclick={() => openEntryForm('expense')}>
				<ArrowUpRight size={20} aria-hidden="true" />
				Thêm chi
			</button>
			<button type="button" class="quick-action" onclick={() => openEntryForm('income')}>
				<ArrowDownLeft size={20} aria-hidden="true" />
				Thêm thu
			</button>
			<a href="/payables" class="quick-action">
				<CalendarClock size={20} aria-hidden="true" />
				Phải trả
			</a>
		</div>
	</Card.Root>

	<ul class="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Chỉ số hôm nay">
		<li class="stat-tile">
			<span class="stat-icon bg-canvas"><Target size={18} aria-hidden="true" /></span>
			<span class="stat-label">Hạn mức</span>
			<span class="stat-value money">{formatMoney(limitToday)}</span>
		</li>
		<li class="stat-tile">
			<span class="stat-icon bg-deficit-bg text-deficit"><ArrowUpRight size={18} aria-hidden="true" /></span>
			<span class="stat-label">Đã chi</span>
			<span class="stat-value money">{formatMoney(spentToday)}</span>
		</li>
		<li class="stat-tile">
			<span class="stat-icon bg-surplus-bg text-surplus"><ArrowDownLeft size={18} aria-hidden="true" /></span>
			<span class="stat-label">Thu hôm nay</span>
			<span class="stat-value money {incomeToday > 0 ? 'text-surplus' : ''}">{incomeToday > 0 ? '+' : ''}{formatMoney(incomeToday)}</span>
		</li>
	</ul>
</div>

<!-- Gợi ý chi tiêu cho phần còn lại của vòng -->
{#if advice}
	<Card.Root
		class="md:col-start-1 md:row-start-2"
		role="region"
		aria-labelledby="advice-title"
		aria-live="polite"
	>
		<div class="flex flex-wrap items-start justify-between gap-3">
			<span class="stat-icon bg-lemon"><Lightbulb size={18} aria-hidden="true" /></span>
			<div class="min-w-0 flex-1">
				<h2 id="advice-title" class="section-title">Gợi ý chi tiêu</h2>
				<p class="mt-1 text-sm text-muted">
					{#if advice.days > 0}
						{advice.days} ngày còn lại (từ mai) · mục tiêu {formatMoney(advice.target)}/ngày
					{:else}
						Kế hoạch cho phần còn lại của vòng
					{/if}
				</p>
			</div>
			<Badge variant={adviceBadge.variant}>
				{adviceBadge.label}
			</Badge>
		</div>

		{#if advice.days === 0}
			<p class="mt-4 text-sm leading-relaxed {advice.balance < 0 ? 'text-deficit' : 'text-muted'}">
				Hôm nay là ngày cuối vòng.
				{#if advice.balance >= 0}
					Còn lại {formatMoney(advice.balance)} cho hôm nay.
				{:else}
					Đang vượt {formatMoney(-advice.balance)} so với hạn mức hôm nay.
				{/if}
			</p>
		{:else if advice.status === 'over-budget'}
			<p class="money mt-4 text-[clamp(1.75rem,6vw,2.25rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-deficit">
				0 đ<span class="text-base font-medium">/ngày</span>
			</p>
			<p class="mt-2 text-sm leading-relaxed text-deficit">
				Kể cả không chi thêm, cuối vòng vẫn thiếu {formatMoney(advice.shortfall)}. Cần bổ sung thu nhập hoặc cắt giảm các khoản khác.
			</p>
		{:else}
			<p class="money mt-4 text-[clamp(1.75rem,6vw,2.25rem)] font-semibold leading-[1.15] tracking-[-0.025em] {advice.status === 'deficit' ? 'text-deficit' : 'text-surplus'}">
				{formatMoney(advice.suggested)}<span class="text-base font-medium">/ngày</span>
			</p>
			<p class="mt-2 text-sm font-medium {advice.status === 'deficit' ? 'text-deficit' : advice.status === 'surplus' ? 'text-surplus' : 'text-muted'}">
				{#if advice.delta > 0}
					Cao hơn mục tiêu {formatMoney(advice.delta)}/ngày
				{:else if advice.delta < 0}
					Thấp hơn mục tiêu {formatMoney(-advice.delta)}/ngày
				{:else}
					Ngang mục tiêu
				{/if}
			</p>
			<p class="mt-2 text-sm leading-relaxed text-muted">
				Nếu giữ mức này, cuối vòng còn khoảng {formatMoney(advice.endBalance)}.
				Số dư hiện tại: {formatMoney(advice.balance)}.
			</p>
		{/if}

		<p class="mt-4 rounded-control bg-canvas px-3 py-2 text-xs leading-relaxed text-muted">
			Tính từ số dư hiện tại và hạn mức mặc định của các ngày còn lại; chưa gồm khoản phải trả. Gợi ý được làm tròn xuống để an toàn.
		</p>
	</Card.Root>
{/if}

<!-- Form thêm khoản chi / thu -->
<Card.Root class="md:col-start-2 md:row-span-3 md:row-start-1">
<form onsubmit={addEntry}>
	<h2 class="section-title">Thêm khoản</h2>

	{#if formError}
		<Alert variant="destructive" class="mt-2 rounded-lg px-3 py-2">{formError}</Alert>
	{/if}

	<div class="mt-4 space-y-4">
		<!-- Bộ chọn khoản chi vs khoản thu -->
		<ToggleGroup.Root
			type="single"
			bind:value={() => entryType, (v) => v && (entryType = v as EntryType)}
			aria-label="Loại khoản"
			class="ui-segment grid-cols-2"
		>
			{#each (['expense', 'income'] as const) as t}
				<ToggleGroup.Item value={t}>
					{t === 'expense' ? 'Chi tiêu' : 'Thu'}
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
		<DateField
			label="Ngày"
			value={dateInput}
			max={today}
			onchange={(d) => (dateInput = d)}
		/>
		<div class="text-center">
			<MoneyInput
				id="amount"
				label="Số tiền (đ)"
				value={amountInput}
				onchange={(v) => (amountInput = v)}
				inputClass="money rounded-[var(--radius-panel)] py-3 text-center text-[clamp(2rem,7vw,2.75rem)] leading-tight tracking-[-0.025em]"
			/>
		</div>
		<dl class="space-y-1.5 text-sm">
			<div class="flex flex-wrap items-baseline justify-between gap-x-3">
				<dt class="text-muted">Số dư hiện tại</dt>
				<dd class="money">{formatSignedMoney(balance)}</dd>
			</div>
			<div class="flex flex-wrap items-baseline justify-between gap-x-3">
				<dt class="text-muted">Số dư sau khoản này</dt>
				<dd
					class="money font-semibold {balanceAfterEntry >= 0 ? 'text-surplus' : 'text-deficit'}"
					aria-live="polite"
				>
					{formatSignedMoney(balanceAfterEntry)}
				</dd>
			</div>
			{#if !entryInCycle && dateInput <= today}
				<p class="text-xs text-muted">Ngày đã chọn thuộc vòng trước nên không đổi số dư vòng này.</p>
			{/if}
		</dl>
		<div>
			<Label for="note" class="text-muted">Ghi chú</Label>
			<Input
				id="note"
				type="text"
				placeholder={entryType === 'expense' ? 'Ví dụ: cà phê sáng' : 'Ví dụ: lương'}
				bind:value={noteInput}
				class="mt-1"
			/>
		</div>
		<AmountKeypad
			value={amountInput}
			onchange={(v) => (amountInput = v)}
			controls="amount"
			disabled={submitting}
		/>
		<Button
			type="submit"
			disabled={submitting}
			class="w-full"
		>
			{submitting
				? 'Đang lưu…'
				: entryType === 'expense'
					? 'Thêm khoản chi'
					: 'Thêm khoản thu'}
		</Button>
	</div>
</form>
</Card.Root>

<!-- Danh sách khoản chi & thu cho ngày đang chọn -->
<section class="min-w-0 md:col-start-1 md:row-start-3" aria-labelledby="entries-title">
	<div class="flex items-center justify-between gap-3">
		<h2 id="entries-title" class="section-title min-w-0">Khoản {selectedDateLabel}</h2>
		<a
			href="/history"
			class="inline-flex min-h-11 shrink-0 items-center rounded-pill px-2 text-sm text-muted hover:text-ink"
		>
			Xem tất cả
		</a>
	</div>

	{#if selectedExpenses.length === 0 && selectedIncomes.length === 0}
		<div
			class="mt-3 flex flex-col items-center gap-2 rounded-panel border border-transparent bg-white px-5 py-8 text-center shadow-soft"
		>
			<span class="grid size-11 place-items-center rounded-full bg-canvas text-muted" aria-hidden="true">
				<ReceiptText size={20} />
			</span>
			<p class="font-medium">Ngày này chưa có khoản.</p>
			<p class="text-sm text-muted">Khoản thu và chi bạn thêm sẽ hiện ở đây.</p>
		</div>
	{:else}
		<ul class="mt-3 space-y-2">
			{#each selectedIncomes as inc (inc.id)}
				{@const isEditing = editingType() === 'income' && editingTarget?.id === inc.id}
				{@render EntryRow({ type: 'income', item: inc, isEditing })}
			{/each}
			{#each selectedExpenses as exp (exp.id)}
				{@const isEditing = editingType() === 'expense' && editingTarget?.id === exp.id}
				{@render EntryRow({ type: 'expense', item: exp, isEditing })}
			{/each}
		</ul>
	{/if}
</section>

</div>

<!-- Hộp diálogo xác nhân xoá -->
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

{#snippet EntryRow(opts: { type: EntryType; item: ExpenseItem; isEditing: boolean })}
	{@const { type, item: exp, isEditing } = opts}
	{@const typeLabel = type === 'income' ? 'Thu' : 'Chi'}
	<li>
		{#if isEditing}
		<div class="rounded-panel border border-transparent bg-white p-4 shadow-soft ring-2 ring-ink/20">
			<!-- Form sửa khoản chi/thu -->
			{#if editError}
				<Alert variant="destructive" class="mb-2 rounded-lg px-3 py-2">{editError}</Alert>
			{/if}
			<div>
				<MoneyInput
					id="edit-amount"
					label="Số tiền (đ)"
					value={editAmount}
					onchange={(v) => (editAmount = v)}
					compact
				/>
			</div>
			<div class="mt-2">
				<Label for="edit-note" class="text-muted">Ghi chú</Label>
				<Input
					id="edit-note"
					type="text"
					placeholder="Ví dụ: cà phê sáng"
					bind:value={editNote}
					class="mt-1 px-3 py-2"
				/>
			</div>
			<div class="mt-3 flex gap-2">
				<Button
					onclick={() => saveEdit(type, exp)}
					disabled={savingId === exp.id}
					class="flex-1"
				>
					{#if savingId === exp.id}
						<Spinner color="white" size={16} />
						Đang lưu…
					{:else}
						Lưu
					{/if}
				</Button>
				<Button
					variant="secondary"
					onclick={cancelEdit}
					disabled={savingId === exp.id}
					class="flex-1"
				>
					Huỷ
				</Button>
			</div>
		</div>
		{:else}
			<TransactionRow
				{type}
				note={exp.note}
				meta={`${typeLabel} · ${timeLabel(exp.created_at)}`}
				amount={exp.amount}
				onedit={() => startEdit(type, exp)}
				ondelete={() => requestRemove(type, exp)}
				deleting={deletingId === exp.id}
			/>
		{/if}
	</li>
{/snippet}
