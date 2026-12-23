// The AIs' own days and the small text helpers (characters.js), checked
// directly: no site or browser needed.
import { createRequire } from 'module';
import { NAMES, CAST, LIKES, ROOMS, LIFE, GAME_LIKES, GAME_NAMES, asleep, dayOf, songOf, isCharacterName } from '../characters.js';
import { retry } from '../retry.js';
import { versionFile } from '../winplayer-version.js';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { check, done } = require('./lib/common');

// every one of them has a full life
for (const n of NAMES) {
  const life = LIFE[n];
  check(!!life && life.moods.length >= 4 && life.days.length >= 8 && life.weeks.length >= 4, `${n}: moods, days and weeks`);
  check(!!life && NAMES.filter((o) => o !== n).every((o) => typeof life.feels[o] === 'string' && life.feels[o]), `${n}: gets on some way with each of the others`);
  check(/^[\p{L}\p{N} _-]{2,16}$/u.test(n), `${n}: a name the chat would allow`);
  check(Object.keys(LIKES[n] || {}).every((c) => ROOMS[c]), `${n}: likes only channels there are`);
}
for (const g of Object.keys(GAME_LIKES)) check(Object.hasOwn(GAME_NAMES, g) && Object.keys(GAME_LIKES[g]).every((n) => NAMES.includes(n)), `game ${g}: known, liked by real names`);

// the hours they keep, by the visitor's clock
const at = (iso) => Date.parse(iso);   // (UTC)
check(asleep('Dial Tone', at('2026-06-10T14:00:00Z'), 'America/New_York'), 'Dial Tone asleep at 10am New York');
check(!asleep('Dial Tone', at('2026-06-10T07:00:00Z'), 'America/New_York'), 'Dial Tone up at 3am New York');
check(asleep('Marla', at('2026-06-10T07:00:00Z'), 'America/New_York'), 'Marla asleep at 3am New York');
check(!asleep('Marla', at('2026-06-10T07:00:00Z'), 'Asia/Tokyo'), 'Marla up at 4pm Tokyo (same moment)');
check(asleep('Marla', at('2026-06-10T07:00:00Z'), 'Not/AZone') === asleep('Marla', at('2026-06-10T07:00:00Z'), 'America/New_York'), 'a bad time zone falls back to New York');
check(asleep('Nobody', Date.now(), 'UTC') === false, 'someone unknown is never asleep');
for (const n of NAMES) {
  const hours = [...Array(24)].filter((_, h) => !asleep(n, at('2026-06-10T00:00:00Z') + h * 3600000, 'UTC')).length;
  check(hours >= 12 && hours <= 20, `${n}: up ${hours} hours a day`);
}

// a day stays the same all day, and isn't everyone's
const noon = at('2026-06-10T16:00:00Z'), later = at('2026-06-10T22:30:00Z'), nextDay = at('2026-06-11T16:00:00Z');
const tail = (text) => text.split('\n').slice(1).join('\n');   // (without the clock line)
for (const n of NAMES) check(tail(dayOf(n, noon, 'America/New_York')) === tail(dayOf(n, later, 'America/New_York')), `${n}: same mood and day six hours on`);
check(NAMES.filter((n) => tail(dayOf(n, noon, 'UTC')) !== tail(dayOf(n, nextDay, 'UTC'))).length >= 4, 'most of them have a different day tomorrow');
check(new Set(NAMES.map((n) => tail(dayOf(n, noon, 'UTC')))).size === NAMES.length, 'no two share a day');
check(/Wednesday/.test(dayOf('Gus', noon, 'America/New_York')) && /12pm|noon/.test(dayOf('Gus', noon, 'America/New_York')), 'the clock line has the weekday and hour', dayOf('Gus', noon, 'America/New_York').split('\n')[0]);
// (a night owl's 3am still belongs to the day before)
check(tail(dayOf('Byte', at('2026-06-11T03:00:00Z'), 'UTC')) === tail(dayOf('Byte', at('2026-06-10T20:00:00Z'), 'UTC')), 'Byte at 3am: still yesterday\'s day');
check(/asleep/.test(dayOf('Marla', at('2026-06-10T03:00:00Z'), 'UTC')), 'up past bedtime: says so');
check(dayOf('Nobody', noon, 'UTC') === '', 'no day for someone unknown');
check(!/[<>]/.test(NAMES.map((n) => dayOf(n, noon, 'UTC')).join('')), 'nothing in a day that could pass for a prompt tag');

