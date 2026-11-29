<script lang="ts">
	import { goto } from '$app/navigation';
	import { createClient } from '$lib/supabaseClient';
	import { isSupabaseConfigured } from '$lib/env';
	import Spinner from '$lib/Spinner.svelte';
	import { Alert } from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';

	const supabase = createClient();

	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let error = $state('');
</script>

<svelte:head>
	<title>Đăng nhập — chi tiêu</title>
</svelte:head>

<div class="auth-layout">
<Card.Root class="md:p-8">
	<img src="/icon.svg" alt="Tideline" width="48" height="48" class="mb-6 size-12" />
	<div class="mb-6">
		<h1 class="page-title">Đăng nhập</h1>
		<p class="mt-1 text-sm text-muted">Tiếp tục quản lý chi tiêu hằng ngày của bạn.</p>
	</div>

	{#if !isSupabaseConfigured()}
		<Alert variant="destructive">
			Chưa cấu hình Supabase. Xem hướng dẫn tại trang <a href="/setup" class="underline">thiết lập</a>.
		</Alert>
	{/if}

	{#if error}
		<Alert variant="destructive" class="mt-3">{error}</Alert>
	{/if}

	<form
		onsubmit={async (e) => {
			e.preventDefault();
			error = '';
			if (!isSupabaseConfigured()) {
				error = 'Chưa cấu hình Supabase.';
				return;
			}
			loading = true;
			try {
				const { error: authErr } = await supabase.auth.signInWithPassword({
					email,
					password
				});
				if (authErr) {
					error = authErr.message;
					return;
				}
				await goto('/', { invalidateAll: true });
			} finally {
				loading = false;
			}
		}}
		class="mt-4 space-y-4"
	>
		<div>
			<Label for="email" class="text-muted">Email</Label>
			<Input
				id="email"
				type="email"
				required
				bind:value={email}
				autocomplete="email"
				class="mt-1"
				placeholder="example@gmail.com"
			/>
		</div>
		<div>
			<Label for="password" class="text-muted">Mật khẩu</Label>
			<Input
				id="password"
				type="password"
				required
				bind:value={password}
				autocomplete="current-password"
				class="mt-1"
				placeholder="*******"
			/>
		</div>
		<Button
			type="submit"
			disabled={loading}
			class="w-full"
		>
			{#if loading}
				<Spinner color="white" size={18} />
				Đang đăng nhập…
			{:else}
				Đăng nhập
			{/if}
		</Button>
	</form>

	<p class="mt-6 text-center text-sm text-muted">
		Chưa có tài khoản?
		<a href="/auth/signup" class="font-medium text-ink underline">Đăng ký</a>
	</p>
</Card.Root>
</div>