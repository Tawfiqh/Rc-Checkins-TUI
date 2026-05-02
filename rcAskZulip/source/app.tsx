import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Box, Text, useApp, useInput, useStdin, useStdout, type Key} from 'ink';
import {ScrollView, type ScrollViewRef} from 'ink-scroll-view';
import {groupCheckinsByTopicInFirstSeenOrder} from './group-checkins-by-topic.js';
import {
	parseTopicKeyedCheckins,
	type CheckinItem,
} from './parse-checkin-payload.js';

type PanelFocus = 'categories' | 'people';

async function loadFromApi(): Promise<{
	readonly items: CheckinItem[];
	readonly invalidShape: boolean;
}> {
	const response = await fetch('http://localhost:8000/api/checkin-pair');
	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}

	const payload: unknown = await response.json();
	return parseTopicKeyedCheckins(payload);
}

/** Rows reserved for greeting, borders, and footer hints (not inside the scroll viewport). */
const reservedRows = 8;

function scrollItemIntoView(view: ScrollViewRef, index: number): void {
	const pos = view.getItemPosition(index);
	if (pos === null) {
		return;
	}

	const viewportHeight = view.getViewportHeight();
	let offset = view.getScrollOffset();
	const itemTop = pos.top;
	const itemBottom = pos.top + pos.height;
	const viewBottom = offset + viewportHeight;

	if (itemTop < offset) {
		offset = itemTop;
	} else if (itemBottom > viewBottom) {
		offset = itemBottom - viewportHeight;
	}

	const bottom = view.getBottomOffset();
	const clamped = Math.max(0, Math.min(offset, bottom));
	view.scrollTo(clamped);
}

function applyPeoplePanelScroll(view: ScrollViewRef, key: Key): void {
	if (key.upArrow) {
		view.scrollBy(-1);
	}

	if (key.downArrow) {
		view.scrollBy(1);
	}

	if (key.pageUp) {
		const height = view.getViewportHeight() || 1;
		view.scrollBy(-height);
	}

	if (key.pageDown) {
		const height = view.getViewportHeight() || 1;
		view.scrollBy(height);
	}
}

