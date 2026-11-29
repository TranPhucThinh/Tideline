<script lang="ts">
	import { formatMoney } from '$lib/money';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { statusOf, statusLabels, kindLabels, type Occurrence } from './domain';
	let { rows, today, onaction, onitem, busy = false, historical = false, removalCycle }: { rows: Occurrence[]; today: string; onaction: (action: string, row: Occurrence) => void; onitem?: (id: string) => void; busy?: boolean; historical?: boolean; removalCycle?: { start: string; end: string } } = $props();
</script>

<ul class="divide-y divide-line">
	{#each rows as row (row.id)}
		{@const status = statusOf(row, today)}
		<li class="py-4 first:pt-0 last:pb-0">
			<div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
				<div class="min-w-0">
					{#if onitem}<button class="break-words text-left font-semibold underline-offset-4 hover:underline" onclick={() => onitem?.(row.item_id)}>{row.name}</button>{:else}<p class="break-words font-semibold">{row.name}</p>{/if}
					<p class="mt-1 text-sm text-muted">{row.provider ? `${row.provider} · ` : ''}{kindLabels[row.kind]}{row.kind === 'installment' ? ` · Lần ${row.sequence + 1}/${row.count}` : ''}</p>
				</div>
				<div class="shrink-0 text-right"><p class="money font-semibold">{formatMoney(row.amount)}</p>{#if row.estimated && !row.paid_on}<span class="text-xs text-muted">Ước tính</span>{/if}</div>
			</div>
			<div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
				<span class="text-muted">Hạn {row.due.split('-').reverse().join('/')}</span>
				<Badge variant={status === 'overdue' || status === 'today' ? 'deficit' : status === 'paid' ? 'surplus' : 'neutral'} class="text-sm font-medium">{statusLabels[status]}</Badge>
				{#if row.paid_on}<span class="text-muted">Đã trả ngày {row.paid_on.split('-').reverse().join('/')}</span>{/if}
			</div>
			{#if !historical}
				<div class="mt-3 flex flex-wrap items-start gap-2 text-sm">
					{#if row.paid_on}<Button variant="secondary" size="sm" disabled={busy} onclick={() => onaction('undo', row)}>Hoàn tác đã trả</Button>
					{:else}
						<Button size="sm" disabled={busy} onclick={() => onaction('pay', row)}>Đánh dấu đã trả</Button>
						<details class="min-w-0">
							<summary class="flex min-h-12 cursor-pointer items-center gap-2 rounded-pill px-3 text-muted underline underline-offset-4 hover:bg-canvas hover:text-ink">Điều chỉnh<span class="sr-only"> {row.name}, hạn {row.due.split('-').reverse().join('/')}</span></summary>
							<div class="mt-2 flex flex-wrap gap-2">
								<Button variant="secondary" size="sm" disabled={busy} onclick={() => onaction('amount', row)}>Sửa số tiền</Button>
								{#if row.kind === 'subscription' && row.due >= today}<Button variant="secondary" size="sm" disabled={busy} onclick={() => onaction('price', row)}>Đổi giá từ lần này</Button>{/if}
								{#if removalCycle && row.due >= removalCycle.start && row.due <= removalCycle.end}<Button variant="secondary" size="sm" disabled={busy} onclick={() => onaction('remove', row)} class="text-deficit">Xóa khỏi kỳ này</Button>{/if}
							</div>
						</details>
					{/if}
				</div>
			{/if}
		</li>
	{/each}
</ul>
