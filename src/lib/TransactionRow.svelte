<script lang="ts">
	import ArrowDownLeft from '@lucide/svelte/icons/arrow-down-left';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Spinner from '$lib/Spinner.svelte';
	import { formatMoney } from '$lib/money';

	/**
	 * Một hàng giao dịch (khoản thu/chi): icon tròn, ghi chú làm tiêu đề, dòng phụ,
	 * số tiền có dấu +/−. Dùng chung cho Today và History. Bỏ `onedit`/`ondelete`
	 * để hiển thị chỉ đọc.
	 */
	let {
		type,
		note,
		meta,
		amount,
		onedit,
		ondelete,
		deleting = false
	}: {
		type: 'income' | 'expense';
		note: string | null;
		/** Dòng phụ, ví dụ "Chi · 08:30" hoặc "Thu · 21/07". */
		meta: string;
		amount: number;
		onedit?: () => void;
		ondelete?: () => void;
		deleting?: boolean;
	} = $props();

	const isIncome = $derived(type === 'income');
	const typeWord = $derived(isIncome ? 'thu' : 'chi');
	const title = $derived(note?.trim() || `Khoản ${typeWord}`);
</script>

{#snippet body()}
	<span
		class="grid size-10 shrink-0 place-items-center rounded-full {isIncome
			? 'bg-surplus-bg text-surplus'
			: 'bg-deficit-bg text-deficit'}"
		aria-hidden="true"
	>
		{#if isIncome}<ArrowDownLeft size={18} />{:else}<ArrowUpRight size={18} />{/if}
	</span>
	<span class="min-w-0 flex-1">
		<span class="block truncate font-medium">{title}</span>
		<span class="block truncate text-sm text-muted">{meta}</span>
	</span>
	<span
		class="money shrink-0 whitespace-nowrap text-base font-semibold {isIncome
			? 'text-surplus'
			: 'text-deficit'}"
	>
		{isIncome ? '+' : '−'}{formatMoney(amount)}
	</span>
{/snippet}

<div
	class="flex items-center gap-1 rounded-panel border border-transparent bg-white py-1.5 pr-1.5 pl-3 shadow-soft"
>
	{#if onedit}
		<button
			type="button"
			onclick={onedit}
			class="flex min-w-0 flex-1 items-center gap-3 rounded-control py-1 pr-2 text-left"
		>
			<span class="sr-only">Sửa khoản {typeWord}:</span>
			{@render body()}
		</button>
	{:else}
		<div class="flex min-w-0 flex-1 items-center gap-3 py-1 pr-2">
			{@render body()}
		</div>
	{/if}
	{#if ondelete}
		<button
			type="button"
			onclick={ondelete}
			aria-label="Xoá khoản {typeWord}"
			disabled={deleting}
			class="grid size-11 shrink-0 place-items-center rounded-full {deleting
				? 'cursor-wait'
				: 'text-muted hover:bg-deficit-bg hover:text-deficit'}"
		>
			{#if deleting}
				<Spinner color="deficit" size={18} />
			{:else}
				<Trash2 size={18} aria-hidden="true" />
			{/if}
		</button>
	{/if}
</div>
