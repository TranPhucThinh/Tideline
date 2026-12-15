<script lang="ts">
	// Cài đặt ban đầu cho user mới: hỏi ngày bắt đầu vòng + hạn mức mỗi ngày, áp dụng từ ngày
	// đăng ký (RPC complete_setup). Bắt buộc lưu một lần, không có nút bỏ qua.
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { createClient } from '$lib/supabaseClient';
	import { parseMoneyInput } from '$lib/money';
	import MoneyInput from '$lib/MoneyInput.svelte';
	import Spinner from '$lib/Spinner.svelte';

	interface Props {
		defaultLimit: number;
		dayStart: number;
	}

	let { defaultLimit, dayStart }: Props = $props();

	const supabase = createClient();
	const formatted = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

	// Giá trị gợi ý ban đầu; user tự sửa sau đó.
	let limitInput = $state(untrack(() => formatted(defaultLimit)));
	let dayStartInput = $state(untrack(() => String(dayStart)));
	let saving = $state(false);
	let error = $state('');

	async function save(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		const limit = parseMoneyInput(limitInput);
		const day = Number(dayStartInput);
		if (!limit || limit <= 0) {
			error = 'Hạn mức không hợp lệ. Nhập số dương.';
			return;
		}
		if (!Number.isInteger(day) || day < 1 || day > 31) {
			error = 'Ngày bắt đầu vòng phải từ 1 đến 31.';
			return;
		}
		saving = true;
		const { error: rpcError } = await supabase.rpc('complete_setup', { p_default_limit: limit, p_day_start: day });
		if (rpcError) {
			error = 'Không lưu được, vui lòng thử lại.';
			saving = false;
			return;
		}
		await invalidateAll();
		saving = false;
	}
</script>

<div class="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="setup-title">
	<form
		onsubmit={save}
		class="ui-dialog mx-auto w-full max-w-[430px] space-y-4 rounded-b-none px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-panel"
	>
		<div>
			<h2 id="setup-title" class="section-title">Thiết lập ban đầu</h2>
			<p class="mt-2 text-sm leading-relaxed text-muted">
				Số tiền bắt đầu tính từ hôm nay. Vòng chạy từ ngày bắt đầu đến hết ngày trước đó của tháng sau (vd ngày nhận lương). Đổi sau trong “Cài đặt”.
			</p>
		</div>

		{#if error}
			<p role="alert" class="rounded-control bg-deficit-bg px-3 py-2 text-sm text-deficit">{error}</p>
		{/if}

		<div>
			<label for="setup-day-start" class="text-sm font-medium text-muted">Ngày bắt đầu vòng (1–31)</label>
			<input
				id="setup-day-start"
				type="number"
				inputmode="numeric"
				min="1"
				max="31"
				required
				bind:value={dayStartInput}
				class="font-display mt-1 w-full px-4 py-3 text-lg font-semibold tabular-nums ui-input"
			/>
		</div>

		<MoneyInput id="setup-limit" label="Hạn mức mỗi ngày (đ)" value={limitInput} onchange={(v) => (limitInput = v)} />

		<button type="submit" disabled={saving} class="ui-button ui-button-primary w-full">
			{#if saving}
				<Spinner color="white" />
				Đang lưu…
			{:else}
				Bắt đầu
			{/if}
		</button>
	</form>
</div>
