'use strict';
// Where the desktop app keeps its browser data (settings, drafts, encrypted key vault, downloaded models).
// Pure apart from the file functions passed in, so tests/engine/desktop-policy.cjs can check it on any system.
const nodeFs = require('node:fs');
const path = require('node:path');

/* Windows: Electron's default lies in the roaming part of the profile (%APPDATA%), which hospitals often copy to
   a server and to other PCs. Drafts, keys and models of several GB do not belong there, so the app uses
   %LOCALAPPDATA% (audit E05). Data of an earlier version is moved once; if that fails (folder in use or on another
   drive), the earlier folder stays in use, so nothing is ever left behind.
   Returns null where Electron's default is right (macOS and Linux have no roaming folder). */
function dataFolder({ platform, name, local, roaming }, fs = nodeFs) {
  if (platform !== 'win32' || !local) return null;
  const target = path.join(local, name);
  const earlier = roaming && path.join(roaming, name);
  // Chromium creates "Local Storage" on the first start; other contents may be leftovers of an aborted one.
  const used = folder => fs.existsSync(path.join(folder, 'Local Storage'));
  if (!earlier || used(target) || !used(earlier)) return target;
  try {
    if (fs.existsSync(target)) fs.rmdirSync(target); // only an empty folder can be removed this way
    fs.renameSync(earlier, target);
    return target;
  } catch {
    return earlier;
  }
}

module.exports = { dataFolder };
