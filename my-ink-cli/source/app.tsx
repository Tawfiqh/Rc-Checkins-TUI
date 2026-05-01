import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Box, Text, useInput, useStdout} from 'ink';
import {ScrollView, type ScrollViewRef} from 'ink-scroll-view';
import {
	parseTopicKeyedCheckins,
	type CheckinItem,
} from './parse-checkin-payload.js';

type Props = {
	readonly name: string | undefined;
};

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
const reservedRows = 7;

export default function App({name = 'Stranger'}: Props) {
	const [data, setData] = useState<CheckinItem[]>();
	const [error, setError] = useState<string>();
	const [scrollOffset, setScrollOffset] = useState(0);
	const scrollRef = useRef<ScrollViewRef>(null);
	const {stdout} = useStdout();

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
			scrollRef.current?.remeasure();
		};

		stdout?.on('resize', handleResize);
		return () => {
			stdout?.off('resize', handleResize);
		};
	}, [stdout]);

	useEffect(() => {
		if (data !== undefined && data.length > 0) {
			queueMicrotask(() => {
				scrollRef.current?.scrollToTop();
				setScrollOffset(0);
			});
		}
	}, [data]);

	const listActive = data !== undefined && data.length > 0;

	useInput(
		(_input, key) => {
			const view = scrollRef.current;
			if (view === null) {
				return;
			}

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
		},
		{isActive: listActive},
	);

	return (
		<Box flexDirection="column">
			<Box flexDirection="row" flexWrap="wrap" marginBottom={1}>
				<Text>
					Hello, <Text color="red">{name} !!</Text>
				</Text>
				{error !== undefined && <Text color="yellow"> ({error})</Text>}
			</Box>

			{data !== undefined && data.length === 0 && (
				<Text dimColor>No check-in pairs returned.</Text>
			)}

			{listActive && (
				<Box flexDirection="column">
					<Box
						borderStyle="round"
						borderColor="cyan"
						flexDirection="column"
						height={scrollHeight}
						width="100%"
						paddingX={1}
					>
						<ScrollView ref={scrollRef} flexGrow={1} onScroll={setScrollOffset}>
							{data.map(item => (
								<Box
									key={`${item.topic}:${item.user_id}:${item.timestamp}`}
									flexDirection="column"
									marginBottom={1}
								>
									<Text>
										<Text bold color="green">
											•{' '}
										</Text>
										<Text dimColor>{item.topic}: </Text>
										{item.name}
									</Text>
									<Text dimColor wrap="wrap">
										{item.preview}
									</Text>
								</Box>
							))}
						</ScrollView>
					</Box>
					<Box marginTop={1}>
						<Text dimColor>
							↑↓ line · PgUp/PgDn page · offset {scrollOffset}
						</Text>
					</Box>
				</Box>
			)}
		</Box>
	);
}
