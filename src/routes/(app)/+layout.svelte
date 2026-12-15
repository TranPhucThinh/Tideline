<script lang="ts">
	import { page } from '$app/state';
	import { createClient } from '$lib/supabaseClient';
	import type { Snippet } from 'svelte';
	import StepGuide from '$lib/StepGuide.svelte';
	import SetupDialog from '$lib/SetupDialog.svelte';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { todayKey } from '$lib/date';

	let { children, data }: { children: Snippet; data: Record<string, unknown> } = $props();

	const supabase = createClient();

	const navItems = [
		{ href: '/', label: 'Hôm nay', icon: 'today' },
		{ href: '/history', label: 'Lịch sử', icon: 'history' },
		{ href: '/stats', label: 'Thống kê', icon: 'stats' },
		{ href: '/payables', label: 'Phải trả', icon: 'payables' },
		{ href: '/settings', label: 'Cài đặt', icon: 'settings' }
	];

	const guideSeen = $derived((data.guideSeen as boolean | undefined) ?? false);
	const setupDone = $derived((data.setupDone as boolean | undefined) ?? true);

	onMount(() => {
		let lastDay = todayKey();
		const refreshOnNewDay = () => {
			const now = todayKey();
			if (now !== lastDay) {
				lastDay = now;
				void invalidateAll();
			}
		};
		const timer = window.setInterval(refreshOnNewDay, 60_000);
		document.addEventListener('visibilitychange', refreshOnNewDay);
		return () => {
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', refreshOnNewDay);
		};
	});

	let helpOpen = $state(false);
	// Cờ cho biết hướng dẫn đã được tự hiện trong phiên này — đảm bảo chỉ hiện đúng một lần,
	// kể cả khi data.guideSeen chưa kịp cập nhật từ DB sau khi đóng.
	let autoShown = $state(false);
	// Chỉ lưu guide_seen=true khi hướng dẫn tự hiện (lần đầu), không lưu khi mở lại thủ công.
	let persistOnClose = $state(false);
	let saving = $state(false);

	// Lần truy cập đầu: tự hiện hướng dẫn một lần, sau khi đã lưu cài đặt ban đầu.
	$effect(() => {
		if (setupDone && !guideSeen && !autoShown) {
			autoShown = true;
			persistOnClose = true;
			helpOpen = true;
		}
	});

	function isActive(href: string): boolean {
		const url = page.url.pathname;
		if (href === '/') return url === '/';
		return url.startsWith(href);
	}

	function openHelp() {
		persistOnClose = false;
		helpOpen = true;
	}

	async function closeGuide() {
		if (persistOnClose) {
			persistOnClose = false;
			saving = true;
			const userId = (data.session as { user?: { id?: string } } | undefined)?.user?.id;
			if (userId) {
				const { error } = await supabase.rpc('mark_guide_seen');
				// Lỗi mạng không chặn việc đóng hướng dẫn; profile sẽ tự lưu lại ở phiên sau nếu cần.
				void error;
			}
			saving = false;
		}
		helpOpen = false;
	}
</script>

