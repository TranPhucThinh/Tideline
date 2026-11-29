<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Alert } from '$lib/components/ui/alert';
	let { title, children, onclose, onback, busy = false, error = '' }: { title: string; children: Snippet; onclose: () => void; onback?: () => void; busy?: boolean; error?: string } = $props();
	let heading: HTMLElement | null = $state(null);
	$effect(() => {
		// Announce the new context when a detail dialog changes to an action form.
		void title;
		heading?.focus();
	});
	function close() { if (!busy) onclose(); }
</script>

<Dialog.Root open onOpenChange={(next) => { if (!next) close(); }}>
	<Dialog.Portal>
		<Dialog.Overlay />
		<DialogPrimitive.Content
			escapeKeydownBehavior={busy ? 'ignore' : 'close'}
			interactOutsideBehavior={busy ? 'ignore' : 'close'}
			onOpenAutoFocus={(event) => { event.preventDefault(); heading?.focus(); }}
		>
			{#snippet child({ props })}
				<!-- Kept as <dialog> (non-modal, `open`): bits-ui supplies modality, focus trap and Escape. -->
				<dialog {...props} open class="ui-dialog fixed inset-0 z-50 m-auto h-fit w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto p-5 text-ink md:p-6">
					{#if onback}<button type="button" onclick={onback} disabled={busy} class="mb-2 flex items-center gap-2 text-sm text-muted underline underline-offset-4">Quay lại chi tiết khoản</button>{/if}
					<div class="mb-5 flex items-start justify-between gap-4">
						<Dialog.Title bind:ref={heading} level={2} tabindex={-1} class="pt-2">{title}</Dialog.Title>
						<button type="button" onclick={close} disabled={busy} aria-label="Đóng" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-canvas hover:enabled:bg-line"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
					</div>
					{#if error}<Alert variant="destructive" class="mb-4 p-3">{error}</Alert>{/if}
					{@render children()}
				</dialog>
			{/snippet}
		</DialogPrimitive.Content>
	</Dialog.Portal>
</Dialog.Root>

<style>
	/* Transparent border stays visible in forced-colors mode. */
	dialog { margin: auto; border: 1px solid transparent; background: var(--color-white); }
</style>
