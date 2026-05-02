/* eslint-disable @typescript-eslint/naming-convention -- fixtures use API snake_case keys */
import test from 'ava';
import {parseTopicKeyedCheckins} from './parse-checkin-payload.js';

function sampleRow(
	overrides: Partial<{
		name: string;
		user_id: number;
		timestamp: number;
		topic_subject: string;
		preview: string;
		avatar_url: string;
		checkin_url: string;
		dm_url: string;
		suggested_message: string;
	}> = {},
) {
	return {
		name: 'Alice',
		user_id: 1,
		timestamp: 1000,
		topic_subject: 'Alice',
		preview: 'Hello',
		avatar_url: 'https://a.example/1.png',
		checkin_url: 'https://zulip.example/c',
		dm_url: 'https://zulip.example/d',
		suggested_message: 'Hey!',
		...overrides,
	};
}

test('parseTopicKeyedCheckins: non-object payload is invalid', t => {
	const r = parseTopicKeyedCheckins(null);
	t.true(r.invalidShape);
	t.deepEqual(r.items, []);
});

test('parseTopicKeyedCheckins: array top-level is invalid', t => {
	const r = parseTopicKeyedCheckins([sampleRow()]);
	t.true(r.invalidShape);
	t.deepEqual(r.items, []);
});

test('parseTopicKeyedCheckins: flattens topic keys into items with topic', t => {
	const a = sampleRow({name: 'Alice', user_id: 10});
	const b = sampleRow({name: 'Bob', user_id: 11});
	const c = sampleRow({name: 'Carol', user_id: 12});
	const r = parseTopicKeyedCheckins({
		rust: [a, b],
		go: [c],
	});
	t.false(r.invalidShape);
	t.deepEqual(r.items, [
		{topic: 'rust', ...a},
		{topic: 'rust', ...b},
		{topic: 'go', ...c},
	]);
});

test('parseTopicKeyedCheckins: skips non-array topic values and marks invalid', t => {
	const row = sampleRow({user_id: 99});
	const r = parseTopicKeyedCheckins({
		ok: [row],
		bad: 'not-array',
	});
	t.true(r.invalidShape);
	t.deepEqual(r.items, [{topic: 'ok', ...row}]);
});

test('parseTopicKeyedCheckins: skips malformed entries inside arrays', t => {
	const good = sampleRow({user_id: 1});
	const r = parseTopicKeyedCheckins({
		topicA: [
			good,
			{...sampleRow(), user_id: 'not-a-number'},
			{...sampleRow(), name: 3},
		],
	});
	t.false(r.invalidShape);
	t.deepEqual(r.items, [{topic: 'topicA', ...good}]);
});

test('parseTopicKeyedCheckins: unwraps topic map under items', t => {
	const row = sampleRow({user_id: 5});
	const r = parseTopicKeyedCheckins({items: {batch: [row]}});
	t.false(r.invalidShape);
	t.deepEqual(r.items, [{topic: 'batch', ...row}]);
});

test('parseTopicKeyedCheckins: coerces numeric user_id and timestamp strings', t => {
	const row = {
		...sampleRow(),
		user_id: '1021178',
		timestamp: '1777578503',
	};
	const r = parseTopicKeyedCheckins({t: [row]});
	t.false(r.invalidShape);
	t.deepEqual(r.items, [
		{topic: 't', ...sampleRow({user_id: 1_021_178, timestamp: 1_777_578_503})},
	]);
});

test('parseTopicKeyedCheckins: ignores non-array metadata keys beside buckets', t => {
	const row = sampleRow({user_id: 7});
	const r = parseTopicKeyedCheckins({
		Other: [row],
		generated_at: '2026-05-01',
	});
	t.true(r.invalidShape);
	t.deepEqual(r.items, [{topic: 'Other', ...row}]);
});

test('parseTopicKeyedCheckins: empty object is valid with no items', t => {
	const r = parseTopicKeyedCheckins({});
	t.false(r.invalidShape);
	t.deepEqual(r.items, []);
});
