<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		computeCycleLedger,
		prevCycle,
		nextCycle,
		todayKey,
		type CycleBound
	} from '$lib/cycle';
	import { formatMoney } from '$lib/money';
	import LedgerTable from '$lib/LedgerTable.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import CycleSwitcher from '$lib/CycleSwitcher.svelte';
	import { createLimitLookups } from '$lib/settings';
	import type { LimitSetting } from '$lib/types';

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

	// Nếu là vòng hiện tại, chỉ hiển thị tới ngày hôm nay. Layout tự invalidate khi
	// sang ngày mới nên dùng `data.today`; fallback cho trường hợp thiếu data.
	const today = $derived((data as { today?: string }).today ?? todayKey());
	// Ẩn ngày trước khi user bắt đầu dùng app (trừ ngày có khoản cũ được nhập bù).
	const startDate = $derived(lookups.startDate);
	const visibleRows = $derived(
		rows.filter((r) => (!isCurrent || r.date <= today) && (!startDate || r.date >= startDate || r.spent > 0 || r.income > 0))
	);

	const totalSpent = $derived(visibleRows.reduce((s, r) => s + r.spent, 0));
	const totalIncome = $derived(visibleRows.reduce((s, r) => s + r.income, 0));

	function goCycle(delta: number) {
		const target = delta < 0 ? prevCycle(bound, dayStartForDate) : nextCycle(bound, dayStartForDate);
		goto(`/history?start=${target.start}`, {
			replaceState: false,
			invalidateAll: true
		});
	}

	function fmt(s: string, withYear = false): string {
		const [y, m, d] = s.split('-').map(Number);
		return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
	}

	const cycleLabel = $derived(`${fmt(bound.start)} – ${fmt(bound.end, true)}`);
	// Mới nhất lên đầu.
	const tableRows = $derived([...visibleRows].reverse());
</script>

<svelte:head>
	<title>Lịch sử — chi tiêu</title>
</svelte:head>

<div class="grid gap-4 lg:gap-5">
	<PageHeader title="Lịch sử" context={isCurrent ? 'Vòng hiện tại · hiển thị đến hôm nay' : 'Vòng đã qua'}>
		<CycleSwitcher label={cycleLabel} onprev={() => goCycle(-1)} onnext={() => goCycle(1)} nextDisabled={isCurrent} />
	</PageHeader>

	<div class="grid grid-cols-2 gap-3 sm:max-w-[31rem]" role="group" aria-label="Tổng của vòng">
		{@render Total({ label: 'Tổng chi', value: formatMoney(totalSpent), tone: 'out' })}
		{@render Total({ label: 'Tổng thu', value: totalIncome > 0 ? `+${formatMoney(totalIncome)}` : formatMoney(0), tone: 'in' })}
	</div>

	{#if visibleRows.length === 0}
		<p class="rounded-panel border border-dashed border-input-line/50 bg-white/50 px-4 py-6 text-center text-sm text-muted">
			Vòng này chưa có dữ liệu.
		</p>
	{:else}
		<LedgerTable rows={tableRows} compactRows label="Lịch sử chi tiêu" {today} />
	{/if}
</div>

{#snippet Total(opts: { label: string; value: string; tone: 'out' | 'in' })}
	{@const { label, value, tone } = opts}
	<div class="ui-card flex min-w-0 items-center gap-2.5 p-3.5 lg:gap-3.5 lg:px-4.5 lg:py-4">
		<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full lg:h-11 lg:w-11 {tone === 'out' ? 'bg-deficit-bg text-deficit' : 'bg-surplus-bg text-surplus'}" aria-hidden="true">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
				{#if tone === 'out'}<path d="M7 17 17 7M8 7h9v9" />{:else}<path d="M17 7 7 17M16 17H7V8" />{/if}
			</svg>
		</span>
		<div class="min-w-0">
			<span class="block text-sm text-muted">{label}</span>
			<span class="money block text-[1.0625rem] font-semibold [overflow-wrap:anywhere] lg:text-xl {tone === 'in' ? 'text-surplus' : ''}">{value}</span>
		</div>
	</div>
{/snippet}
