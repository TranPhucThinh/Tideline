<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		computeCycleLedger,
		prevCycle,
		nextCycle,
		todayKey,
		type CycleBound
	} from '$lib/cycle';
	import { formatMoney, formatSignedMoney } from '$lib/money';
	import { createLimitLookups } from '$lib/settings';
	import type { LimitSetting } from '$lib/types';
	import PageHeader from '$lib/PageHeader.svelte';
	import CycleSwitcher from '$lib/CycleSwitcher.svelte';
	import DotChart from '$lib/DotChart.svelte';

	let { data } = $props();

	const lookups = $derived(createLimitLookups((data.limitSettings as LimitSetting[] | undefined) ?? []));
	const dayStartForDate = $derived(lookups.dayStartForDate);
	const defaultLimitForDate = $derived(lookups.defaultLimitForDate);
	const bound: CycleBound = $derived(data.bound);
	const isCurrent = $derived(data.isCurrent);

	const rows = $derived.by(() => {
		const spentByDate: Record<string, number> = {};
		for (const e of data.cycleExpenses) {
			spentByDate[e.date] = (spentByDate[e.date] ?? 0) + e.amount;
		}
		const incomeByDate: Record<string, number> = {};
		for (const inc of data.cycleIncomes ?? []) {
			incomeByDate[inc.date] = (incomeByDate[inc.date] ?? 0) + inc.amount;
		}
		return computeCycleLedger(bound, defaultLimitForDate, spentByDate, incomeByDate, lookups.startDate);
	});

	// Layout tự invalidate khi sang ngày mới nên dùng `data.today`; fallback cho
	// trường hợp thiếu data.
	const today = $derived((data as { today?: string }).today ?? todayKey());
	// Ẩn ngày trước khi user bắt đầu dùng app (trừ ngày có khoản cũ được nhập bù).
	const startDate = $derived(lookups.startDate);
	const visibleRows = $derived(
		rows.filter((r) => (!isCurrent || r.date <= today) && (!startDate || r.date >= startDate || r.spent > 0 || r.income > 0))
	);

	// ---- Summary metrics ----
	const summary = $derived.by(() => {
		const rs = visibleRows;
		const totalSpent = rs.reduce((s, r) => s + r.spent, 0);
		const totalIncome = rs.reduce((s, r) => s + r.income, 0);
		const endBalance = rs.length ? rs[rs.length - 1].balance : 0;
		const nDays = rs.length;
		const avgSpend = nDays ? totalSpent / nDays : 0;
		const daysOver = rs.filter((r) => r.balance < 0).length;
		const daysSurplus = rs.filter((r) => r.balance > 0).length;

		let maxSpentDay: { cycleDay: number; value: number } | null = null;
		let minSpentDay: { cycleDay: number; value: number } | null = null;
		// Hôm nay chưa hết ngày nên không tính vào "chi ít nhất" (trừ khi vòng mới có hôm nay).
		const finished = isCurrent && rs.length > 1 ? rs.filter((r) => r.date < today) : rs;
		for (const r of rs) {
			if (!maxSpentDay || r.spent > maxSpentDay.value) maxSpentDay = { cycleDay: r.cycleDay, value: r.spent };
		}
		for (const r of finished) {
			if (!minSpentDay || r.spent < minSpentDay.value) minSpentDay = { cycleDay: r.cycleDay, value: r.spent };
		}
		const daysLeft = isCurrent ? rows.filter((r) => r.date > today).length : 0;
		const saved = endBalance >= 0 ? endBalance : 0;
		const deficit = endBalance < 0 ? -endBalance : 0;

		return {
			totalSpent,
			totalIncome,
			endBalance,
			nDays,
			avgSpend,
			daysOver,
			daysSurplus,
			maxSpentDay,
			minSpentDay,
			daysLeft,
			saved,
			deficit
		};
	});

	function fmt(s: string, withYear = false): string {
		const [y, m, d] = s.split('-').map(Number);
		return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
	}
	const cycleLabel = $derived(`${fmt(bound.start)} – ${fmt(bound.end, true)}`);
	function weekday(cycleDay: number | undefined): string {
		const row = cycleDay ? rows[cycleDay - 1] : undefined;
		if (!row) return '';
		const [y, m, d] = row.date.split('-').map(Number);
		const text = new Date(y, m - 1, d).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' });
		return text.charAt(0).toUpperCase() + text.slice(1);
	}

	// Ngày chưa tới (vòng hiện tại) và ngày trước khi bắt đầu dùng app để trống trên biểu đồ.
	const chartDays = $derived(
		rows.map((r) => ({ date: r.date, value: (!isCurrent || r.date <= today) && (!startDate || r.date >= startDate) ? r.spent : null }))
	);
	let chartSelected = $state<string | null>(null);

	function goCycle(delta: number) {
		const target = delta < 0 ? prevCycle(bound, dayStartForDate) : nextCycle(bound, dayStartForDate);
		goto(`/stats?start=${target.start}`, {
			replaceState: false,
			invalidateAll: true
		});
	}

</script>

<svelte:head>
	<title>Thống kê — chi tiêu</title>
</svelte:head>

