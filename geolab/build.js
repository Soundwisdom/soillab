// Builds GeoLab.
//   geolab.html  single-file page (open it directly in a browser)
//   dist/        installable web app (PWA) for hosting, e.g. on GitHub Pages
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const p = (f) => path.join(__dirname, f);
const read = (f) => fs.readFileSync(p(f), 'utf8');

let html = read('src/app.html');
html = html.replace('/*CORE*/', () => read('src/core.js'))
  .replace('/*SAMPLE*/', () => read('src/sample.js'))
  .replace('/*SEAL*/', () => read('src/seal.js'))
  .replace('/*ROAD*/', () => read('src/road.js'))
  .replace('/*FOUND*/', () => read('src/found.js'))
  .replace('/*LAB*/', () => read('src/lab.js'))
  .replace('/*PAVE*/', () => read('src/pave.js'))
  .replace('/*MIX*/', () => read('src/asphalt.js'))
  .replace('/*REHAB*/', () => read('src/rehab.js'))
  .replace('/*GRAVEL*/', () => read('src/gravel.js'))
  .replace('/*SLOPE*/', () => read('src/slope.js'))
  .replace('/*CONC*/', () => read('src/concrete.js'))
  .replace('/*DRAIN*/', () => read('src/drain.js'))
  .replace('/*WALL*/', () => read('src/wall.js'))
  .replace('/*PITS*/', () => read('src/pits.js'))
  .replace('/*BRIDGE*/', () => read('src/bridge.js'))
  .replace('/*CATCH*/', () => read('src/catchment.js'))
  .replace('/*LONGSEC*/', () => read('src/longsec.js'))
  .replace('/*PHOTO*/', () => read('src/photos.js'))
  .replace('/*PHOTOUI*/', () => read('src/photos-ui.js'))
  .replace('/*FOUNDUI*/', () => read('src/found-ui.js'))
  .replace('/*LABUI*/', () => read('src/lab-ui.js'))
  .replace('/*PAVEUI*/', () => read('src/pave-ui.js'))
  .replace('/*MIXUI*/', () => read('src/asphalt-ui.js'))
  .replace('/*REHABUI*/', () => read('src/rehab-ui.js'))
  .replace('/*GRAVELUI*/', () => read('src/gravel-ui.js'))
  .replace('/*SLOPEUI*/', () => read('src/slope-ui.js'))
  .replace('/*CONCUI*/', () => read('src/concrete-ui.js'))
  .replace('/*FEEDBACKUI*/', () => read('src/feedback-ui.js'))
  .replace('/*DRAINUI*/', () => read('src/drain-ui.js'))
  .replace('/*BRIDGEUI*/', () => read('src/bridge-ui.js'))
  .replace('/*CATCHUI*/', () => read('src/catchment-ui.js'))
  .replace('/*LONGSECUI*/', () => read('src/longsec-ui.js'))
  .replace('/*GUIDEUI*/', () => read('src/guide-ui.js'))
  .replace('/*SCOPEUI*/', () => read('src/scope-ui.js'))
  .replace('/*SHEETSUI*/', () => read('src/sheets-ui.js'))
  .replace('/*PASTEUI*/', () => read('src/paste-ui.js'))
  .replace('/*WALLUI*/', () => read('src/wall-ui.js'))
  .replace('/*PITSUI*/', () => read('src/pits-ui.js'));
if (/\/\*(CORE|SAMPLE|SEAL|ROAD|FOUND|FOUNDUI|LAB|LABUI|PAVE|PAVEUI|MIX|MIXUI|REHAB|REHABUI|GRAVEL|GRAVELUI|SLOPE|SLOPEUI|CONC|CONCUI|FEEDBACKUI|DRAIN|DRAINUI|WALL|WALLUI|PITS|PITSUI|BRIDGE|BRIDGEUI|CATCH|CATCHUI|LONGSEC|LONGSECUI|GUIDEUI|SCOPEUI|SHEETSUI|PASTEUI|PHOTO|PHOTOUI)\*\//.test(html)) throw new Error('a source file was not inlined');
fs.writeFileSync(p('geolab.html'), html);
console.log('built geolab.html', html.length, 'bytes');

// ---- installable app ----
const dist = p('dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'icons'), { recursive: true });
const icons = fs.readdirSync(p('pwa/icons')).filter((f) => f.endsWith('.png'));
icons.forEach((f) => fs.copyFileSync(p(`pwa/icons/${f}`), path.join(dist, 'icons', f)));
fs.copyFileSync(p('pwa/manifest.webmanifest'), path.join(dist, 'manifest.webmanifest'));

const head = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Soil laboratory worksheet and geotechnical report: grading, limits, compaction, CBR, GHA specification checks, DCP survey, field density, aggregate tests, stabilisation design, test certificates, asphalt mix design (Marshall), pavement design, rehabilitation and overlay design, gravel roads, drainage and culverts, slope stability and embankments, retaining walls, borrow pit assessment, concrete mix design and cube tests, surface dressing design, boreholes, laboratory strength and consolidation tests, and foundation design.">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1b1f1d" media="(prefers-color-scheme: dark)">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="GeoLab">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
</head>
<body>
`;
const page = head + html + `\n<script>\n${read('pwa/pwa.js')}</script>\n</body>\n</html>\n`;
fs.writeFileSync(path.join(dist, 'index.html'), page);

const files = ['./', 'index.html', 'manifest.webmanifest', ...icons.map((f) => `icons/${f}`)];
const version = crypto.createHash('sha256').update(page).update(read('pwa/manifest.webmanifest')).digest('hex').slice(0, 12);
const sw = read('pwa/sw.js').replace("const VERSION = '__VERSION__';", `const VERSION = '${version}';`).replace('const FILES = __FILES__;', `const FILES = ${JSON.stringify(files)};`);
if (/__VERSION__|__FILES__/.test(sw)) throw new Error('service worker placeholders were not filled in');
fs.writeFileSync(path.join(dist, 'sw.js'), sw);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`built dist/ (app version ${version}, ${files.length} files cached for offline use)`);
