<script lang="ts" module>
	/** Giá trị mỗi chấm: số "đẹp" (1·2·5 × 10ⁿ, tối thiểu 1.000 đ) để cột cao nhất ≤ 20 chấm. */
	export function dotUnit(max: number): number {
		const target = Math.max(max / 20, 1000);
		const pow = 10 ** Math.floor(Math.log10(target));
		for (const m of [1, 2, 5, 10]) if (m * pow >= target) return m * pow;
		return 10 * pow;
	}
</script>

<script lang="ts">
	import { formatMoney } from '$lib/money';

	interface Props {
		/** Mọi ngày của vòng; value = null cho ngày chưa tới hoặc trước khi bắt đầu dùng app. */
		days: { date: string; value: number | null }[];
		selected?: string | null;
		onselect?: (date: string) => void;
		title?: string;
	}

	let { days, selected = null, onselect, title = 'Chi tiêu theo ngày' }: Props = $props();

	const STEP = 9;
	const SUB = 3;
	const R = 2.6;

	const max = $derived(Math.max(0, ...days.map((d) => d.value ?? 0)));
	const unit = $derived(dotUnit(max));
	const maxRows = $derived(Math.max(1, Math.ceil(max / unit)));
	const width = $derived(days.length * SUB * STEP);
	const height = $derived(maxRows * STEP);
	const rowsOf = (v: number | null) => (v === null ? 0 : Math.max(1, Math.round(v / unit)));

	const lastWithData = $derived([...days].reverse().find((d) => d.value !== null)?.date ?? null);
	const active = $derived(selected ?? lastWithData);
	let hovered = $state<string | null>(null);
	const shown = $derived(days.find((d) => d.date === (hovered ?? active)) ?? null);
	const shownIndex = $derived(shown ? days.indexOf(shown) : -1);

	// Cột con hai bên lấy trung bình với ngày kề để tạo dáng sóng.
	const columns = $derived(
		days.map((d, i) => {
			const r = rowsOf(d.value);
			if (d.value === null) return [1, 1, 1];
			const prev = rowsOf(days[i - 1]?.value ?? d.value);
			const next = rowsOf(days[i + 1]?.value ?? d.value);
			return [Math.round((r + prev) / 2) || 1, r, Math.round((r + next) / 2) || 1];
		})
	);

	let plotWidth = $state(0);
	let tipWidth = $state(0);
	const tipLeft = $derived.by(() => {
		if (shownIndex < 0 || !plotWidth) return 0;
		const x = ((shownIndex * SUB + 1.5) * STEP * plotWidth) / width;
		const half = tipWidth / 2;
		return Math.min(plotWidth - half, Math.max(half, x));
	});

	function parse(date: string): Date {
		const [y, m, d] = date.split('-').map(Number);
		return new Date(y, m - 1, d);
	}
	const short = (date: string) => parse(date).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
	const long = (date: string) =>
		parse(date).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });
</script>

<section class="ui-card px-4 pt-5 pb-3.5 lg:px-6 lg:pt-6 lg:pb-4" aria-label={title}>
	<div class="flex items-baseline justify-between gap-4">
		<h2 class="section-title">{title}</h2>
		<span class="text-sm text-muted">Mỗi chấm ≈ {formatMoney(unit)}</span>
	</div>

	<div class="relative mt-[5.5rem]" bind:clientWidth={plotWidth}>
		{#if shown && shown.value !== null}
			<div
				class="pointer-events-none absolute bottom-full mb-3.5 -translate-x-1/2 rounded-control bg-yellow px-3.5 py-2 whitespace-nowrap transition-[left] duration-150"
				style:left="{tipLeft}px"
				bind:offsetWidth={tipWidth}
				aria-live="polite"
			>
				<strong class="money block text-lg font-semibold">{formatMoney(shown.value)}</strong>
				<span class="text-[0.8125rem]">Đã chi · {long(shown.date)}</span>
			</div>
		{/if}

		<svg viewBox="0 0 {width} {height}" class="block h-auto w-full overflow-visible" aria-hidden="true">
			{#each days as day, i (day.date)}
				{@const isActive = day.date === shown?.date}
				{#each columns[i] as rows, s (s)}
					{#each { length: rows } as _, k (k)}
						<circle
							cx={(i * SUB + s) * STEP + STEP / 2}
							cy={height - k * STEP - STEP / 2}
							r={R}
							fill={isActive ? 'var(--color-yellow-strong)' : day.value === null ? '#dfe5e3' : '#6b7270'}
						/>
					{/each}
				{/each}
				{#if isActive && day.value !== null}
					<circle
						cx={(i * SUB + 1) * STEP + STEP / 2}
						cy={height - rowsOf(day.value) * STEP - STEP / 2}
						r="6"
						fill="#fff"
						stroke="var(--color-yellow-strong)"
						stroke-width="3.5"
					/>
				{/if}
			{/each}
		</svg>

		<!-- Mỗi cột là một nút: chọn bằng chuột, chạm hoặc bàn phím. -->
		<div class="absolute inset-0 flex" role="group" aria-label="Chọn ngày trên biểu đồ" onmouseleave={() => (hovered = null)}>
			{#each days as day (day.date)}
				<button
					type="button"
					class="h-full min-h-0 min-w-0 flex-1 rounded-none focus-visible:outline-offset-0"
					disabled={day.value === null || !onselect}
					aria-pressed={day.date === active}
					aria-label="{long(day.date)}: {day.value === null ? 'chưa có dữ liệu' : formatMoney(day.value)}"
					onclick={() => onselect?.(day.date)}
					onmouseenter={() => day.value !== null && (hovered = day.date)}
					onfocus={() => (hovered = day.date)}
					onblur={() => (hovered = null)}
				></button>
			{/each}
		</div>
	</div>

	{#if days.length}
		<div class="mt-2.5 flex justify-between text-[0.8125rem] text-muted" aria-hidden="true">
			<span>{short(days[0].date)}</span>
			<span>{short(days[Math.floor(days.length / 2)].date)}</span>
			<span>{short(days[days.length - 1].date)}</span>
		</div>
	{/if}
</section>

<style>
	/* Nút chọn ngày trong suốt, không dùng kiểu disabled chung (mờ đi). */
	button:disabled {
		opacity: 1;
		cursor: default;
	}
</style>
