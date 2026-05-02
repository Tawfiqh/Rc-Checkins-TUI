/* eslint-disable @typescript-eslint/naming-convention -- CheckinItem uses API snake_case */
import test from 'ava';
import {groupCheckinsByTopicInFirstSeenOrder} from './group-checkins-by-topic.js';
import type {CheckinItem} from './parse-checkin-payload.js';

function item(
	partial: Partial<CheckinItem> & Pick<CheckinItem, 'topic' | 'name'>,
): CheckinItem {
	return {
		topic: partial.topic,
		name: partial.name,
		user_id: partial.user_id ?? 1,
		timestamp: partial.timestamp ?? 0,
		topic_subject: partial.topic_subject ?? partial.name,
		preview: partial.preview ?? '',
		avatar_url: partial.avatar_url ?? '',
		checkin_url: partial.checkin_url ?? '',
		dm_url: partial.dm_url ?? '',
		suggested_message: partial.suggested_message ?? '',
	};
}

test('groupCheckinsByTopicInFirstSeenOrder: empty', t => {
	t.deepEqual(groupCheckinsByTopicInFirstSeenOrder([]), []);
});

test('groupCheckinsByTopicInFirstSeenOrder: single topic', t => {
	const rows = [item({topic: 'A', name: 'u1'}), item({topic: 'A', name: 'u2'})];
	const g = groupCheckinsByTopicInFirstSeenOrder(rows);
	t.is(g.length, 1);
	t.is(g[0]!.topic, 'A');
	t.is(g[0]!.items.length, 2);
	t.is(g[0]!.items[0]!.name, 'u1');
});

test('groupCheckinsByTopicInFirstSeenOrder: order is first-seen topic', t => {
	const rows = [
		item({topic: 'B', name: 'b1'}),
		item({topic: 'A', name: 'a1'}),
		item({topic: 'B', name: 'b2'}),
	];
	const g = groupCheckinsByTopicInFirstSeenOrder(rows);
	t.deepEqual(
		g.map(x => x.topic),
		['B', 'A'],
	);
	t.is(g[0]!.items.length, 2);
	t.is(g[1]!.items.length, 1);
});
