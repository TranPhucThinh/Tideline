<script lang="ts">
	// Hướng dẫn từng bước cho người dùng mới, hiển thị dạng modal 1 lần đầu.
	// Mở lại bất cứ lúc nào qua nút (?) cuối thanh điều hướng (góc trên phải trên mobile).

	let { open = false, onclose }: { open?: boolean; onclose?: () => void } = $props();

	type Step = {
		title: string;
		body: string;
		icon: string;
	};

	const steps: Step[] = [
		{
			title: 'Chào mừng đến với Tideline',
			body: 'Mỗi ngày bạn có một hạn mức chi. Ngày nào chi ít hơn, phần dư được cộng sang ngày sau; chi quá thì phần thiếu trừ vào ngày sau. Sang vòng mới, số dư bắt đầu lại từ đầu.',
			icon: 'wave'
		},
		{
			title: 'Trang “Hôm nay”',
			body: 'Thẻ vàng cho biết hôm nay còn chi được bao nhiêu; số chuyển đỏ khi đã vượt. Dòng gợi ý phía trên cho biết mỗi ngày nên chi tối đa bao nhiêu để hết vòng không bị âm.',
			icon: 'today'
		},
		{
			title: 'Ghi khoản chi hoặc thu',
			body: 'Bấm “Chi” hoặc “Thu”, nhập số tiền bằng bàn phím số (trên máy tính có thể gõ phím số và Enter). Chọn nhanh ghi chú hay dùng bằng các chip, rồi bấm nút lưu ở cuối.',
			icon: 'plus'
		},
		{
			title: 'Sửa hoặc xoá khoản',
			body: 'Trong danh sách khoản của ngày, bấm biểu tượng bút để sửa số tiền và ghi chú, hoặc thùng rác để xoá (có hỏi lại trước khi xoá). Dùng hai mũi tên trên thanh ngày để xem ngày khác.',
			icon: 'edit'
		},
		{
			title: 'Khoản phải trả',
			body: 'Theo dõi trả góp, trả sau và dịch vụ định kỳ theo kỳ lương, để biết sau các khoản này còn lại bao nhiêu. Khoản nào bạn trả từ tiền chi tiêu sẽ được nhắc ngay khi ghi khoản chi.',
			icon: 'payables'
		},
		{
			title: 'Lịch sử và Thống kê',
			body: '“Lịch sử” liệt kê hạn mức, số đã chi và số dư từng ngày của vòng. “Thống kê” tóm tắt số dư, tổng chi, ngày chi nhiều và ít nhất, kèm biểu đồ chấm theo ngày. Hai mũi tên trên thanh đen chuyển sang vòng khác.',
			icon: 'stats'
		},
		{
			title: 'Điều chỉnh trong “Cài đặt”',
			body: 'Đổi hạn mức mỗi ngày hoặc ngày bắt đầu vòng chi tiêu (ví dụ ngày nhận lương). Bạn có thể mở lại hướng dẫn này bất cứ lúc nào bằng nút (?).',
			icon: 'settings'
		}
	];

	let index = $state(0);
	let isOpen = $state(false);

	// Đồng bộ khi prop `open` chuyển thành true: reset bước về đầu và mở modal.
	$effect(() => {
		if (open) {
			index = 0;
			isOpen = true;
		}
	});

	const current = $derived(steps[index]);
	const isLast = $derived(index === steps.length - 1);

	// Bấm Escape để đóng khi modal đang mở.
	$effect(() => {
		if (!isOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') close();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	function next() {
		if (index < steps.length - 1) index += 1;
	}

	function close() {
		isOpen = false;
		onclose?.();
	}

	function closeFromBackdrop(e: MouseEvent) {
		// Chỉ đóng khi bấm vào chính backdrop (x = 50% vùng xám), không phải bấm trong hộp.
		if (e.target === e.currentTarget) close();
	}
</script>

<!-- Modal overlay -->
{#if isOpen}
	<div
		class="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 sm:items-center"
		role="dialog"
		aria-modal="true"
		aria-label="Hướng dẫn sử dụng"
		tabindex="-1"
		onclick={closeFromBackdrop}
		onkeydown={(event) => {
			if (event.key === 'Escape') close();
		}}
	>
		<div
			class="ui-dialog rounded-b-none pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-panel mx-auto w-full max-w-[430px] px-6 pt-6"
		>
			<!-- Header: icon + step indicator -->
			<div class="flex items-center justify-between">
				{@render StepIcon({ name: current.icon })}
				<span class="text-sm font-medium text-muted tabular-nums">
					{index + 1} / {steps.length}
				</span>
			</div>

			<!-- Dot indicator -->
			<div class="mt-3 flex items-center gap-1.5" aria-hidden="true">
				{#each steps as _, i (i)}
					<span
						class="h-1.5 rounded-full transition-[width,background-color] duration-200 {i === index ? 'w-6 bg-ink' : 'w-1.5 bg-line'}"
					></span>
				{/each}
			</div>

			<h2 class="section-title mt-6">{current.title}</h2>
			<p class="mt-2 text-sm leading-relaxed text-muted">{current.body}</p>

			<!-- Footer buttons -->
			<div class="mt-6 flex items-center gap-3">
				{#if index > 0}
					<button
						type="button"
						onclick={() => (index -= 1)}
						class="ui-button ui-button-secondary text-sm"
					>
						Quay lại
					</button>
				{:else}
					<span class="flex-1"></span>
				{/if}

				<button
					type="button"
					onclick={isLast ? close : next}
					class="ui-button ui-button-primary flex-1"
				>
					{isLast ? 'Bắt đầu dùng' : 'Tiếp theo'}
				</button>

				<button
					type="button"
					onclick={close}
					class="rounded-full px-3 py-3 text-sm font-medium text-muted hover:text-ink"
				>
					Bỏ qua
				</button>
			</div>
		</div>
	</div>
{/if}

{#snippet StepIcon(opts: { name: string })}
	{@const { name } = opts}
	<span class="rounded-full bg-canvas p-3 text-ink">
		<svg
			width="24"
			height="24"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			{#if name === 'wave'}
				<path d="M12 5v14" />
				<path d="M8 8l4-3 8 2.5" />
				<path d="M8 16l4 3" />
				<path d="M5 9l-2 3 2 3" />
				<path d="M19 9l2 3-2 3" />
			{:else if name === 'today'}
				<circle cx="12" cy="13" r="8" />
				<path d="M12 8v5l3 2" />
				<path d="M5 3 4 4" />
				<path d="M19 3l1 1" />
			{:else if name === 'plus'}
				<circle cx="12" cy="12" r="9" />
				<path d="M12 8v8" />
				<path d="M8 12h8" />
			{:else if name === 'edit'}
				<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
				<path d="m13.5 6.5 4 4" />
			{:else if name === 'payables'}
				<rect x="4" y="5" width="16" height="16" rx="3" />
				<path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" />
			{:else if name === 'stats'}
				<path d="M4 20V10" />
				<path d="M9 20V4" />
				<path d="M14 20v-7" />
				<path d="M19 20V8" />
			{:else}
				<circle cx="12" cy="12" r="3" />
				<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
			{/if}
		</svg>
	</span>
{/snippet}
