// Static and math checks for the single-file analyzer. Run: node tests/check.mjs [file.html]
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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

// Clearing the image restores every metric output to its page-load content
const resetList = (script.match(/const OUTPUT_IDS = \[([^\]]*)\]/) || [])[1] || '';
const resetIds = new Set([...resetList.matchAll(/'([\w-]+)'/g)].map(m => m[1]));
const fnBody = name => {
  const i = script.indexOf(`function ${name}(`);
  return i < 0 ? '' : script.slice(i, script.indexOf('\n  function ', i + 1));
};
const written = new Set(['updateMetricsUI', 'updateABComparison']
  .flatMap(n => [...fnBody(n).matchAll(/'([\w-]+)'/g)].map(m => m[1]))
  .filter(id => ids.has(id)));
['tier', 'lumaTier'].forEach(p => [1, 2, 3, 4].forEach(i => written.add(p + i)));
const notReset = [...written].filter(id => !resetIds.has(id));
check('Clear Image button exists', ids.has('btnClear'));
check('clearing the image resets every metric output', resetIds.size > 0 && notReset.length === 0, notReset.join(', '));

const readModalAt = markup.indexOf('id="readModal"');
const firstTierCard = markup.indexOf('Tier 1 —');
check('tier cards sit inside the help modal', readModalAt > 0 && firstTierCard > readModalAt);
check('help modal lists luminance tiers', markup.indexOf('Luminance Uniformity Tiers', readModalAt) > 0);

