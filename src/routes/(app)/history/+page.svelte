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
	import TransactionRow from '$lib/TransactionRow.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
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
		return computeCycleLedger(bound, defaultLimitForDate, spentByDate, incomeByDate);
	});

	// Nếu là vòng hiện tại, chỉ hiển thị tới ngày hôm nay. Layout tự invalidate khi
	// sang ngày mới nên dùng `data.today`; fallback cho trường hợp thiếu data.
	const today = $derived((data as { today?: string }).today ?? todayKey());
	const visibleRows = $derived(isCurrent ? rows.filter((r) => r.date <= today) : rows);
	// Ngày mới nhất lên đầu.
	const days = $derived([...visibleRows].reverse());

	type Entry = {
		id: string;
		type: 'income' | 'expense';
		note: string | null;
		amount: number;
		created_at: string;
	};
	type Source = Omit<Entry, 'type'> & { date: string };

	// Các khoản thu/chi theo ngày, mới nhất trước.
	const entriesByDate = $derived.by(() => {
		const map: Record<string, Entry[]> = {};
		const add = (type: Entry['type'], e: Source) =>
			(map[e.date] ??= []).push({ id: e.id, type, note: e.note, amount: e.amount, created_at: e.created_at });
		for (const e of data.cycleExpenses) add('expense', e);
		for (const inc of data.cycleIncomes ?? []) add('income', inc);
		for (const list of Object.values(map)) list.sort((a, b) => b.created_at.localeCompare(a.created_at));
		return map;
	});

	const totalSpent = $derived(visibleRows.reduce((s, r) => s + r.spent, 0));
	const totalIncome = $derived(visibleRows.reduce((s, r) => s + r.income, 0));

	function goCycle(delta: number) {
		const target = delta < 0 ? prevCycle(bound, dayStartForDate) : nextCycle(bound, dayStartForDate);
		goto(`/history?start=${target.start}`, {
			replaceState: false,
			invalidateAll: true
		});
	}

	function fmt(s: string): string {
		const [y, m, d] = s.split('-').map(Number);
		return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
	}

	function timeLabel(createdAt: string): string {
		const d = new Date(createdAt);
		return Number.isNaN(d.getTime())
			? ''
			: d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
	}

	const header = $derived.by(() => {
		return isCurrent ? `${fmt(bound.start)} – hôm nay` : `${fmt(bound.start)} – ${fmt(bound.end)}`;
	});
</script>

<svelte:head>
	<title>Lịch sử — chi tiêu</title>
</svelte:head>

<div class="space-y-5 md:space-y-6">
	<div>
		<h1 class="page-title">Lịch sử</h1>
		<p class="page-context mt-1">Các khoản thu chi của từng vòng.</p>
	</div>

	<!-- Chuyển vòng -->
	<div class="flex items-center justify-between gap-3">
		<Button
			variant="ghost"
			size="icon"
			aria-label="Vòng trước"
			onclick={() => goCycle(-1)}
			class="shrink-0 rounded-pill bg-white shadow-soft hover:bg-canvas"
		>
			<ChevronLeft size={20} aria-hidden="true" />
		</Button>
		<div class="min-w-0 text-center">
			<p class="font-display font-semibold">{header}</p>
			<p class="text-sm text-muted">{isCurrent ? 'Vòng hiện tại' : 'Vòng đã qua'}</p>
		</div>
		<Button
			variant="ghost"
			size="icon"
			aria-label="Vòng sau"
			onclick={() => goCycle(1)}
			disabled={isCurrent}
			class="shrink-0 rounded-pill bg-white shadow-soft hover:enabled:bg-canvas"
		>
			<ChevronRight size={20} aria-hidden="true" />
		</Button>
	</div>

	<Card.Root class="grid grid-cols-2 gap-4">
		<div class="min-w-0">
			<p class="text-sm text-muted">Đã chi</p>
			<p class="money mt-1 text-xl font-semibold break-words">{formatMoney(totalSpent)}</p>
		</div>
		<div class="min-w-0">
			<p class="text-sm text-muted">Đã thu</p>
			<p class="money mt-1 text-xl font-semibold break-words text-surplus">+{formatMoney(totalIncome)}</p>
		</div>
	</Card.Root>

	<!-- Từng ngày: số dư của ngày và các khoản thu/chi -->
	<section aria-label="Lịch sử chi tiêu">
		{#if days.length === 0}
			<p class="rounded-panel bg-white/60 px-4 py-6 text-center text-sm text-muted">
				Vòng này chưa có dữ liệu.
			</p>
		{:else}
			<ol class="space-y-5">
				{#each days as day (day.date)}
					{@const entries = entriesByDate[day.date] ?? []}
					<li>
						<div class="flex flex-wrap items-baseline justify-between gap-x-3 px-1">
							<h2 class="section-title">{fmt(day.date).slice(0, 5)}</h2>
							<p class="text-sm">
								<span class="text-muted">Số dư</span>
								<span
									class="money font-semibold {day.balance > 0
										? 'text-surplus'
										: day.balance < 0
											? 'text-deficit'
											: 'text-muted'}">{formatSignedMoney(day.balance)}</span
								>
							</p>
						</div>
						<p class="px-1 text-sm text-muted">
							Hạn mức <span class="money">{formatMoney(day.limit)}</span> · Đã chi
							<span class="money">{formatMoney(day.spent)}</span>
						</p>
						{#if entries.length}
							<ul class="mt-2 space-y-2">
								{#each entries as entry (entry.type + entry.id)}
									<li>
										<TransactionRow
											type={entry.type}
											note={entry.note}
											meta={`${entry.type === 'income' ? 'Thu' : 'Chi'} · ${timeLabel(entry.created_at)}`}
											amount={entry.amount}
										/>
									</li>
								{/each}
							</ul>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}
	</section>
</div>
