// The server's own small rules, checked directly: no site or browser needed.
import { createRequire } from 'module';
import { retry } from '../retry.js';
import { versionFile } from '../winplayer-version.js';
const require = createRequire(import.meta.url);
const { check, done } = require('./lib/common');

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
