<script lang="ts">
	import { navigating } from '$app/state';

	// `$app/state` navigating is always an object; `to` is non-null only while a navigation is in flight.
	const isLoading = $derived(navigating.to !== null);
	let show = $state(false);

	// Chỉ hiện khi chuyển trang mất hơn 150ms (tránh nháy với trang tải nhanh); ẩn ngay khi xong.
	$effect(() => {
		if (!isLoading) {
			show = false;
			return;
		}
		const t = setTimeout(() => (show = true), 150);
		return () => clearTimeout(t);
	});
</script>

{#if show}
	<div class="progress-bar" aria-hidden="true">
		<div class="progress-bar-inner"></div>
	</div>
{/if}

<style>
/* Thanh loading khi chuyển trang (ProgressBar.svelte) */
.progress-bar {
	position: fixed;
	inset-inline: 0;
	top: 0;
	height: 3px;
	z-index: 60;
	overflow: hidden;
	background: transparent;
}
.progress-bar-inner {
	height: 100%;
	width: 35%;
	border-radius: 0 999px 999px 0;
	background: var(--color-surplus);
	animation: dsh-progress 1.1s ease-in-out infinite;
}
@keyframes dsh-progress {
	0% {
		transform: translateX(-100%);
		opacity: 1;
	}
	100% {
		transform: translateX(400%);
		opacity: 0.85;
	}
}
@media (prefers-reduced-motion: reduce) {
	.progress-bar-inner {
		width: 100%;
		border-radius: 0;
		animation: progress-pulse 1.2s ease-in-out infinite;
	}
}
@keyframes progress-pulse {
	50% { opacity: 0.4; }
}
</style>
