<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLInputAttributes, 'type' | 'value'> {
		value: string;
	}

	let { value = $bindable(''), ...rest }: Props = $props();
	let visible = $state(false);
</script>

<div class="relative mt-1">
	<input
		{...rest}
		type={visible ? 'text' : 'password'}
		bind:value
		class="w-full py-3 pr-12 pl-4 text-base ui-input"
	/>
	<button
		type="button"
		onclick={() => (visible = !visible)}
		aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
		aria-pressed={visible}
		class="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-[var(--radius-control)] text-muted hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
	>
		<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
			<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
			<circle cx="12" cy="12" r="3" />
			{#if visible}<path d="m3 3 18 18" />{/if}
		</svg>
	</button>
</div>
