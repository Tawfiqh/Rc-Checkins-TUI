export const topicsPageSize = 8;

export type TopicsPage<T> = {
	slice: T[];
	totalPages: number;
	pageIndex: number;
};

export function getTopicsPage<T>(
	items: unknown,
	pageIndex: number,
	pageSize: number = topicsPageSize,
): TopicsPage<T> {
	const list: T[] = Array.isArray(items) ? (items as T[]) : [];
	const totalPages = list.length === 0 ? 1 : Math.ceil(list.length / pageSize);
	const maxPage = Math.max(0, totalPages - 1);
	const safeIndex = Math.min(Math.max(0, pageIndex), maxPage);
	const start = safeIndex * pageSize;
	const slice = list.slice(start, start + pageSize);
	return {slice, totalPages, pageIndex: safeIndex};
}

export function nextPageIndex(current: number, totalPages: number): number {
	return Math.min(current + 1, Math.max(0, totalPages - 1));
}

export function previousPageIndex(current: number): number {
	return Math.max(current - 1, 0);
}