<div class="grid gap-4 lg:gap-5">
	<PageHeader title="Thống kê" context={isCurrent ? `Vòng hiện tại · tính đến ${fmt(today, true)}` : 'Vòng đã qua'}>
		<CycleSwitcher label={cycleLabel} onprev={() => goCycle(-1)} onnext={() => goCycle(1)} nextDisabled={isCurrent} />
	</PageHeader>

	{#if visibleRows.length === 0}
		<p class="rounded-panel border border-dashed border-input-line/50 bg-white/50 px-4 py-6 text-center text-sm text-muted">
			Vòng này chưa có dữ liệu.
		</p>
	{:else}
		<div class="grid gap-4 lg:gap-5 xl:grid-cols-2">
			<section class="ui-card flex p-2.5" aria-labelledby="end-balance-title">
				<div class="flex flex-1 flex-col justify-center rounded-[1.25rem] bg-yellow px-5 py-7 text-center">
					<p id="end-balance-title" class="font-display text-lg font-semibold">{isCurrent ? 'Số dư đến hôm nay' : 'Số dư cuối kỳ'}</p>
					<p class="mt-1.5 text-[0.8125rem] text-ink/70">Sau {summary.nDays} ngày{isCurrent ? (summary.daysLeft ? ` · còn ${summary.daysLeft} ngày` : ' · hôm nay là ngày cuối') : ' của vòng'}</p>
					<p class="money mt-3 text-[clamp(2.25rem,11vw,3rem)] leading-[1.05] font-bold [overflow-wrap:anywhere] lg:text-[clamp(2.5rem,4.4vw,3.5rem)] {summary.endBalance < 0 ? 'text-deficit' : ''}">
						{formatSignedMoney(summary.endBalance).replace(' đ', '').replace('-', '−')}<small class="ml-1 text-[0.6em] font-semibold">đ</small>
					</p>
					<p class="mt-2.5 font-display font-semibold {summary.deficit > 0 ? 'text-deficit' : 'text-surplus'}">
						{#if isCurrent}{summary.deficit > 0 ? `Đang thiếu ${formatMoney(summary.deficit)}` : `Đang dư ${formatMoney(summary.saved)}`}
						{:else}{summary.deficit > 0 ? `Còn thiếu ${formatMoney(summary.deficit)}` : `Tiết kiệm ${formatMoney(summary.saved)} so với hạn mức`}{/if}
					</p>
				</div>
			</section>

			<div class="grid grid-cols-2 gap-3" role="group" aria-label="Chỉ số của vòng">
				{@render Metric({ label: 'Tổng chi', value: formatMoney(summary.totalSpent), tone: 'out' })}
				{@render Metric({ label: 'Tổng thu', value: summary.totalIncome > 0 ? `+${formatMoney(summary.totalIncome)}` : formatMoney(0), tone: 'in' })}
				{@render Metric({ label: 'Trung bình / ngày', value: formatMoney(summary.avgSpend), tone: 'avg' })}
				{@render Metric({ label: 'Ngày vượt hạn mức', value: `${summary.daysOver}/${summary.nDays} ngày`, tone: summary.daysOver > 0 ? 'over' : 'none' })}
			</div>
		</div>

		<DotChart days={chartDays} selected={chartSelected} onselect={(d) => (chartSelected = d)} />

		<section class="ui-card p-4 lg:p-6" aria-labelledby="peaks-title">
			<div class="flex items-baseline justify-between gap-4">
				<h2 id="peaks-title" class="section-title">Cao điểm</h2>
				<span class="text-sm text-muted">{summary.daysSurplus}/{summary.nDays} ngày tiết kiệm</span>
			</div>
			<ul class="mt-4 grid gap-3 xl:grid-cols-2">
				{@render Peak({ day: summary.maxSpentDay?.cycleDay, label: 'Ngày chi nhiều nhất', value: formatMoney(summary.maxSpentDay?.value ?? 0), tone: 'text-deficit' })}
				{@render Peak({ day: summary.minSpentDay?.cycleDay, label: 'Ngày chi ít nhất', value: formatMoney(summary.minSpentDay?.value ?? 0), tone: 'text-surplus' })}
			</ul>
		</section>
	{/if}
</div>

{#snippet Metric(opts: { label: string; value: string; tone: 'out' | 'in' | 'avg' | 'over' | 'none' })}
	{@const { label, value, tone } = opts}
	<div class="ui-card flex min-h-28 min-w-0 flex-col justify-between gap-3 p-3.5 sm:min-h-0 sm:flex-row sm:items-center sm:justify-start lg:gap-3.5 lg:p-4.5">
		<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full lg:h-11 lg:w-11 {tone === 'out' ? 'bg-deficit-bg text-deficit' : tone === 'in' ? 'bg-surplus-bg text-surplus' : tone === 'avg' ? 'bg-canvas' : tone === 'over' ? 'bg-deficit-bg text-deficit' : 'bg-canvas'}" aria-hidden="true">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
				{#if tone === 'out'}<path d="M7 17 17 7M8 7h9v9" />{:else if tone === 'in'}<path d="M17 7 7 17M16 17H7V8" />{:else if tone === 'avg'}<path d="M4 18h16" /><path d="M4 12c2.5-4 5-4 8 0s5.5 4 8 0" />{:else}<circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5h.01" />{/if}
			</svg>
		</span>
		<div class="min-w-0">
			<span class="block text-sm text-muted">{label}</span>
			<span class="money block text-lg font-semibold [overflow-wrap:anywhere] lg:text-[1.375rem] {tone === 'in' ? 'text-surplus' : tone === 'over' ? 'text-deficit' : ''}">{value}</span>
		</div>
	</div>
{/snippet}

{#snippet Peak(opts: { day: number | undefined; label: string; value: string; tone: string })}
	{@const { day, label, value, tone } = opts}
	<li class="flex min-w-0 items-center gap-3.5 rounded-control bg-canvas px-4 py-3.5">
		<span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white font-display font-bold" aria-label="Ngày thứ {day} của vòng">N{day}</span>
		<div class="min-w-0 flex-1">
			<span class="block text-sm text-muted">{label}</span>
			<span class="font-medium">{weekday(day)}</span>
		</div>
		<span class="money text-lg font-semibold whitespace-nowrap {tone}">{value}</span>
	</li>
{/snippet}