export default function App() {
	const [data, setData] = useState<CheckinItem[]>();
	const [error, setError] = useState<string>();
	const [peopleScrollOffset, setPeopleScrollOffset] = useState(0);
	const [selectedTopicIndex, setSelectedTopicIndex] = useState(0);
	const [panelFocus, setPanelFocus] = useState<PanelFocus>('categories');
	const categoryScrollRef = useRef<ScrollViewRef>(null);
	const peopleScrollRef = useRef<ScrollViewRef>(null);
	const {stdout} = useStdout();
	const {isRawModeSupported} = useStdin();
	const {exit} = useApp();

	const topicGroups = useMemo(
		() => groupCheckinsByTopicInFirstSeenOrder(data ?? []),
		[data],
	);

	const selectedGroup = topicGroups[selectedTopicIndex];
	const selectedItems: readonly CheckinItem[] = selectedGroup?.items ?? [];

	const scrollHeight = useMemo(() => {
		const rows = stdout?.rows ?? 24;
		return Math.max(8, rows - reservedRows);
	}, [stdout?.rows]);

	useEffect(() => {
		let cancelled = false;

		void (async () => {
			try {
				const {items, invalidShape} = await loadFromApi();
				if (!cancelled) {
					setData(items);
					if (invalidShape) {
						setError(
							'API body must be a JSON object: topic name → array of check-ins',
						);
					}
				}
			} catch (error_: unknown) {
				if (!cancelled) {
					setError(error_ instanceof Error ? error_.message : String(error_));
				}
			}
		})();

		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		const handleResize = () => {
			categoryScrollRef.current?.remeasure();
			peopleScrollRef.current?.remeasure();
		};

		stdout?.on('resize', handleResize);
		return () => {
			stdout?.off('resize', handleResize);
		};
	}, [stdout]);

	useEffect(() => {
		if (topicGroups.length === 0) {
			return;
		}

		setSelectedTopicIndex(index => Math.min(index, topicGroups.length - 1));
	}, [topicGroups.length]);

	useEffect(() => {
		if (data !== undefined && data.length > 0) {
			queueMicrotask(() => {
				setSelectedTopicIndex(0);
				setPanelFocus('categories');
				categoryScrollRef.current?.scrollToTop();
				peopleScrollRef.current?.scrollToTop();
				setPeopleScrollOffset(0);
			});
		}
	}, [data]);

	useEffect(() => {
		queueMicrotask(() => {
			peopleScrollRef.current?.scrollToTop();
			setPeopleScrollOffset(0);
		});
	}, [selectedTopicIndex]);

	useEffect(() => {
		const view = categoryScrollRef.current;
		if (view === null || topicGroups.length === 0) {
			return;
		}

		queueMicrotask(() => {
			scrollItemIntoView(view, selectedTopicIndex);
		});
	}, [selectedTopicIndex, topicGroups]);

	const listActive = data !== undefined && data.length > 0;

	useInput(
		(input, key) => {
			if (error !== undefined && input === 'q' && !key.ctrl && !key.meta) {
				exit();
				return;
			}

			if (key.tab) {
				setPanelFocus(f => (f === 'categories' ? 'people' : 'categories'));
				return;
			}

			if (key.leftArrow && panelFocus === 'people') {
				setPanelFocus('categories');
				return;
			}

			if (key.rightArrow && panelFocus === 'categories') {
				setPanelFocus('people');
				return;
			}

			if (panelFocus === 'categories') {
				if (!listActive) {
					return;
				}

				if (key.upArrow) {
					setSelectedTopicIndex(i => Math.max(0, i - 1));
				}

				if (key.downArrow) {
					setSelectedTopicIndex(i =>
						Math.min(Math.max(0, topicGroups.length - 1), i + 1),
					);
				}

				return;
			}

			const view = peopleScrollRef.current;
			if (view === null) {
				return;
			}

			applyPeoplePanelScroll(view, key);
		},
		{
			// Raw mode only when stdin supports it; otherwise `setRawMode(true)` throws and
			// Ink unmounts before the API error can render. When raw mode is on, stdin stays
			// ref'd so Node does not go idle right after `fetch` settles (which would fire
			// `beforeExit` and tear the app down).
			isActive: isRawModeSupported,
		},
	);

	const categoryBorder = panelFocus === 'categories' ? 'cyan' : 'gray';
	const peopleBorder = panelFocus === 'people' ? 'cyan' : 'gray';

	return (
		<Box flexDirection="column">
			{data === undefined && error === undefined && (
				<Box marginBottom={1}>
					<Text dimColor>
						Connecting to http://localhost:8000/api/checkin-pair …
					</Text>
				</Box>
			)}

			{error !== undefined && (
				<Box flexDirection="column" marginBottom={1}>
					<Text bold color="red">
						Could not load check-ins
					</Text>
					<Text color="yellow">{error}</Text>
					<Text dimColor>
						Start the server on port 8000 (or fix the URL), then run this CLI
						again. Press Ctrl+C to quit
						{isRawModeSupported ? ' or q to exit.' : '.'}
					</Text>
				</Box>
			)}

			{data !== undefined && data.length === 0 && error === undefined && (
				<Text dimColor>No check-in pairs returned.</Text>
			)}

			{listActive && (
				<Box flexDirection="column">
					<Box flexDirection="row" width="100%">
						<Box
							borderStyle="round"
							borderColor={categoryBorder}
							flexDirection="column"
							height={scrollHeight}
							width="36%"
							paddingX={1}
						>
							<Box marginBottom={1}>
								<Text bold={panelFocus === 'categories'}>Categories</Text>
							</Box>
							<ScrollView ref={categoryScrollRef} flexGrow={1}>
								{topicGroups.map((group, index) => {
									const isSelected = index === selectedTopicIndex;
									return (
										<Box key={group.topic}>
											<Text
												bold={isSelected}
												color={isSelected ? 'green' : undefined}
												dimColor={!isSelected}
											>
												{isSelected ? '› ' : '  '}
												{group.topic}{' '}
												<Text dimColor>({group.items.length})</Text>
											</Text>
										</Box>
									);
								})}
							</ScrollView>
						</Box>
						<Box
							borderStyle="round"
							borderColor={peopleBorder}
							flexDirection="column"
							flexGrow={1}
							height={scrollHeight}
							marginLeft={1}
							paddingX={1}
						>
							<Box marginBottom={1} flexDirection="column">
								<Text bold={panelFocus === 'people'}>People & check-ins</Text>
								{selectedGroup !== undefined && (
									<Text dimColor wrap="truncate">
										{selectedGroup.topic} · {selectedItems.length} in this
										category
									</Text>
								)}
							</Box>
							<ScrollView
								ref={peopleScrollRef}
								flexGrow={1}
								onScroll={setPeopleScrollOffset}
							>
								{selectedItems.map(item => (
									<Box
										key={`${item.topic}:${item.user_id}:${item.timestamp}`}
										flexDirection="column"
										marginBottom={1}
									>
										<Text>
											<Text bold color="green">
												•{' '}
											</Text>
											{item.name}
										</Text>
										<Text dimColor wrap="wrap">
											{item.preview}
										</Text>
									</Box>
								))}
							</ScrollView>
						</Box>
					</Box>
					<Box marginTop={1}>
						<Text dimColor>
							Tab / ←→ focus · ↑↓{' '}
							{panelFocus === 'categories'
								? 'change category'
								: 'scroll people'}
							{' · '}
							PgUp/PgDn page (people) · offset {peopleScrollOffset}
						</Text>
					</Box>
				</Box>
			)}
		</Box>
	);
}
