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

<div class="mx-auto w-full max-w-[34rem] px-4 py-8 md:py-12">
	<Card.Root class="md:p-8">
		<img src="/icon.svg" alt="Tideline" width="48" height="48" class="mb-6 size-12" />
		<h1 class="page-title">{configured ? 'Đã sẵn sàng' : 'Thiết lập ứng dụng'}</h1>

		{#if configured}
			<Alert role="status" variant="success" class="mt-4">
				Supabase đã được cấu hình. <a href="/auth/login" class="underline">Đăng nhập</a> để bắt đầu.
			</Alert>
		{:else}
			<p class="mt-2 text-sm leading-relaxed text-muted">
				Ứng dụng chưa được cấu hình Supabase. Thực hiện vài bước dưới đây để bắt đầu.
			</p>

			<ol class="mt-6 space-y-5">
				<li class="flex gap-3">
					<span class="grid size-8 shrink-0 place-items-center rounded-pill bg-lemon font-display text-sm font-semibold" aria-hidden="true">1</span>
					<div class="min-w-0">
						<h2 class="section-title"><span class="sr-only">1. </span>Tạo project Supabase</h2>
						<p class="mt-1 text-sm text-muted">
							Tạo project miễn phí tại supabase.com và mở <span class="font-medium text-ink">Project Settings → API</span>.
						</p>
					</div>
				</li>
				<li class="flex gap-3">
					<span class="grid size-8 shrink-0 place-items-center rounded-pill bg-lemon font-display text-sm font-semibold" aria-hidden="true">2</span>
					<div class="min-w-0">
						<h2 class="section-title"><span class="sr-only">2. </span>Điền thông tin vào file <code class="rounded-md bg-canvas px-1.5 py-0.5">app/.env</code></h2>
						<p class="mt-1 text-sm break-words text-muted">
							Sao chép giá trị <span class="font-medium text-ink">Project URL</span> và <span class="font-medium text-ink">anon public key</span> vào
							<code class="rounded-md bg-canvas px-1.5 py-0.5">PUBLIC_SUPABASE_URL</code> và
							<code class="rounded-md bg-canvas px-1.5 py-0.5">PUBLIC_SUPABASE_ANON_KEY</code>, rồi khởi động lại server.
						</p>
					</div>
				</li>
				<li class="flex gap-3">
					<span class="grid size-8 shrink-0 place-items-center rounded-pill bg-lemon font-display text-sm font-semibold" aria-hidden="true">3</span>
					<div class="min-w-0">
						<h2 class="section-title"><span class="sr-only">3. </span>Chạy SQL tạo bảng &amp; RLS</h2>
						<p class="mt-1 text-sm text-muted">
							Mở <span class="font-medium text-ink">SQL Editor</span> trong Supabase và chạy đoạn script dưới đây.
						</p>
					</div>
				</li>
			</ol>

			<div class="mt-5 overflow-hidden rounded-control bg-ink text-white">
				<div class="border-b border-white/15 px-4 py-2">
					<span class="text-sm font-medium">setup.sql</span>
				</div>
				<pre class="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre">{sql}</pre>
			</div>

			<p class="mt-4 text-sm text-muted">
				File SQL này cũng được lưu ở <code class="rounded-md bg-canvas px-1.5 py-0.5">app/supabase/setup.sql</code> trong dự án.
			</p>

			<Button href="/auth/login" class="mt-6 w-full">Đăng nhập</Button>
		{/if}
	</Card.Root>
</div>
