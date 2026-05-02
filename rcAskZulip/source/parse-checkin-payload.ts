/* eslint-disable @typescript-eslint/naming-convention -- field names match API JSON */
export type CheckinItem = {
	readonly topic: string;
	readonly name: string;
	readonly user_id: number;
	readonly timestamp: number;
	readonly topic_subject: string;
	readonly preview: string;
	readonly avatar_url: string;
	readonly checkin_url: string;
	readonly dm_url: string;
	readonly suggested_message: string;
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Accept JSON numbers and numeric strings (some serializers use strings for ids). */
function readFiniteNumber(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return value;
	}

	if (typeof value === 'string' && value.trim() !== '') {
		const n = Number(value);
		if (Number.isFinite(n)) {
			return n;
		}
	}

	return undefined;
}

function readOptionalString(value: unknown, defaultValue = ''): string {
	return typeof value === 'string' ? value : defaultValue;
}

function normalizeCheckinEntry(
	raw: unknown,
	topic: string,
): CheckinItem | undefined {
	if (!isPlainRecord(raw)) {
		return undefined;
	}

	const name = readOptionalString(raw['name']);
	if (name === '') {
		return undefined;
	}

	const userId = readFiniteNumber(raw['user_id']);
	const timestamp = readFiniteNumber(raw['timestamp']);
	if (userId === undefined || timestamp === undefined) {
		return undefined;
	}

	return {
		topic,
		name,
		user_id: userId,
		timestamp,
		topic_subject: readOptionalString(raw['topic_subject'], name),
		preview: readOptionalString(raw['preview']),
		avatar_url: readOptionalString(raw['avatar_url']),
		checkin_url: readOptionalString(raw['checkin_url']),
		dm_url: readOptionalString(raw['dm_url']),
		suggested_message: readOptionalString(raw['suggested_message']),
	};
}

/** Keep only entries whose values are arrays (topic/channel bucket → rows). */
function pickArrayValues(
	record: Record<string, unknown>,
): Record<string, unknown[]> {
	return Object.fromEntries(
		Object.entries(record).filter((entry): entry is [string, unknown[]] =>
			Array.isArray(entry[1]),
		),
	);
}

/**
 * Resolves `{ "TopicA": [...], "TopicB": [...] }` even when the same object also
 * has metadata keys, or when buckets live under `items` / `data` / `pairs` / etc.
 */
function extractTopicArraysMap(payload: Record<string, unknown>): {
	readonly map: Record<string, unknown[]>;
	readonly invalidShape: boolean;
} {
	if (Object.keys(payload).length === 0) {
		return {map: {}, invalidShape: false};
	}

	const direct = pickArrayValues(payload);
	if (Object.keys(direct).length > 0) {
		const hadNonArrayKeys =
			Object.keys(payload).length > Object.keys(direct).length;
		return {map: direct, invalidShape: hadNonArrayKeys};
	}

	for (const key of ['pairs', 'data', 'items', 'topics', 'checkins'] as const) {
		const inner = payload[key];
		if (!isPlainRecord(inner)) {
			continue;
		}

		const innerMap = pickArrayValues(inner);
		if (Object.keys(innerMap).length > 0) {
			const hadNonArrayInner =
				Object.keys(inner).length > Object.keys(innerMap).length;
			return {map: innerMap, invalidShape: hadNonArrayInner};
		}
	}

	return {map: {}, invalidShape: true};
}

/** API body: topic/channel bucket → array of Zulip-style check-in objects (possibly wrapped). */
export function parseTopicKeyedCheckins(payload: unknown): {
	readonly items: CheckinItem[];
	readonly invalidShape: boolean;
} {
	if (!isPlainRecord(payload)) {
		return {items: [], invalidShape: true};
	}

	const {map: topicMap, invalidShape: shapeFlag} =
		extractTopicArraysMap(payload);
	const items: CheckinItem[] = [];

	for (const [topic, rows] of Object.entries(topicMap)) {
		for (const raw of rows) {
			const item = normalizeCheckinEntry(raw, topic);
			if (item !== undefined) {
				items.push(item);
			}
		}
	}

	return {items, invalidShape: shapeFlag};
}