// The photo disclaimer appears on the page, in the exported PNG and in the README
const disclaimer = "Results are math on your photo's pixels.";
check('page shows the photo disclaimer', /class="verdict-footnote">\s*Results are math on your photo's pixels\./.test(markup));
check('exported PNG carries the photo disclaimer', script.includes('ESTIMATE FROM A PHOTO: CAMERA, LIGHT AND CROP AFFECT RESULTS'));
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
check('README states the photo disclaimer near the top', readme.slice(0, readme.indexOf('## ')).includes(disclaimer));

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

// Tint tier: the worse of two components of a zone's u'v' shift from the center, taken in the
// Planckian locus frame at the center's chromaticity. Green-magenta crosses the locus (+ green),
// warm-cool runs along it (+ warmer).
const { planckUV, locusFrame, tintAxes, tintTierFor, totalTintTierFor, tintDriverAxis } = lib;
const tintFns = { planckUV, locusFrame, tintAxes, tintTierFor, totalTintTierFor, tintDriverAxis };
const absentTint = Object.keys(tintFns).filter(k => typeof tintFns[k] !== 'function');
check('two-axis tint functions exist', absentTint.length === 0, absentTint.join(', '));
if (absentTint.length === 0) {
  const d65 = locusFrame(white.uPrime, white.vPrime);
  check('D65 reads 6504 K, Duv +0.0032', near(d65.cct, 6504, 10) && near(d65.duv, 0.0032, 0.0002),
    `${d65.cct.toFixed(1)} K, Duv ${d65.duv.toFixed(5)}`);

  const gray = lib.rgbToColorMetrics(195, 195, 195);
  const grayFrame = locusFrame(gray.uPrime, gray.vPrime);
  const axes = (r, g, b) => tintAxes(lib.rgbToColorMetrics(r, g, b), gray, grayFrame);
  const signs = [
    ['gray + green', axes(193, 198, 193).gm > 0],
    ['gray + red + blue', axes(198, 193, 198).gm < 0],
    ['gray + red - blue', axes(199, 195, 189).wc > 0],
    ['gray - red + blue', axes(191, 195, 201).wc < 0],
  ].filter(([, ok]) => !ok).map(([name]) => name);
  check('axis signs: green +G-M, magenta -G-M, warm +W-C, cool -W-C', signs.length === 0, signs.join(', '));

  const onLocus = T => { const p = planckUV(T); return { uPrime: p.u, vPrime: 1.5 * p.v }; };
  const ref = onLocus(6500);
  const refFrame = locusFrame(ref.uPrime, ref.vPrime);
  const along = tintAxes(onLocus(6300), ref, refFrame);
  check('a step along the locus to 6300 K reads warm-cool only',
    along.wc > 0 && Math.abs(along.gm) < 0.02 * along.wc, `gm ${along.gm.toFixed(5)} wc ${along.wc.toFixed(5)}`);

  // Perpendicular to the 6400-6600 K chord in u'v', independent of locusFrame's own step
  const lo6 = onLocus(6600), hi6 = onLocus(6400);
  const cu = hi6.uPrime - lo6.uPrime, cv = hi6.vPrime - lo6.vPrime, cl = Math.hypot(cu, cv);
  const across = tintAxes({ uPrime: ref.uPrime - 0.003 * cv / cl, vPrime: ref.vPrime + 0.003 * cu / cl }, ref, refFrame);
  check('a step across the locus reads green-magenta only',
    near(Math.abs(across.gm), 0.003, 0.00005) && Math.abs(across.wc) < 0.00005, `gm ${across.gm.toFixed(5)} wc ${across.wc.toFixed(5)}`);

  const mixed = lib.rgbToColorMetrics(199, 193, 190);
  const m = tintAxes(mixed, gray, grayFrame);
  check("gm^2 + wc^2 equals du'v'^2", near(Math.hypot(m.gm, m.wc), lib.deltaUV(mixed, gray), 1e-12));

  const flat = tintAxes(lo, hi, locusFrame(hi.uPrime, hi.vPrime));
  check('pure brightness falloff (230 -> 215 gray) is tint Tier 1', tintTierFor(flat.gm, flat.wc) === 1,
    `gm ${flat.gm.toExponential(1)} wc ${flat.wc.toExponential(1)}`);

  const gmTiers = [0.0014, 0.0015, 0.0029, 0.0030, 0.0059, 0.0060].map(x => tintTierFor(-x, 0)).join(',');
  check('green-magenta tiers split at 0.0015 / 0.0030 / 0.0060', gmTiers === '1,2,2,3,3,4', gmTiers);
  const wcTiers = [0.0039, 0.0040, 0.0079, 0.0080, 0.0159, 0.0160].map(x => tintTierFor(0, x)).join(',');
  check('warm-cool tiers split at 0.0040 / 0.0080 / 0.0160', wcTiers === '1,2,2,3,3,4', wcTiers);
  check('the worse axis sets the tier', tintTierFor(0.0016, -0.0081) === 3);
  check('the verdict names the axis further past its Tier 2 edge',
    tintDriverAxis(-0.0045, 0.0054) === 'gm' && tintDriverAxis(0.0010, 0.0054) === 'wc');

  check('a gray center has a locus frame', grayFrame.valid === true);
  const offLocus = [[60, 200, 60], [200, 60, 200], [60, 60, 200]].map(rgb => {
    const c = lib.rgbToColorMetrics(...rgb);
    const f = locusFrame(c.uPrime, c.vPrime);
    return `${rgb}: ${f.valid ? 'frame' : 'none'} Duv ${f.duv.toFixed(3)}`;
  });
  check('saturated green, magenta and blue centers have no locus frame', offLocus.every(s => s.includes('none')), offLocus.join(' | '));
  const total = [0.0024, 0.0025, 0.0039, 0.0040, 0.0079, 0.0080].map(totalTintTierFor).join(',');
  check("without a frame, total du'v' tiers split at 0.0025 / 0.0040 / 0.0080", total === '1,2,2,3,3,4', total);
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

// HEIC: picker filter, pinned decoder file, HEIF brand, colr box, Display P3 -> sRGB
check('file picker accepts .heic and .heif', /id="fileInput"[^>]*accept="image\/\*,\.heic,\.heif"/.test(markup));
const vendorUrl = new URL('../vendor/heic-to.js', import.meta.url);
const vendor = existsSync(vendorUrl) ? readFileSync(vendorUrl) : Buffer.alloc(0);
const vendorHash = createHash('sha256').update(vendor).digest('hex');
check('vendor/heic-to.js is heic-to 1.6.7 dist/iife/heic-to.js',
  vendorHash === '99e4d1226915db5ac870b370bbd086a347f1f011d022d48fcf6bc345c72634b3', vendorHash);
check('vendor/heic-to.js defines the global HeicTo', vendor.subarray(0, 64).toString().startsWith('var HeicTo = '));
check('page loads vendor/heic-to.js', script.includes("s.src = 'vendor/heic-to.js'"));

const { isHeifBrand, isHeifDisplayP3, p3ToSrgbInPlace } = lib;
const heicFns = { isHeifBrand, isHeifDisplayP3, p3ToSrgbInPlace };
const absentHeic = Object.keys(heicFns).filter(k => typeof heicFns[k] !== 'function');
check('HEIC functions exist', absentHeic.length === 0, absentHeic.join(', '));
if (absentHeic.length === 0) {
  const bytes = (...parts) => Uint8Array.from(parts.flatMap(p => typeof p === 'string' ? [...p].map(c => c.charCodeAt(0)) : [...p]));
  const be32 = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const be16 = n => [n >> 8, n & 255];
  const box = (type, ...payload) => { const body = bytes(...payload); return bytes(be32(body.length + 8), type, body); };
  const fullBox = (type, ...payload) => box(type, [0, 0, 0, 0], ...payload);
  const ftyp = box('ftyp', 'heic', be32(0), 'mif1', 'heic');
  const heif = (...props) => bytes(ftyp, fullBox('meta', box('iprp', box('ipco', ...props))), box('mdat', [1, 2, 3, 4]));
  const nclx = p => box('colr', 'nclx', be16(p), be16(13), be16(0), [0x80]);
  const utf16 = s => [...s].flatMap(c => [0, c.charCodeAt(0)]);
  // ICC header, one-entry tag table and a v4 'mluc' desc tag holding the name in UTF-16BE
  const icc = name => bytes(new Array(128).fill(0), be32(1), 'desc', be32(144), be32(28 + name.length * 2),
    'mluc', be32(0), be32(1), be32(12), 'enUS', be32(name.length * 2), be32(28), utf16(name));
  const prof = name => box('colr', 'prof', icc(name));

  check('HEIF brands heic and mif1 are HEIC', isHeifBrand(ftyp) && isHeifBrand(box('ftyp', 'mif1', be32(0))));
  check('JPEG and AVIF headers are not HEIC',
    !isHeifBrand(bytes([0xff, 0xd8, 0xff, 0xe0], [0, 16], 'JFIF', [0, 1, 1])) && !isHeifBrand(box('ftyp', 'avif', be32(0))));
  check('nclx colour_primaries 12 is Display P3', isHeifDisplayP3(heif(nclx(12))));
  check('nclx colour_primaries 1 (BT.709) is not Display P3', !isHeifDisplayP3(heif(nclx(1))));
  check('ICC profile named Display P3 is Display P3', isHeifDisplayP3(heif(prof('Display P3'))));
  check('ICC profile named sRGB is not Display P3', !isHeifDisplayP3(heif(prof('sRGB IEC61966-2.1'))));
  check('a colr box in mdat is ignored', !isHeifDisplayP3(bytes(ftyp, fullBox('meta', box('hdlr', 'pict')), box('mdat', nclx(12)))));
  const bigMdat = bytes(be32(1), 'mdat', be32(0), be32(20), [9, 9, 9, 9]);
  check('meta after a 64-bit mdat is found', isHeifDisplayP3(bytes(ftyp, bigMdat, fullBox('meta', box('iprp', box('ipco', nclx(12)))))));

  const convert = (...rgb) => { const d = new Uint8ClampedArray([...rgb, 255]); p3ToSrgbInPlace(d); return [...d.slice(0, 3)]; };
  const grays = [0, 1, 64, 128, 195, 254, 255].filter(v => convert(v, v, v).join() !== [v, v, v].join());
  check('Display P3 gray converts to the same sRGB gray', grays.length === 0, grays.join(','));
  // Reference: littlecms 2 (Pillow ImageCms, relative colorimetric) from a Display P3 ICC profile to sRGB
  const lcms = [[[197, 194, 196], [198, 194, 196]], [[183, 169, 178], [186, 168, 179]], [[172, 176, 174], [171, 176, 174]]];
  const offLcms = lcms.map(([p3, want]) => ({ p3, want, got: convert(...p3) }))
    .filter(r => r.got.some((v, i) => Math.abs(v - r.want[i]) > 1));
  check('Display P3 -> sRGB matches littlecms within 1 level', offLcms.length === 0, JSON.stringify(offLcms));
  check('Display P3 red clips to sRGB red', convert(255, 0, 0).join() === '255,0,0', convert(255, 0, 0).join());
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
