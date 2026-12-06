<script lang="ts">
	interface Props {
		label: string;
		onprev: () => void;
		onnext: () => void;
		prevDisabled?: boolean;
		nextDisabled?: boolean;
		prevLabel?: string;
		nextLabel?: string;
		groupLabel?: string;
	}

	let {
		label,
		onprev,
		onnext,
		prevDisabled = false,
		nextDisabled = false,
		prevLabel = 'Vòng trước',
		nextLabel = 'Vòng sau',
		groupLabel = 'Chuyển vòng'
	}: Props = $props();
</script>

<div class="flex w-full items-center justify-between gap-1 rounded-full bg-ink p-1.5 text-white lg:w-auto" role="group" aria-label={groupLabel}>
	<button type="button" onclick={onprev} disabled={prevDisabled} aria-label={prevLabel} class="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:enabled:bg-white/20 focus-visible:outline-yellow">
		<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6" /></svg>
	</button>
	<span class="px-3 font-display text-[0.9375rem] font-semibold whitespace-nowrap tabular-nums" aria-live="polite">{label}</span>
	<button type="button" onclick={onnext} disabled={nextDisabled} aria-label={nextLabel} class="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:enabled:bg-white/20 focus-visible:outline-yellow">
		<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m10 6 6 6-6 6" /></svg>
	</button>
</div>
