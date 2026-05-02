import test from 'ava';
import {
	getTopicsPage,
	nextPageIndex,
	previousPageIndex,
	topicsPageSize,
} from './paging.js';

test('getTopicsPage: empty list uses one page', t => {
	const r = getTopicsPage([], 0);
	t.is(r.totalPages, 1);
	t.is(r.pageIndex, 0);
	t.deepEqual(r.slice, []);
});

test('getTopicsPage: non-array payload is treated as empty', t => {
	const r = getTopicsPage({pairs: [1, 2]}, 0);
	t.is(r.totalPages, 1);
	t.is(r.pageIndex, 0);
	t.deepEqual(r.slice, []);
});

test('getTopicsPage: single page fits all items', t => {
	const items = [
		{id: 1, name: 'a'},
		{id: 2, name: 'b'},
	];
	const r = getTopicsPage(items, 0, 10);
	t.is(r.totalPages, 1);
	t.is(r.slice.length, 2);
});

test('getTopicsPage: clamps high page index', t => {
	const items = Array.from({length: 20}, (_, i) => ({
		id: i,
		name: String(i),
	}));
	const r = getTopicsPage(items, 999, topicsPageSize);
	t.is(r.totalPages, 3);
	t.is(r.pageIndex, 2);
	t.is(r.slice.length, 4);
});

test('getTopicsPage: second page slice', t => {
	const items = Array.from({length: 10}, (_, i) => i);
	const r = getTopicsPage(items, 1, 4);
	t.is(r.totalPages, 3);
	t.is(r.pageIndex, 1);
	t.deepEqual(r.slice, [4, 5, 6, 7]);
});

test('nextPageIndex and previousPageIndex', t => {
	t.is(nextPageIndex(0, 3), 1);
	t.is(nextPageIndex(2, 3), 2);
	t.is(previousPageIndex(0), 0);
	t.is(previousPageIndex(2), 1);
});
