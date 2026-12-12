// Static and math checks for the single-file analyzer. Run: node tests/check.mjs [file.html]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const path = process.argv[2] ?? new URL('../index.html', import.meta.url);
const html = readFileSync(path, 'utf8');
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  -> ' + detail : ''}`);
  if (!ok) failed++;
};
const near = (got, want, tol) => typeof got === 'number' && Math.abs(got - want) <= tol;

// Page structure
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
let syntaxError = '';
try { new vm.Script(script); } catch (e) { syntaxError = e.message; }
check('script parses', !syntaxError, syntaxError);

const markup = html.replace(script, '');
const ids = new Set([...markup.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const lookups = new Set([...script.matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1]));
const missing = [...lookups].filter(id => !ids.has(id));
check('every $(id) lookup has an element', missing.length === 0, missing.join(', '));

const buttonIds = [...markup.matchAll(/<button\b[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
const unwired = buttonIds.filter(id => !new RegExp(`\\$\\('${id}'\\)\\.(onclick|addEventListener)`).test(script));
check('every button with an id is wired in the script', unwired.length === 0, unwired.join(', '));

const readModalAt = markup.indexOf('id="readModal"');
const firstTierCard = markup.indexOf('Tier 1 —');
check('tier cards sit inside the help modal', readModalAt > 0 && firstTierCard > readModalAt);
check('help modal lists luminance tiers', markup.indexOf('Luminance Uniformity Tiers', readModalAt) > 0);

check('gain slider defaults to 1', /id="gainSlider"[^>]*value="1"/.test(markup));
check('gain state defaults to 1.0', /\bgain: 1\.0,/.test(script));

// Color math: the section between the sRGB LUT and the STATE section is pure
const s0 = script.indexOf('const SRGB_LUT');
const s1 = script.indexOf('// 2. STATE');
const lib = {};
vm.runInNewContext(script.slice(s0, s1), lib);

// Sharma, Wu, Dalal (2005) CIEDE2000 test data: all 34 pairs (L1 a1 b1, L2 a2 b2, ΔE00)
const sharma = [
  [[50.0000, 2.6772, -79.7751], [50.0000, 0.0000, -82.7485], 2.0425],
  [[50.0000, 3.1571, -77.2803], [50.0000, 0.0000, -82.7485], 2.8615],
  [[50.0000, 2.8361, -74.0200], [50.0000, 0.0000, -82.7485], 3.4412],
  [[50.0000, -1.3802, -84.2814], [50.0000, 0.0000, -82.7485], 1.0000],
  [[50.0000, -1.1848, -84.8006], [50.0000, 0.0000, -82.7485], 1.0000],
  [[50.0000, -0.9009, -85.5211], [50.0000, 0.0000, -82.7485], 1.0000],
  [[50.0000, 0.0000, 0.0000], [50.0000, -1.0000, 2.0000], 2.3669],
  [[50.0000, -1.0000, 2.0000], [50.0000, 0.0000, 0.0000], 2.3669],
  [[50.0000, 2.4900, -0.0010], [50.0000, -2.4900, 0.0009], 7.1792],
  [[50.0000, 2.4900, -0.0010], [50.0000, -2.4900, 0.0010], 7.1792],
  [[50.0000, 2.4900, -0.0010], [50.0000, -2.4900, 0.0011], 7.2195],
  [[50.0000, 2.4900, -0.0010], [50.0000, -2.4900, 0.0012], 7.2195],
  [[50.0000, -0.0010, 2.4900], [50.0000, 0.0009, -2.4900], 4.8045],
  [[50.0000, -0.0010, 2.4900], [50.0000, 0.0010, -2.4900], 4.8045],
  [[50.0000, -0.0010, 2.4900], [50.0000, 0.0011, -2.4900], 4.7461],
  [[50.0000, 2.5000, 0.0000], [50.0000, 0.0000, -2.5000], 4.3065],
  [[50.0000, 2.5000, 0.0000], [73.0000, 25.0000, -18.0000], 27.1492],
  [[50.0000, 2.5000, 0.0000], [61.0000, -5.0000, 29.0000], 22.8977],
  [[50.0000, 2.5000, 0.0000], [56.0000, -27.0000, -3.0000], 31.9030],
  [[50.0000, 2.5000, 0.0000], [58.0000, 24.0000, 15.0000], 19.4535],
  [[50.0000, 2.5000, 0.0000], [50.0000, 3.1736, 0.5854], 1.0000],
  [[50.0000, 2.5000, 0.0000], [50.0000, 3.2972, 0.0000], 1.0000],
  [[50.0000, 2.5000, 0.0000], [50.0000, 1.8634, 0.5757], 1.0000],
  [[50.0000, 2.5000, 0.0000], [50.0000, 3.2592, 0.3350], 1.0000],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[63.0109, -31.0961, -5.8663], [62.8187, -29.7946, -4.0864], 1.2630],
  [[61.2901, 3.7196, -5.3901], [61.4292, 2.2480, -4.9620], 1.8731],
  [[35.0831, -44.1164, 3.7933], [35.0232, -40.0716, 1.5901], 1.8645],
  [[22.7233, 20.0904, -46.6940], [23.0331, 14.9730, -42.5619], 2.0373],
  [[36.4612, 47.8580, 18.3852], [36.2715, 50.5065, 21.2231], 1.4146],
  [[90.8027, -2.0831, 1.4410], [91.1528, -1.6435, 0.0447], 1.4441],
  [[90.9257, -0.5406, -0.9208], [88.6381, -0.8985, -0.7239], 1.5381],
  [[6.7747, -0.2908, -2.4247], [5.8714, -0.0985, -2.2286], 0.6377],
  [[2.0776, 0.0795, -1.1350], [0.9033, -0.0636, -0.5514], 0.9082],
];
const lab = ([L, a, b]) => ({ L, a, b });
const badPairs = sharma
  .map(([p, q, want]) => ({ want, got: lib.deltaE2000(lab(p), lab(q)) }))
  .filter(r => !near(r.got, r.want, 1e-4));
check('CIEDE2000 matches all 34 Sharma pairs', badPairs.length === 0, JSON.stringify(badPairs));

const white = lib.rgbToColorMetrics(255, 255, 255);
check('sRGB white is L* 100', near(white.L, 100, 1e-3));
check("sRGB white u'v' is D65 (0.1978, 0.4683)", near(white.uPrime, 0.1978, 1e-4) && near(white.vPrime, 0.4683, 1e-4));

// Luminance drop uses relative luminance Y, so 230 -> 215 gray is a 14.1% drop (Float32 LUT)
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const hi = lib.rgbToColorMetrics(230, 230, 230);
const lo = lib.rgbToColorMetrics(215, 215, 215);
check('rgbToColorMetrics returns Y', near(hi.Y, lin(230), 1e-6), String(hi.Y));
const drop = typeof lib.luminanceDropPct === 'function' ? lib.luminanceDropPct(hi.Y, lo.Y) : undefined;
check('luminanceDropPct is a Y-based drop', near(drop, (1 - lin(215) / lin(230)) * 100, 1e-3), String(drop));

// Tint tier reads only chromaticity: a pure 7% brightness falloff stays Tier 1
const bright = lab([88, 0, 0]);
const dim = lab([85.5, 0, 0]);
const tintTierFor = lib.tintTierFor;
check('tintTierFor exists', typeof tintTierFor === 'function');
if (tintTierFor) {
  check('pure brightness falloff (dE ' + lib.deltaE2000(bright, dim).toFixed(2) + ') is tint Tier 1', tintTierFor(0) === 1);
  const tiers = [0.0024, 0.0025, 0.0039, 0.0040, 0.0079, 0.0080].map(tintTierFor).join(',');
  check("tint tiers split at du'v' 0.0025 / 0.0040 / 0.0080", tiers === '1,2,2,3,3,4', tiers);
}
const lumaTierFor = lib.lumaTierFor;
check('lumaTierFor exists', typeof lumaTierFor === 'function');
if (lumaTierFor) {
  const tiers = [10, 10.1, 20, 20.1, 30, 30.1].map(lumaTierFor).join(',');
  check('luminance tiers split at 10 / 20 / 30 %', tiers === '1,2,2,3,3,4', tiers);
}

// Region colors come from mean linear XYZ. Averaging per-pixel L*a*b* or u'v' lets a black
// pixel (u'v' = 0, 0) pull a region's chromaticity, which fakes a tint at a bezel.
const perPixelMeans = [...script.matchAll(/\+=\s*[mp]\.(L|a|b|uPrime|vPrime)\b/g)].map(m => m[0]);
check('regions average XYZ, never per-pixel Lab or u\'v\'', perPixelMeans.length === 0, perPixelMeans.join(' | '));
const xyzToColor = lib.xyzToColor;
check('xyzToColor exists', typeof xyzToColor === 'function');
if (xyzToColor) {
  const gray = lib.rgbToColorMetrics(195, 195, 195);
  const black = lib.rgbToColorMetrics(0, 0, 0);
  const f = 0.018; // 1.8% black pixels in the region
  const mix = xyzToColor((1 - f) * gray.X + f * black.X, (1 - f) * gray.Y + f * black.Y, (1 - f) * gray.Z + f * black.Z);
  const duv = lib.deltaUV(mix, gray);
  check("1.8% black pixels leave a gray region's u'v' unchanged", duv < 1e-9, duv.toExponential(2));
  check('xyzToColor round-trips sRGB gray', near(xyzToColor(gray.X, gray.Y, gray.Z).L, gray.L, 1e-9));
}

// Zone grid follows the crop: the long count runs along the crop's long side
const gridDimsFor = lib.gridDimsFor;
check('gridDimsFor exists', typeof gridDimsFor === 'function');
if (gridDimsFor) {
  const portrait = JSON.stringify(gridDimsFor(1313, 2365, 5, 3));
  const landscape = JSON.stringify(gridDimsFor(1900, 1070, 7, 5));
  check('portrait crop gets 3x5', portrait === '{"cols":3,"rows":5}', portrait);
  check('landscape crop gets 7x5', landscape === '{"cols":7,"rows":5}', landscape);
}
check('no code reads a fixed state.gridCols / gridRows', !/state\.grid(Cols|Rows)/.test(script));

// Chart axis: half-scale gridlines must land on whole numbers
const niceAxisMax = lib.niceAxisMax;
check('niceAxisMax exists', typeof niceAxisMax === 'function');
if (niceAxisMax) {
  const bad = [4, 4.2, 5, 5.9, 7.3, 11].filter(v => {
    const m = niceAxisMax(v);
    return !(m >= v && Number.isInteger(m / 2));
  });
  check('axis max is even, so the +-max/2 ticks are integers', bad.length === 0, bad.join(','));
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
