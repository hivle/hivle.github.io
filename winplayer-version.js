// What the site tells WinPlayer about its newest release, from that release's
// own version.txt: "version=2.1.4", and for each package "windows.file=NAME",
// "windows.sha256=..." and "windows.size=..." (also linux, appimage). The file's
// name becomes its address here; a package with anything missing or odd is
// left out, and the app then offers the download page instead.
// '' when there is no version in it.
export function versionFile(text, origin, downloads) {
  const lines = text.slice(0, 4096).split(/\r?\n/);
  const value = (key) => { const line = lines.find((l) => l.startsWith(key + '=')); return line ? line.slice(key.length + 1).trim() : ''; };
  const version = value('version');
  if (!/^\d+(?:\.\d+){1,3}$/.test(version)) return '';
  let out = `version=${version}\nurl=${origin}/winplayer/\n`;
  for (const kind of ['windows', 'linux', 'appimage']) {
    const file = value(kind + '.file'), sha256 = value(kind + '.sha256'), size = value(kind + '.size');
    if (!Object.hasOwn(downloads, file) || !/^[0-9a-f]{64}$/i.test(sha256) || !/^[1-9]\d{0,9}$/.test(size)) continue;
    out += `${kind}.url=${origin}/download/${file}\n${kind}.sha256=${sha256}\n${kind}.size=${size}\n`;
  }
  return out;
}
