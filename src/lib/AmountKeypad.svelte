<script lang="ts">
	import { keypadBackspace, keypadDigit } from '$lib/keypad';
	/**
	 * Bàn phím số trên màn hình (0–9 + xoá lùi), chỉ hiện từ breakpoint md trở lên.
	 * Trên mobile ẩn đi để dùng bàn phím số của hệ điều hành qua MoneyInput.
	 *
	 * Props:
	 *  - value:    chuỗi số tiền đã định dạng (giống MoneyInput)
	 *  - onchange: (value: string) => void
	 *  - controls: id của ô nhập số tiền (aria-controls)
	 */
	let {
		value,
		onchange,
		controls,
		disabled = false
	}: {
		value: string;
		onchange: (value: string) => void;
		controls: string;
		disabled?: boolean;
	} = $props();

	const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
</script>

<div class="hidden grid-cols-3 gap-2 md:grid" role="group" aria-label="Bàn phím số">
	{#each keys as k}
		{@render Key(k, `Số ${k}`, () => onchange(keypadDigit(value, k)))}
	{/each}
	<span aria-hidden="true"></span>
	{@render Key('0', 'Số 0', () => onchange(keypadDigit(value, '0')))}
	<button
		type="button"
		class="keypad-key"
		aria-label="Xoá một chữ số"
		aria-controls={controls}
		{disabled}
		onclick={() => onchange(keypadBackspace(value))}
	>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z" />
			<path d="m18 9-6 6" />
			<path d="m12 9 6 6" />
		</svg>
	</button>
</div>

{#snippet Key(label: string, name: string, press: () => void)}
	<button type="button" class="keypad-key" aria-label={name} aria-controls={controls} {disabled} onclick={press}>
		{label}
	</button>
{/snippet}

<style>
	.keypad-key {
		display: inline-flex;
		min-height: 3.25rem;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-control);
		background: var(--color-canvas);
		color: var(--color-ink);
		font-family: var(--font-display);
		font-size: 1.375rem;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		transition: background-color 120ms;
	}
	.keypad-key:hover:not(:disabled) {
		background: color-mix(in srgb, var(--color-canvas) 80%, var(--color-ink));
	}
	.keypad-key:disabled {
		opacity: 0.5;
	}
</style>
