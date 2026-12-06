/** Notes used most often (ties: most recent first), trimmed and de-duplicated case-insensitively. */
export function recentNotes(items: { note: string | null; created_at: string }[], limit = 5): string[] {
	const byKey = new Map<string, { note: string; count: number; last: string }>();
	for (const { note, created_at } of items) {
		const text = note?.trim();
		if (!text) continue;
		const key = text.toLocaleLowerCase('vi');
		const seen = byKey.get(key);
		if (!seen) byKey.set(key, { note: text, count: 1, last: created_at });
		else {
			seen.count++;
			// Keep the spelling of the latest use.
			if (created_at > seen.last) Object.assign(seen, { note: text, last: created_at });
		}
	}
	return [...byKey.values()]
		.sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
		.slice(0, limit)
		.map((n) => n.note);
}
