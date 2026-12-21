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

	/** Tallest the dot area may get, in px; dots stay round, rows just sit closer. */
	const MAX_HEIGHT = 168;

	const max = $derived(Math.max(0, ...days.map((d) => d.value ?? 0)));
	const unit = $derived(dotUnit(max));
	const maxRows = $derived(Math.max(1, Math.ceil(max / unit)));
	// Ngày không chi: 0 chấm (vẽ vạch nền); có chi thì ít nhất 1 chấm để khoản nhỏ không biến mất.
	const rowsOf = (v: number | null) => (!v ? 0 : Math.max(1, Math.round(v / unit)));

	// Geometry in real px. Narrow plots draw one column per day (wave sub-columns would be ~3px dots).
	let plotWidth = $state(0);
	const sub = $derived(days.length && plotWidth / (days.length * 3) < 6 ? 1 : 3);
	const stepX = $derived(days.length ? plotWidth / (days.length * sub) : 0);
	const stepY = $derived(Math.min(stepX, MAX_HEIGHT / maxRows));
	const radius = $derived(Math.min(stepX, stepY) * 0.29);
	const height = $derived(maxRows * stepY);

	const lastWithData = $derived([...days].reverse().find((d) => d.value !== null)?.date ?? null);
	const active = $derived(selected ?? lastWithData);
	let hovered = $state<string | null>(null);
	const shown = $derived(days.find((d) => d.date === (hovered ?? active)) ?? null);
	const shownIndex = $derived(shown ? days.indexOf(shown) : -1);

	// Cột con hai bên lấy trung bình với ngày kề để tạo dáng sóng.
	const columns = $derived(
		days.map((d, i) => {
			const r = rowsOf(d.value);
			if (sub === 1) return [d.value === null ? 1 : r];
			if (d.value === null) return [1, 1, 1];
			if (r === 0) return [0, 0, 0];
			const prev = rowsOf(days[i - 1]?.value ?? d.value);
			const next = rowsOf(days[i + 1]?.value ?? d.value);
			return [Math.round((r + prev) / 2) || 1, r, Math.round((r + next) / 2) || 1];
		})
	);

	let tipWidth = $state(0);
	const tipLeft = $derived.by(() => {
		if (shownIndex < 0 || !plotWidth) return 0;
		const x = (shownIndex * sub + sub / 2) * stepX;
		const half = tipWidth / 2;
		return Math.min(plotWidth - half, Math.max(half, x));
	});
	// Tooltip sits just above the selected column, raised over any taller column it would cover.
	const tipBottom = $derived.by(() => {
		if (shownIndex < 0 || !stepX) return 0;
		const dayWidth = sub * stepX;
		const from = Math.max(0, Math.floor((tipLeft - tipWidth / 2) / dayWidth));
		const to = Math.min(days.length - 1, Math.floor((tipLeft + tipWidth / 2) / dayWidth));
		let rows = 0;
		for (let i = from; i <= to; i++) rows = Math.max(rows, rowsOf(days[i].value));
		return (rows + 1) * stepY + 6;
	});

	// Drag across the plot to pick a day (touch: horizontal drag; vertical still scrolls the page).
	// Only previews until release: selecting can resize content above and move the plot under the pointer.
	let scrubbing = $state(false);
	let dragged = false;
	function previewAt(e: PointerEvent) {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const i = Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * days.length)));
		const day = days[i];
		if (!day || day.value === null || day.date === hovered) return;
		dragged = hovered !== null;
		hovered = day.date;
	}
	function endScrub() {
		if (!scrubbing) return;
		scrubbing = false;
		hovered = null;
	}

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

	<div class="relative mt-[5.25rem]" bind:clientWidth={plotWidth}>
		{#if shown && shown.value !== null}
			<div
				class="pointer-events-none absolute bottom-0 left-0 rounded-control bg-yellow px-3.5 py-2 whitespace-nowrap {scrubbing ? '' : 'transition-[translate] duration-150 ease-out'}"
				style:translate="calc({tipLeft}px - 50%) {-tipBottom}px"
				bind:offsetWidth={tipWidth}
				aria-live="polite"
			>
				<strong class="money block text-lg font-semibold">{formatMoney(shown.value)}</strong>
				<span class="text-[0.8125rem]">Đã chi · {long(shown.date)}</span>
			</div>
		{/if}

		<svg width={plotWidth} {height} viewBox="0 0 {plotWidth} {height}" class="block w-full overflow-visible" aria-hidden="true">
			{#each days as day, i (day.date)}
				{@const isActive = day.date === shown?.date}
				{#each columns[i] as rows, s (s)}
					{#each { length: rows } as _, k (k)}
						<circle
							cx={(i * sub + s + 0.5) * stepX}
							cy={height - (k + 0.5) * stepY}
							r={radius}
							fill={isActive ? 'var(--color-yellow-strong)' : day.value === null ? 'var(--color-chart-dot-future)' : 'var(--color-chart-dot)'}
						/>
					{/each}
				{/each}
				{#if day.value === 0}
					<rect
						x={(i * sub + 0.2) * stepX}
						y={height - 2}
						width={(sub - 0.4) * stepX}
						height="2"
						rx="1"
						fill={isActive ? 'var(--color-ink)' : 'var(--color-chart-dot-future)'}
					/>
				{/if}
				{#if isActive && day.value !== null}
					<circle
						cx={(i * sub + sub / 2) * stepX}
						cy={height - (rowsOf(day.value) + 0.5) * stepY}
						r="6"
						fill="var(--color-white)"
						stroke="var(--color-ink)"
						stroke-width="3"
					/>
				{/if}
			{/each}
		</svg>

		<!-- Mỗi cột là một nút: chọn bằng chuột, chạm hoặc bàn phím. -->
		<div
			class="absolute inset-0 flex touch-pan-y"
			role="group"
			aria-label="Chọn ngày trên biểu đồ"
			onmouseleave={() => (hovered = null)}
			onpointerdown={(e) => {
				if (!onselect || e.button !== 0) return;
				// Mouse only: touch is captured already, and its tap must still click the column.
				if (e.pointerType !== 'touch') e.currentTarget.setPointerCapture(e.pointerId);
				scrubbing = true;
				hovered = null;
				dragged = false;
				previewAt(e);
			}}
			onpointermove={(e) => scrubbing && previewAt(e)}
			onpointerup={(e) => {
				// A touch tap selects through the button's click; selecting here would move the page under that click.
				if (scrubbing && hovered && hovered !== active && (dragged || e.pointerType !== 'touch')) onselect?.(hovered);
				endScrub();
			}}
			onpointercancel={endScrub}
			onlostpointercapture={endScrub}
		>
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
