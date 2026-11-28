<script lang="ts">
	import { isSupabaseConfigured } from '$lib/env';
	import sql from '../../../supabase/setup.sql?raw';
	import { Alert } from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';

	const configured = isSupabaseConfigured();
</script>

<svelte:head>
	<title>Thiết lập — chi tiêu</title>
</svelte:head>

<div class="mx-auto w-full max-w-[430px] px-5 py-8">
	<h1 class="page-title">{configured ? 'Đã sẵn sàng' : 'Thiết lập ứng dụng'}</h1>

	{#if configured}
		<Alert role="status" variant="success" class="mt-3 rounded-xl">
			Supabase đã được cấu hình. <a href="/auth/login" class="underline">Đăng nhập</a> để bắt đầu.
		</Alert>
	{:else}
		<p class="mt-3 text-sm text-muted leading-relaxed">
			Ứng dụng chưa được cấu hình Supabase. Thực hiện vài bước dưới đây để bắt đầu.
		</p>
	{/if}

	{#if !configured}
		<ol class="mt-6 space-y-5">
			<li>
				<Card.Root class="p-4 md:p-4">
				<h2 class="section-title">1. Tạo project Supabase</h2>
				<p class="mt-1 text-sm text-muted">
					Tạo project miễn phí tại supabase.com và mở <span class="font-medium text-ink">Project Settings → API</span>.
				</p>
				</Card.Root>
			</li>
			<li>
				<Card.Root class="p-4 md:p-4">
				<h2 class="section-title">2. Điền thông tin vào file <code class="rounded bg-canvas px-1.5 py-0.5">app/.env</code></h2>
				<p class="mt-1 text-sm text-muted">
					Sao chép giá trị <span class="font-medium text-ink">Project URL</span> và <span class="font-medium text-ink">anon public key</span> vào
					<code class="rounded bg-canvas px-1.5 py-0.5">PUBLIC_SUPABASE_URL</code> và
					<code class="rounded bg-canvas px-1.5 py-0.5">PUBLIC_SUPABASE_ANON_KEY</code>, rồi khởi động lại server.
				</p>
				</Card.Root>
			</li>
			<li>
				<Card.Root class="p-4 md:p-4">
				<h2 class="section-title">3. Chạy SQL tạo bảng &amp; RLS</h2>
				<p class="mt-1 text-sm text-muted">
					Mở <span class="font-medium text-ink">SQL Editor</span> trong Supabase và chạy đoạn script dưới đây.
				</p>
				</Card.Root>
			</li>
		</ol>

		<div class="mt-5 rounded-2xl border border-line bg-ink text-canvas">
			<div class="flex items-center justify-between border-b border-white/10 px-4 py-2">
				<span class="text-sm font-medium">setup.sql</span>
			</div>
			<pre class="max-h-80 overflow-auto whitespace-pre p-4 font-mono text-xs leading-relaxed">{sql}</pre>
		</div>

		<Card.Root class="mt-5 p-4 text-sm text-muted md:p-4">
			File SQL này cũng được lưu ở <code class="rounded bg-canvas px-1.5 py-0.5">app/supabase/setup.sql</code> trong dự án.
		</Card.Root>

		<Button href="/auth/login" class="mt-6 w-full text-base">
			Đăng nhập
		</Button>
	{/if}
</div>
