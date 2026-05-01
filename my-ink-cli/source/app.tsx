import React, {useEffect, useState} from 'react';
import {Box, Text, useInput} from 'ink';
import {
	getTopicsPage,
	nextPageIndex,
	previousPageIndex,
	topicsPageSize,
} from './paging.js';

type Props = {
	readonly name: string | undefined;
};

type CheckinItem = {
	id: string | number;
	name: string;
};

async function loadFromApi(): Promise<CheckinItem[]> {
	const response = await fetch('http://localhost:8000/api/checkin-pair');
	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}

	return (await response.json()) as CheckinItem[];
}

export default function App({name = 'Stranger'}: Props) {
	const [data, setData] = useState<CheckinItem[]>();
	const [error, setError] = useState<string>();
	const [pageIndex, setPageIndex] = useState(0);

	useEffect(() => {
		let cancelled = false;

		void (async () => {
			try {
				const result = await loadFromApi();
				if (!cancelled) {
					setData(result);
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
		if (data === undefined) {
			return;
		}

		const totalPages =
			data.length === 0 ? 1 : Math.ceil(data.length / topicsPageSize);
		setPageIndex(i => Math.min(i, Math.max(0, totalPages - 1)));
	}, [data]);

	const topicsPage =
		data === undefined
			? undefined
			: getTopicsPage(data, pageIndex, topicsPageSize);

	useInput(
		(_input, key) => {
			if (topicsPage === undefined || data === undefined || data.length === 0) {
				return;
			}

			const {totalPages} = topicsPage;

			if (key.pageDown) {
				setPageIndex(i => nextPageIndex(i, totalPages));
			}

			if (key.pageUp) {
				setPageIndex(i => previousPageIndex(i));
			}

			if (key.end) {
				setPageIndex(Math.max(0, totalPages - 1));
			}

			if (key.home) {
				setPageIndex(0);
			}
		},
		{isActive: data !== undefined && data.length > 0},
	);

	return (
		<Box flexDirection="column">
			<Box flexDirection="row" flexWrap="wrap">
				<Text>
					Hello, <Text color="red">{name} !!</Text>
				</Text>
				{error !== undefined && <Text color="yellow"> ({error})</Text>}
			</Box>

			{topicsPage !== undefined && (
				<Box flexDirection="column" marginTop={1}>
					{topicsPage.slice.map(item => (
						<Box key={String(item.id)} marginBottom={1}>
							<Text>{item.name}</Text>
						</Box>
					))}
					{topicsPage.totalPages > 1 && (
						<Box marginTop={1}>
							<Text dimColor>
								Page {topicsPage.pageIndex + 1} of {topicsPage.totalPages} ·
								PgUp/PgDn · Home/End
							</Text>
						</Box>
					)}
				</Box>
			)}
		</Box>
	);
}
