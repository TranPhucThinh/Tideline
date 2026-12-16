<script lang="ts">
	import type { CycleLedgerRow } from '$lib/cycle';
	import { formatMoney, formatSignedMoney } from '$lib/money';

	let { rows, compactRows = false, label, today }: {
		rows: CycleLedgerRow[];
		compactRows?: boolean;
		label: string;
		/** Ngày được tô nổi bật (hôm nay). */
		today?: string;
	} = $props();

	function compactMoney(amount: number, signed = false): string {
		const sign = amount < 0 ? '−' : signed && amount > 0 ? '+' : '';
		const value = Math.abs(amount);
		if (value >= 1_000_000 && value % 1_000 === 0) {
			return `${sign}${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 3 })}tr`;
		}
		if (value >= 1_000 && value % 1_000 === 0) {
			return `${sign}${(value / 1_000).toLocaleString('vi-VN')}k`;
		}
		return signed ? formatSignedMoney(amount) : formatMoney(amount);
	}
</script>

<div class="ledger-surface" class:compact-rows={compactRows}>
	<table class="ledger-table" aria-label={label}>
		<thead>
			<tr>
				<th scope="col">Ngày</th>
				<th scope="col">Hạn mức</th>
				<th scope="col">Đã chi</th>
				<th scope="col">Thu</th>
				<th scope="col">Số dư</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.date)}
				<tr class:today={row.date === today} aria-current={row.date === today ? 'date' : undefined}>
					<th scope="row"><span class="mobile-label" aria-hidden="true">Ngày </span>{row.day}/{Number(row.date.slice(5, 7))}{#if row.date === today}<span class="today-tag">Hôm nay</span>{/if}</th>
					<td><span class="mobile-label" aria-hidden="true">Hạn mức</span><span class="money text-muted"><span class="full-value">{formatMoney(row.limit)}</span><span class="compact-value" aria-hidden="true" title={formatMoney(row.limit)}>{compactMoney(row.limit)}</span></span></td>
					<td><span class="mobile-label" aria-hidden="true">Đã chi</span><span class="money"><span class="full-value">{formatMoney(row.spent)}</span><span class="compact-value" aria-hidden="true" title={formatMoney(row.spent)}>{compactMoney(row.spent)}</span></span></td>
					<td><span class="mobile-label" aria-hidden="true">Thu</span><span class="money {row.income > 0 ? 'text-surplus' : 'text-muted'}"><span class="full-value">{row.income > 0 ? '+' + formatMoney(row.income) : '—'}</span><span class="compact-value" aria-hidden="true" title={row.income > 0 ? '+' + formatMoney(row.income) : '—'}>{row.income > 0 ? compactMoney(row.income, true) : '—'}</span></span></td>
					<td><span class="mobile-label" aria-hidden="true">Số dư</span><span class="money font-semibold {row.balance > 0 ? 'text-surplus' : row.balance < 0 ? 'text-deficit' : 'text-muted'}"><span class="full-value">{formatSignedMoney(row.balance)}</span><span class="compact-value" aria-hidden="true" title={formatSignedMoney(row.balance)}>{compactMoney(row.balance)}</span></span></td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.ledger-surface {
		padding: 0.5rem;
		border-radius: var(--radius-panel);
		background: var(--color-white);
		box-shadow: var(--shadow-card);
		/* Clip header and final-row backgrounds to the rounded table frame. */
		overflow: hidden;
	}
	tr.today > * { background: var(--color-today-row); }
	tr.today > :first-child { border-radius: 0.875rem 0 0 0.875rem; }
	tr.today > :last-child { border-radius: 0 0.875rem 0.875rem 0; }
	.today-tag {
		margin-left: 0.5rem;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		background: var(--color-ink);
		color: var(--color-white);
		font-size: 0.6875rem;
		font-weight: 600;
		vertical-align: 1px;
	}
	.ledger-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
	/* Keep column headers available to assistive technology in the stacked view. */
	thead {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	tbody { display: block; }
	tbody tr {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		padding: 1.25rem;
		border-bottom: 1px solid var(--color-line);
	}
	tbody tr:last-child { border-bottom: 0; }
	tbody th { grid-column: 1 / -1; text-align: left; font-weight: 600; }
	tbody th .mobile-label { margin-inline-end: 0.375rem; }
	td { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
	.mobile-label { color: var(--color-muted); font-size: 0.875rem; font-weight: 400; }
	.money { overflow-wrap: anywhere; }
	.compact-value { display: none; }
	@media (max-width: 47.999rem) {
		.compact-rows .ledger-table { table-layout: fixed; font-size: 0.75rem; line-height: 1.35; }
		.compact-rows thead {
			position: static;
			width: auto;
			height: auto;
			overflow: visible;
			clip-path: none;
			white-space: normal;
		}
		.compact-rows tbody { display: table-row-group; }
		.compact-rows tbody tr { display: table-row; }
		.compact-rows th, .compact-rows td {
			padding: 0.625rem 0.25rem;
			text-align: right;
			white-space: normal;
			overflow-wrap: anywhere;
			border-bottom: 1px solid var(--color-line);
		}
		.compact-rows tbody tr:last-child > th,
		.compact-rows tbody tr:last-child > td { border-bottom: 0; }
		.compact-rows thead th { color: var(--color-muted); font-weight: 500; }
		.compact-rows th:first-child { width: 3.25rem; padding-left: 0.5rem; text-align: left; }
		.compact-rows .today-tag { display: none; }
		.compact-rows th:last-child, .compact-rows td:last-child { padding-right: 0.5rem; }
		.compact-rows td { display: table-cell; }
		.compact-rows .mobile-label { display: none; }
		.compact-rows .full-value {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
		.compact-rows .compact-value { display: inline; }
	}
	@media (min-width: 48rem) {
		thead {
			position: static;
			width: auto;
			height: auto;
			overflow: visible;
			clip-path: none;
			white-space: normal;
		}
		tbody { display: table-row-group; }
		tbody tr { display: table-row; }
		th, td { padding: 1rem; text-align: right; }
		thead th { color: var(--color-muted); font-size: 0.8125rem; font-weight: 500; border-bottom: 1px solid var(--color-line); }
		th, td { padding: 0.8125rem 1rem; }
		tbody th { font-weight: 500; }
		tbody td { font-family: var(--font-display); font-weight: 500; }
		th:first-child { text-align: left; }
		td { display: table-cell; white-space: nowrap; }
		.mobile-label { display: none; }
	}
</style>
