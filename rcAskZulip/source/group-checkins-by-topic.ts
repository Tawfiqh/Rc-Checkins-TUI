import type {CheckinItem} from './parse-checkin-payload.js';

export type TopicGroup = {
	readonly topic: string;
	readonly items: readonly CheckinItem[];
};

/** One group per distinct `topic`, in first-seen order (matches flattened API walk order). */
export function groupCheckinsByTopicInFirstSeenOrder(
	items: readonly CheckinItem[],
): TopicGroup[] {
	const byTopic = new Map<string, CheckinItem[]>();
	const order: string[] = [];

	for (const item of items) {
		if (!byTopic.has(item.topic)) {
			order.push(item.topic);
			byTopic.set(item.topic, []);
		}

		byTopic.get(item.topic)!.push(item);
	}

	return order.map(topic => ({
		topic,
		items: byTopic.get(topic)!,
	}));
}
