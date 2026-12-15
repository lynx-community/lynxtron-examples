const fs = require('node:fs');
const path = require('node:path');
const { app, LynxWindow } = require('lynxtron');

// The package runs from its own root (`lynxtron .`, website example) and from
// the assembled showcase directory (`lynxtron ./dist/desktop`), which keeps the
// bundle next to this file instead of under `dist/`.
const bundlePath = [
  path.join(__dirname, 'main.lynx.bundle'),
  path.join(__dirname, 'dist', 'main.lynx.bundle'),
].find((candidate) => fs.existsSync(candidate));

app.whenReady().then(() => {
  require(path.join(__dirname, 'build', 'native_hash.node'));
  const win = new LynxWindow({
    title: 'Node-API Native Module',
    width: 920,
    height: 520,
    minWidth: 800,
    minHeight: 480,
  });
  win.show();
  win.loadFile(bundlePath);
});
