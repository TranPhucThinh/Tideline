<script lang="ts">
	import { page } from '$app/state';
	import { createClient } from '$lib/supabaseClient';
	import type { Snippet } from 'svelte';
	import StepGuide from '$lib/StepGuide.svelte';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { todayKey } from '$lib/date';
	import { Button } from '$lib/components/ui/button';
	import { BitsConfig } from 'bits-ui';

	let { children, data }: { children: Snippet; data: Record<string, unknown> } = $props();

	const supabase = createClient();

	const navItems = [
		{ href: '/', label: 'Hôm nay', icon: 'today' },
		{ href: '/history', label: 'Lịch sử', icon: 'history' },
		{ href: '/stats', label: 'Thống kê', icon: 'stats' },
		{ href: '/payables', label: 'Phải trả', icon: 'payables' },
		{ href: '/settings', label: 'Cài đặt', icon: 'settings' }
	];

	// Lời chào: tên từ user_metadata nếu có, không thì phần trước @ của email, cuối cùng là lời chào chung.
	const user = $derived(
		(data.session as { user?: { email?: string; user_metadata?: Record<string, unknown> } } | null | undefined)?.user
	);
	const displayName = $derived.by(() => {
		const meta = user?.user_metadata ?? {};
		const name = [meta.full_name, meta.name, meta.display_name].find(
			(v): v is string => typeof v === 'string' && v.trim() !== ''
		);
		return name?.trim() ?? user?.email?.split('@')[0] ?? '';
	});
	const greeting = $derived(displayName ? `Chào, ${displayName}!` : 'Chào bạn!');
	const accountLabel = $derived(user?.email ?? (displayName || 'Bạn'));
	const initial = $derived((displayName || accountLabel).charAt(0).toUpperCase());

	const guideSeen = $derived((data.guideSeen as boolean | undefined) ?? false);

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

	// Lần truy cập đầu: tự hiện hướng dẫn một lần.
	$effect(() => {
		if (!guideSeen && !autoShown) {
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

<!-- Portal dialogs into the app shell so they share its stacking context. -->
<BitsConfig defaultPortalTo=".app-appearance">
<div
	class="app-appearance relative mx-auto min-h-dvh w-full max-w-[30rem] md:grid md:max-w-6xl md:grid-cols-[5.5rem_minmax(0,1fr)]"
>
	<nav
		class="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:items-center md:border-0 md:bg-transparent md:py-6 md:pb-6"
		aria-label="Điều hướng chính"
	>
		<img src="/icon.svg" alt="Tideline" width="48" height="48" class="hidden size-12 md:block" />
		<ul class="mx-auto grid max-w-[30rem] grid-cols-5 gap-1 p-2 md:my-auto md:flex md:flex-col md:gap-3 md:p-0">
			{#each navItems as item (item.href)}
				{@const active = isActive(item.href)}
				<li>
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						title={item.label}
						class="group flex min-h-11 flex-col items-center justify-center gap-1 rounded-control p-1 text-xs text-muted aria-[current=page]:font-semibold aria-[current=page]:text-ink md:p-0"
					>
						<span
							class={[
								'grid size-10 place-items-center rounded-pill shadow-soft transition-colors md:size-12',
								active ? 'bg-ink text-white' : 'bg-white text-ink group-hover:bg-canvas'
							]}
						>
							{@render NavGlyph(item.icon)}
						</span>
						<span class="md:sr-only">{item.label}</span>
					</a>
				</li>
			{/each}
		</ul>
		<span
			class="hidden size-12 place-items-center rounded-pill bg-lemon font-display text-lg font-semibold md:grid"
			role="img"
			aria-label={`Tài khoản: ${accountLabel}`}
			title={accountLabel}
		>{initial}</span>
	</nav>
	<div class="min-w-0">
		<header class="flex items-center justify-between gap-4 px-5 pt-5 md:px-8 md:pt-8">
			<p class="min-w-0 truncate font-display text-2xl font-semibold tracking-tight md:text-3xl">{greeting}</p>
			<Button
				variant="ghost"
				size="icon"
				onclick={() => {
					persistOnClose = false;
					helpOpen = true;
				}}
				aria-label="Mở hướng dẫn sử dụng"
				disabled={saving}
				class="app-help size-11 shrink-0 rounded-pill bg-white font-semibold shadow-soft hover:bg-white hover:enabled:bg-canvas"
			>?</Button>
		</header>
		<main class="px-5 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-12">
			{@render children()}
		</main>
	</div>
	<StepGuide open={helpOpen} onclose={closeGuide} />
</div>
</BitsConfig>

{#snippet NavGlyph(name: string)}
	<svg
		aria-hidden="true"
		width="22"
		height="22"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	>
		{#if name === 'today'}
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3 2" />
		{:else if name === 'history'}
			<path d="M3 12a9 9 0 1 0 3-6.7" />
			<path d="M3 5v4h4" />
			<path d="M12 8v4l2.5 2.5" />
		{:else if name === 'stats'}
			<path d="M4 20V10" />
			<path d="M9 20V4" />
			<path d="M14 20v-7" />
			<path d="M19 20V8" />
		{:else if name === 'payables'}
			<rect x="4" y="5" width="16" height="16" rx="2" />
			<path d="M8 3v4M16 3v4M4 10h16M8 15l2 2 5-4" />
		{:else}
			<circle cx="12" cy="12" r="3" />
			<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
		{/if}
	</svg>
{/snippet}
