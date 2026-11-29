<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { createClient } from '$lib/supabaseClient';
	import { goto } from '$app/navigation';
	import { formatMoney, parseMoneyInput } from '$lib/money';
	import Spinner from '$lib/Spinner.svelte';
	import MoneyInput from '$lib/MoneyInput.svelte';
	import { Alert } from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import Wallet from '@lucide/svelte/icons/wallet';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import LogOut from '@lucide/svelte/icons/log-out';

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

	function onLimitSubmit(result: { type: string; data?: Record<string, unknown> }) {
		savingLimit = false;
		limitSuccess = result.type === 'success';
		limitMsg = result.type === 'success' ? 'Đã cập nhật hạn mức.' : 'Không thể cập nhật.';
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
		dayStartMsg = result.type === 'success' ? 'Đã cập nhật vòng chi tiêu.' : 'Không thể cập nhật.';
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

<h1 class="page-title mb-6">Cài đặt</h1>

<div class="md:grid md:grid-cols-2 md:items-start md:gap-6">

<Card.Root>
	<div class="flex items-center gap-3">
		<span class="grid size-11 shrink-0 place-items-center rounded-pill bg-lemon" aria-hidden="true"><Wallet size={20} /></span>
		<h2 class="section-title">Hạn mức mặc định mỗi ngày</h2>
	</div>
	<p class="mt-3 text-sm text-muted">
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
			<Alert role="status" variant={limitSuccess ? 'success' : 'destructive'}>{limitMsg}</Alert>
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
		<Button
			type="submit"
			disabled={savingLimit}
			class="w-full"
		>
			{#if savingLimit}
				<Spinner color="white" />
				Đang lưu…
			{:else}
				Lưu hạn mức
			{/if}
		</Button>
	</form>
</Card.Root>

<Card.Root class="mt-6 md:mt-0">
	<div class="flex items-center gap-3">
		<span class="grid size-11 shrink-0 place-items-center rounded-pill bg-canvas" aria-hidden="true"><CalendarRange size={20} /></span>
		<h2 class="section-title">Vòng chi tiêu (chu kỳ)</h2>
	</div>
	<p class="mt-3 text-sm text-muted">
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
			<Alert role="status" variant={dayStartSuccess ? 'success' : 'destructive'}>{dayStartMsg}</Alert>
		{/if}
		<input type="hidden" name="dayStart" value={dayStartInput} />
		<div>
			<Label for="dayStart" class="text-muted">Ngày bắt đầu vòng (1–31)</Label>
			<Input
				id="dayStart"
				name="dayStart"
				type="number"
				inputmode="numeric"
				min="1"
				max="31"
				bind:value={dayStartInput}
				class="font-display mt-1 text-lg font-semibold tabular-nums"
			/>
		</div>
		<Button
			type="submit"
			disabled={savingDayStart}
			class="w-full"
		>
			{#if savingDayStart}
				<Spinner color="white" />
				Đang lưu…
			{:else}
				Lưu ngày bắt đầu
			{/if}
		</Button>
	</form>
</Card.Root>

<section class="mt-5 md:col-span-2 md:mt-0">
	<button
		onclick={logout}
		disabled={loggingOut}
		class="ui-button ui-button-secondary w-full !text-deficit"
	>
		{#if loggingOut}
			<Spinner color="deficit" />
			Đang đăng xuất…
		{:else}
			<LogOut size={18} aria-hidden="true" />
			Đăng xuất
		{/if}
	</button>
</section>
</div>
