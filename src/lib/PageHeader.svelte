<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		context?: string;
		/** Công cụ bên phải tiêu đề (ví dụ bộ chuyển vòng); xuống dòng toàn chiều rộng trên mobile. */
		children?: Snippet;
	}

	let { title, context, children }: Props = $props();
</script>

<header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 md:pr-14 lg:pr-0">
	<!-- pr-14 chừa chỗ cho nút hướng dẫn nổi ở góc phải; từ md công cụ lên cùng hàng nên header chừa thay. -->
	<div class="min-w-0 flex-1 pr-14 md:pr-0">
		<h1 class="page-title">{title}</h1>
		{#if context}<p class="page-context mt-1">{context}</p>{/if}
	</div>
	{#if children}<div class="w-full md:w-auto">{@render children()}</div>{/if}
</header>
