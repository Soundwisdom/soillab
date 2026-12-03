// Inlines the calculation core and example data into the page.
const fs = require('fs'); const p = (f) => require('path').join(__dirname, f);
let html = fs.readFileSync(p('src/app.html'), 'utf8');
html = html.replace('/*CORE*/', () => fs.readFileSync(p('src/core.js'), 'utf8')).replace('/*SAMPLE*/', () => fs.readFileSync(p('src/sample.js'), 'utf8'))
  .replace('/*SEAL*/', () => fs.readFileSync(p('src/seal.js'), 'utf8'));
fs.writeFileSync(p('geolab.html'), html); console.log('built geolab.html', html.length, 'bytes');
