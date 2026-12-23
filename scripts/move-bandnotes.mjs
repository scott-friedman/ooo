#!/usr/bin/env node
/**
 * Give the band page a new random password, and move its live data to it.
 *
 *   node scripts/move-bandnotes.mjs
 *
 * Asks for the current password, copies everything to the new address, checks
 * the copy, and only then deletes the old one. Prints the new password once:
 * send it to the band. Run it when nobody is editing the page.
 */
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { isDeepStrictEqual } from 'node:util';
import { deriveSlug } from './seed-bandnotes.mjs';

const DB_URL = 'https://scottfriedman-f400d-default-rtdb.firebaseio.com';
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alikes

/** Five groups of four, about 99 bits. */
export function newPassword() {
    return Array.from({ length: 5 }, () =>
        Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');
}

export async function moveBand(oldPassword, password, request = fetch) {
    const call = async (method, pw, body) => {
        const res = await request(`${DB_URL}/bandnotes/${deriveSlug(pw)}.json`, {
            method, body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`${method} failed: HTTP ${res.status}`);
        return res.json();
    };
    const tree = await call('GET', oldPassword);
    if (!tree?.meta) throw new Error('nothing found: check the current password');
    if (await call('GET', password) !== null) throw new Error('the new address is already in use');
    await call('PUT', password, tree);
    if (!isDeepStrictEqual(await call('GET', password), tree)) {
        throw new Error('the copy does not match, so the old data was kept');
    }
    if (!isDeepStrictEqual(await call('GET', oldPassword), tree)) {
        await call('DELETE', password);
        throw new Error('someone edited the page during the move, so nothing changed: try again');
    }
    await call('DELETE', oldPassword);
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const current = await ask.question('Current band password: ');
    ask.close();
    const password = newPassword();
    try {
        await moveBand(current, password);
        console.log(`\nDone. New band password: ${password}\nPage: https://old.scottfriedman.ooo/surflater/`);
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}
