#!/usr/bin/env node
import process from 'node:process';
import React from 'react';
import {render} from 'ink';
import App from './app.js';

const {waitUntilExit} = render(<App />, {
	interactive: true,
	alternateScreen: true,
});

// Without a TTY stdin, Ink never enables raw mode, so the loop can go idle as soon as
// `fetch` finishes and Node emits `beforeExit`—Ink then unmounts before you read the error.
const holdOpen = process.stdin.isTTY
	? undefined
	: setInterval(() => {
			/* Keep process alive for the error frame. */
	  }, 86_400_000);

try {
	await waitUntilExit();
} catch (error: unknown) {
	console.error(error);
	process.exitCode = 1;
} finally {
	if (holdOpen !== undefined) {
		clearInterval(holdOpen);
	}
}
