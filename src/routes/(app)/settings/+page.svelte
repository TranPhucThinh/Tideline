<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { createClient } from '$lib/supabaseClient';
	import { goto } from '$app/navigation';
	import { formatMoney, parseMoneyInput } from '$lib/money';
	import Spinner from '$lib/Spinner.svelte';
	import MoneyInput from '$lib/MoneyInput.svelte';
	import PageHeader from '$lib/PageHeader.svelte';

	let { data } = $props();
	const supabase = createClient();

	// Giá trị hiển thị ban đầu từ page data (layout đọc từ DB).
	// Sau khi lưu thành công, cập nhật local state + invalidateAll để server tải lại sạch.
	let displayedLimit = $state((data.defaultLimit as number | undefined) ?? 0);
	let displayedDayStart = $state((data.dayStart as number | undefined) ?? 1);

	let input = $state('');
	let dayStartInput = $state(String(displayedDayStart));
	let limitMsg = $state('');
	let dayStartMsg = $state('');
	let limitSuccess = $state(false);
	let dayStartSuccess = $state(false);
	let savingLimit = $state(false);
	let savingDayStart = $state(false);
	let loggingOut = $state(false);

	// Đồng bộ lại nếu page data đổi (vd sau invalidateAll khi quay lại trang)
	$effect(() => {
		const l = data.defaultLimit as number | undefined;
		const d = data.dayStart as number | undefined;
		if (typeof l === 'number') displayedLimit = l;
		if (typeof d === 'number') displayedDayStart = d;
	});

	// Lỗi từ server (form action) đã là câu tiếng Việt; lỗi mạng thì báo chung, ô nhập vẫn giữ giá trị.
	function failMessage(result: { type: string; data?: Record<string, unknown> }, what: string): string {
		if (result.type === 'failure' && typeof result.data?.message === 'string') return result.data.message;
		return `Chưa lưu được ${what}. Kiểm tra mạng rồi bấm Lưu để thử lại.`;
	}

	function onLimitSubmit(result: { type: string; data?: Record<string, unknown> }) {
		savingLimit = false;
		limitSuccess = result.type === 'success';
		limitMsg = result.type === 'success' ? 'Đã cập nhật hạn mức.' : failMessage(result, 'hạn mức');
		if (result.type === 'success') {
			const v = (result.data?.default_limit as number | undefined) ?? input;
			const parsed = typeof v === 'number' ? v : parseMoneyInput(input);
			if (parsed && parsed > 0) displayedLimit = parsed;
			invalidateAll();
		}
	}

	function onDayStartSubmit(result: { type: string; data?: Record<string, unknown> }) {
		savingDayStart = false;
		dayStartSuccess = result.type === 'success';
		dayStartMsg = result.type === 'success' ? 'Đã cập nhật vòng chi tiêu.' : failMessage(result, 'ngày bắt đầu vòng');
		if (result.type === 'success') {
			const v = (result.data?.day_start as number | undefined) ?? Number(dayStartInput);
			if (typeof v === 'number' && v >= 1 && v <= 31) {
				displayedDayStart = v;
				dayStartInput = String(v);
			}
			invalidateAll();
		}
	}

	async function logout() {
		loggingOut = true;
		try {
			await supabase.auth.signOut();
			await goto('/auth/login', { invalidateAll: true });
		} finally {
			loggingOut = false;
		}
	}
</script>

<svelte:head>
	<title>Cài đặt — chi tiêu</title>
</svelte:head>

<div class="grid gap-4 lg:gap-5">
<PageHeader title="Cài đặt" context="Hạn mức mỗi ngày và vòng chi tiêu" />

<div class="grid items-start gap-4 md:grid-cols-2 lg:gap-5">

<section class="ui-card p-5 lg:p-6">
	<h2 class="section-title">Hạn mức mặc định mỗi ngày</h2>
	<p class="mt-1 text-sm text-muted">
		Áp dụng cho mọi tính toán tiếp theo. Hiện tại: <span class="font-semibold text-ink">{formatMoney(displayedLimit)}</span>
	</p>

	<form
		method="POST"
		action="?/updateLimit"
		onsubmit={() => (savingLimit = true)}
		use:enhance={() => {
			return async ({ result }) => {
				onLimitSubmit(result);
			};
		}}
		class="mt-4 space-y-3"
	>
		{#if limitMsg}
			<p role="status" class="rounded-control px-3 py-2 text-sm {limitSuccess ? 'bg-surplus-bg text-surplus' : 'bg-deficit-bg text-deficit'}">{limitMsg}</p>
		{/if}
		<div>
			<MoneyInput
				id="limit"
				name="limit"
				label="Hạn mức mặc định (đ)"
				value={input}
				onchange={(v) => (input = v)}
				placeholder={displayedLimit ? String(displayedLimit).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '0'}
			/>
		</div>
		<button
			type="submit"
			disabled={savingLimit}
			class="ui-button ui-button-primary w-full"
		>
			{#if savingLimit}
				<Spinner color="white" />
				Đang lưu…
			{:else}
				Lưu hạn mức
			{/if}
		</button>
	</form>
</section>

<section class="ui-card p-5 lg:p-6">
	<h2 class="section-title">Vòng chi tiêu (chu kỳ)</h2>
	<p class="mt-1 text-sm text-muted">
		Mỗi vòng cộng dồn số dư/thiếu sang ngày kế tiếp, rồi reset về hạn mức mặc định ở ngày bắt đầu vòng.
		Mặc định là <span class="font-semibold text-ink">1</span> (theo tháng dương lịch).
		Đặt, ví dụ, <span class="font-semibold text-ink">21</span> để vòng chạy từ mùng 21 tháng này đến 20 tháng sau (theo ngày nhận lương).
	</p>
	<p class="mt-2 text-sm text-muted">Hiện tại: <span class="font-semibold text-ink">{displayedDayStart}</span></p>

	<form
		method="POST"
		action="?/updateDayStart"
		onsubmit={() => (savingDayStart = true)}
		use:enhance={() => {
			return async ({ result }) => {
				onDayStartSubmit(result);
			};
		}}
		class="mt-4 space-y-3"
	>
		{#if dayStartMsg}
			<p role="status" class="rounded-control px-3 py-2 text-sm {dayStartSuccess ? 'bg-surplus-bg text-surplus' : 'bg-deficit-bg text-deficit'}">{dayStartMsg}</p>
		{/if}
		<input type="hidden" name="dayStart" value={dayStartInput} />
		<div>
			<label for="dayStart" class="text-sm font-medium text-muted">Ngày bắt đầu vòng (1–31)</label>
			<input
				id="dayStart"
				name="dayStart"
				type="number"
				inputmode="numeric"
				min="1"
				max="31"
				bind:value={dayStartInput}
				class="font-display mt-1 w-full px-4 py-3 text-lg font-semibold tabular-nums ui-input"
			/>
		</div>
		<button
			type="submit"
			disabled={savingDayStart}
			class="ui-button ui-button-primary w-full"
		>
			{#if savingDayStart}
				<Spinner color="white" />
				Đang lưu…
			{:else}
				Lưu ngày bắt đầu
			{/if}
		</button>
	</form>
</section>

</div>

<section>
	<button
		onclick={logout}
		disabled={loggingOut}
		class="ui-button w-full border-deficit/50 bg-white text-deficit hover:enabled:bg-deficit-bg md:w-auto md:min-w-48"
	>
		{#if loggingOut}
			<Spinner color="deficit" />
			Đang đăng xuất…
		{:else}
			Đăng xuất
		{/if}
	</button>
</section>
</div>
