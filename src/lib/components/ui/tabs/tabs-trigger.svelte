<script lang="ts">
	import { Tabs as TabsPrimitive } from "bits-ui";
	import { cn } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: TabsPrimitive.TriggerProps = $props();
</script>

<TabsPrimitive.Trigger
	bind:ref
	data-slot="tabs-trigger"
	class={cn(
		"rounded-lg py-2 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 data-[state=inactive]:text-muted data-[state=inactive]:hover:text-ink data-active:bg-ink data-active:text-white",
		className
	)}
	{...restProps}
/>