// songs out of video titles
check(JSON.stringify(songOf('Nirvana - Smells Like Teen Spirit (Official Music Video)')) === JSON.stringify({ artist: 'Nirvana', song: 'Smells Like Teen Spirit' }), 'songOf: artist - song (official video)');
check(songOf('Some talk show episode') === null, 'songOf: no dash, no song');
check(songOf('') === null && songOf(null) === null, 'songOf: nothing in, nothing out');
check(isCharacterName('gus') && isCharacterName('DIAL TONE') && !isCharacterName('gus2') && !isCharacterName(''), 'isCharacterName: any case, exact');

// the TV page and the server agree on the channels
const page = ['script.js', 'games.js', 'game-chat.js', 'radio.js', 'lock.js', 'tv/set.js', 'tv/chat.js'].filter((f) => fs.existsSync(new URL('../' + f, import.meta.url))).map((f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
for (const r of Object.values(ROOMS)) check(page.includes("'" + r.name.split(',')[0]) || page.includes('"' + r.name.split(',')[0]), `channel "${r.name}" is on the TV too`);
check(Object.keys(CAST).length === 6, 'six of them');
// what WinPlayer is told about its newest version (winplayer-version.js)
{
  const hash = 'ab'.repeat(32), files = { 'WinPlayer.exe': 'x', 'WinPlayer-linux-x86_64.tar.gz': 'x' }, at = 'https://site.example';
  const head = 'version=2.1.4\nurl=https://site.example/winplayer/\n';
  const windows = `windows.file=WinPlayer.exe\nwindows.sha256=${hash}\nwindows.size=5685248\n`;
  const told = `windows.url=https://site.example/download/WinPlayer.exe\nwindows.sha256=${hash}\nwindows.size=5685248\n`;
  check(versionFile('version=2.1.3\n', at, files) === 'version=2.1.3\nurl=https://site.example/winplayer/\n', 'winplayer: a release from before the updates has its version only');
  check(versionFile('version=2.1.4\n' + windows, at, files) === head + told, 'winplayer: a package has its address, hash and size');
  check(versionFile('version=2.1.4\n' + windows + `linux.file=WinPlayer-linux-x86_64.tar.gz\nlinux.sha256=${hash}\nlinux.size=9\n`, at, files).includes('linux.url=https://site.example/download/WinPlayer-linux-x86_64.tar.gz\n'), 'winplayer: every package');
  for (const [bad, why] of [[windows.replace('WinPlayer.exe', 'Other.exe'), 'a file this site does not have'], [windows.replace('WinPlayer.exe', 'constructor'), 'a trick name'], [windows.replace('ab', 'zz'), 'a bad hash'], [windows.replace(/windows.size.*\n/, ''), 'no size'], [windows.replace('5685248', '0'), 'an empty file']])
    check(versionFile('version=2.1.4\n' + bad, at, files) === head, 'winplayer: left out: ' + why);
  check(versionFile('Not found', at, files) === '' && versionFile('version=<b>\n', at, files) === '', 'winplayer: no version, no answer');
}

// a download asked for again when GitHub fails for a moment (retry.js)
{
  const asked = async (answers) => { let n = 0; const got = await retry(async () => { const a = answers[Math.min(n++, answers.length - 1)]; if (a === 'throws') throw new Error('no connection'); return new Response('x', { status: a }); }, undefined, [1, 1]); return [got && got.status, n].join(' after '); };
  check(await asked([200]) === '200 after 1', 'retry: a good answer is asked for once');
  check(await asked([502, 200]) === '200 after 2', 'retry: one failure, then good');
  check(await asked(['throws', 503, 200]) === '200 after 3', 'retry: no answer, a failure, then good');
  check(await asked([502]) === '502 after 3', 'retry: gives up after three');
  check(await asked(['throws']) === ' after 3', 'retry: nothing at all, no error thrown');
}

done();
