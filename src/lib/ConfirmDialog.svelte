<script lang="ts">
	// Hộp thoại xác nhận chung. Dùng cho thao tác nguy hiểm như xoá khoản chi.
	import * as AlertDialog from '$lib/components/ui/alert-dialog';

	let {
		open = false,
		title = 'Xác nhận',
		message = '',
		confirmLabel = 'Xác nhận',
		cancelLabel = 'Huỷ',
		danger = false,
		busy = false,
		onconfirm,
		oncancel
	}: {
		open?: boolean;
		title?: string;
		message?: string;
		confirmLabel?: string;
		cancelLabel?: string;
		danger?: boolean;
		busy?: boolean;
		onconfirm?: () => void;
		oncancel?: () => void;
	} = $props();
</script>

<AlertDialog.Root
	{open}
	onOpenChange={(next) => {
		if (!next && !busy) oncancel?.();
	}}
>
	<AlertDialog.Content
		class="max-w-[min(360px,calc(100%-2.5rem))] p-6"
		escapeKeydownBehavior={busy ? 'ignore' : 'close'}
	>
		<AlertDialog.Title>{title}</AlertDialog.Title>
		{#if message}
			<AlertDialog.Description class="mt-2">{message}</AlertDialog.Description>
		{/if}
		<div class="mt-5 flex gap-3">
			<AlertDialog.Cancel variant="secondary" disabled={busy} class="flex-1">
				{cancelLabel}
			</AlertDialog.Cancel>
			<AlertDialog.Action
				variant={danger ? 'destructive' : 'default'}
				onclick={onconfirm}
				disabled={busy}
				class="flex-1"
			>
				{confirmLabel}
			</AlertDialog.Action>
		</div>
	</AlertDialog.Content>
</AlertDialog.Root>