<div class="min-h-dvh lg:grid lg:grid-cols-[6.5rem_minmax(0,1fr)]">
	<!-- Rail trái (desktop) -->
	<aside class="sticky top-0 hidden h-dvh flex-col items-center py-8 lg:flex" aria-label="Thanh điều hướng">
		<a href="/" aria-label="Tideline, về trang Hôm nay" class="rounded-control">
			<img src="/icon.svg" alt="" width="48" height="48" class="h-12 w-12" />
		</a>
		<nav class="my-auto flex flex-col gap-2 rounded-full bg-white/70 p-1.5 shadow-[var(--shadow-card)]" aria-label="Điều hướng chính">
			{#each navItems as item (item.href)}
				<a
					href={item.href}
					aria-current={isActive(item.href) ? 'page' : undefined}
					data-tip={item.label}
					class="rail-tip flex h-13 w-13 items-center justify-center rounded-full bg-white text-muted transition-colors hover:not-aria-[current=page]:bg-canvas hover:not-aria-[current=page]:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-white"
				>
					{@render NavGlyph(item.icon)}
					<span class="sr-only">{item.label}</span>
				</a>
			{/each}
		</nav>
		<button
			type="button"
			onclick={openHelp}
			disabled={saving}
			aria-label="Mở hướng dẫn sử dụng"
			data-tip="Hướng dẫn sử dụng"
			class="rail-tip flex h-13 w-13 items-center justify-center rounded-full bg-white font-display text-lg font-bold shadow-[var(--shadow-card)] hover:enabled:bg-canvas"
		>?</button>
	</aside>

	<div class="relative min-w-0">
		<!-- Nút hướng dẫn trên mobile: nằm cạnh tiêu đề trang (tiêu đề chừa chỗ bằng pr-14). -->
		<button
			type="button"
			onclick={openHelp}
			disabled={saving}
			aria-label="Mở hướng dẫn sử dụng"
			class="absolute top-4 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white font-display text-lg font-bold shadow-[var(--shadow-card)] lg:hidden"
		>?</button>
		<main class="px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:max-w-[84rem] lg:pt-9 lg:pr-10 lg:pb-10 lg:pl-2">
			{@render children()}
		</main>
	</div>
</div>

<!-- Bottom nav (mobile) -->
<nav
	class="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white/92 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
	aria-label="Điều hướng chính"
>
	{#each navItems as item (item.href)}
		<a
			href={item.href}
			aria-current={isActive(item.href) ? 'page' : undefined}
			class="group flex flex-col items-center gap-1 p-1 text-[0.6875rem] text-muted aria-[current=page]:font-semibold aria-[current=page]:text-ink"
		>
			<span class="flex h-8 w-12 items-center justify-center rounded-full group-aria-[current=page]:bg-ink group-aria-[current=page]:text-white">
				{@render NavGlyph(item.icon)}
			</span>
			{item.label}
		</a>
	{/each}
</nav>

{#if !setupDone}
	<SetupDialog defaultLimit={(data.defaultLimit as number | undefined) ?? 100000} dayStart={(data.dayStart as number | undefined) ?? 1} />
{/if}
<StepGuide open={helpOpen} onclose={closeGuide} />

{#snippet NavGlyph(name: string)}
	<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
		{#if name === 'today'}
			<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
		{:else if name === 'history'}
			<path d="M3 12a9 9 0 1 0 3-6.7" />
			<path d="M3 5v4h4" />
			<path d="M12 8v4l2.5 2.5" />
		{:else if name === 'stats'}
			<rect x="3" y="3" width="18" height="18" rx="5" />
			<path d="M8 16v-4M12 16V8M16 16v-6" />
		{:else if name === 'payables'}
			<rect x="4" y="5" width="16" height="16" rx="3" />
			<path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" />
		{:else}
			<circle cx="12" cy="12" r="3" />
			<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
		{/if}
	</svg>
{/snippet}

<style>
	/* Tooltip tên mục khi rê chuột hoặc focus vào icon trên rail. */
	.rail-tip {
		position: relative;
	}
	.rail-tip::after {
		content: attr(data-tip);
		position: absolute;
		left: calc(100% + 0.75rem);
		top: 50%;
		translate: 0 -50%;
		padding: 0.375rem 0.625rem;
		border-radius: 0.5rem;
		background: var(--color-ink);
		color: var(--color-white);
		font-family: var(--font-sans);
		font-size: 0.8125rem;
		font-weight: 400;
		white-space: nowrap;
		opacity: 0;
		pointer-events: none;
		transition: opacity 120ms;
		z-index: 30;
	}
	.rail-tip:hover::after,
	.rail-tip:focus-visible::after {
		opacity: 1;
	}
</style>
