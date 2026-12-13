# Optical Uniformity Analyzer

Estimate the color tint and brightness uniformity of a monitor from one photo of a uniform test field. The tool is a single HTML file that runs in your browser. Your photos stay on your device. The only network request loads the HEIC decoder, `vendor/heic-to.js`, from the same site, and only when the browser cannot decode a HEIC photo itself.

Results are math on your photo's pixels. The color math is exact; the camera, lighting and crop decide how close the numbers come to the panel. Compare zones within one photo. Use a colorimeter for measured values. See [Accuracy and limits](#accuracy-and-limits).

**Live version:** https://vlad-st.github.io/optical-uniformity-analyzer/

## Metrics

Every value compares a zone with the center zone of the cropped panel.

| Metric | Description |
| --- | --- |
| Δa* | Green (−) to magenta (+) shift on the CIELAB a* axis. |
| Δb* | Blue (−) to yellow (+) shift on the CIELAB b* axis. |
| ΔE2000 | Total perceptual color difference (CIEDE2000). Includes lightness. |
| Δu'v' | Chromaticity distance in the CIE 1976 u'v' diagram. Independent of brightness. |
| Green–magenta | The part of Δu'v' across the Planckian locus at the center's white point. Green (+) or magenta (−). |
| Warm–cool | The part of Δu'v' along the Planckian locus. Warm (+, lower color temperature) or cool (−). |
| Luminance drop | (1 − Ymin / Ymax) × 100 across zones, where Y is relative luminance. |
| Critical edge | The perimeter band (outer 15% on each side) with the strongest color shift, scored as 1.4 × abs(Δa*) + 0.4 × ΔE2000. |

## Take the photo

1. Show a full-screen uniform field at normal brightness (120–200 nits). Click **How to Shoot** in the tool to open 100% white (#FFFFFF), 80% gray (#C3C3C3), 50% gray (#808080) or dark gray (#1E1E1E) full screen. Use 80% gray unless you test a specific level.
2. Turn off HDR, Night Light, auto brightness and auto color temperature.
3. Dim the room and remove glare from windows and lamps.
4. Stand 1.5–2.0 m from the screen, centered and square to it. Use a 2x–3x telephoto lens. Wide-angle close-ups add viewing-angle tint.
5. Lock focus, exposure (about −0.3 EV) and white balance. Turn off phone HDR and Night Mode.
6. Leave the photo unedited. Contrast and black-point edits change the measured differences.
7. Take a second photo with the phone rotated 180°. A gradient that stays on the same side of the monitor comes from the panel. A gradient that flips with the phone comes from the camera lens.

## Analyze a photo

1. Open `index.html` in a browser, or open the live version.
2. Load the photo (JPG, PNG, WEBP or HEIC): click **Upload Image**, drag the file onto the page, or paste it with Ctrl+V.
3. Drag the corners or edges of the amber frame until the frame sits fully inside the lit panel. **Reset Crop** restores the default frame.
4. Read the **Assessment** panel. It shows a color tint tier and a luminance uniformity tier.
5. Click **?** next to **Metrics** for the metric definitions and tier thresholds.
6. Click **Export PNG Report** to save a 1400 × 920 px report.

To try the tool without a photo, click **Load Synthetic Demo Panel** on the start screen. **Clear Image** closes the current photo and returns to the start screen.

### HEIC photos

- **Safari:** Decodes HEIC photos itself.
- **Chrome, Edge and Firefox:** The page loads `vendor/heic-to.js` (heic-to 1.6.7, libheif 1.23.7) on the first HEIC photo. On a desktop, a 12 MP photo decodes in ~1 to 4 seconds and a 48 MP photo in ~13 seconds. If you open `index.html` from disk, keep the `vendor` folder next to it.
- **Color:** iPhone HEIC photos use the Display P3 color space. The tool converts Display P3 pixels to sRGB before analysis, the same conversion a browser applies to a Display P3 JPEG. Other color profiles in a HEIC file are read as sRGB.
- **Several images in one file:** The tool loads the primary image.

## View modes

- **Zones:** A 5×3 or 7×5 grid with Δa* and ΔE2000 per zone over a color wash. The larger count runs along the crop's long side, so a portrait panel gets 3×5 or 5×7. **Smooth** blends the wash between zones. **Grid** shows or hides cell borders and labels.
- **Tint a\*:** Heatmap of Δa*.
- **Temp b\*:** Heatmap of Δb*.
- **Luma L\*:** Heatmap of ΔL*.
- **A vs B:** Click two points to compare them. Each point averages a 15 px radius of the analysis image.
- **Gain:** Scales the overlay intensity in every mode except A vs B. Accepts 1× to 12×. Defaults to 1×.
- **Eye icon:** Hides all overlays. Hold Space to show the raw photo while the key is down.
- **Profile chart:** Plots Δa*, Δb* and ΔL* along the horizontal or vertical axis and shades the worst edge on that axis.

## Background filter

Set the filter under **Options** → **Background Filter**.

- **Auto:** Samples the crop. If more than 45% of samples are bright and neutral and more than 3% are dark or saturated, the tool applies the Web / Doc filter. Otherwise it analyzes all pixels.
- **Test Field:** Analyzes all pixels in the crop.
- **Web / Doc:** Analyzes pixels with L* ≥ **Min BG L\*** (defaults to 68) and C* ≤ **Max BG C\*** (defaults to 22). Use it for a photo of a white web page or document.
- **Dark Field:** Analyzes pixels with L* ≥ 4 and C* ≤ the larger of 28 and **Max BG C\***.

## Assessment tiers

These thresholds are this tool's rules of thumb. No published standard defines them.

Color tint, from the largest green–magenta and warm–cool shifts between any zone and the center zone. Each axis has its own tier, and the worse one sets the tint tier. Warm–cool has the wider tolerance because a shift along the Planckian locus reads as a slightly different color temperature. A shift across the locus reads as a green or pink cast.

| Tier | Green–magenta | Warm–cool |
| --- | --- | --- |
| 1 — Uniform | below 0.0015 | below 0.0040 |
| 2 — Borderline | 0.0015 to below 0.0030 | 0.0040 to below 0.0080 |
| 3 — Real tint | 0.0030 to below 0.0060 | 0.0080 to below 0.0160 |
| 4 — Severe | 0.0060 and above | 0.0160 and above |

When the center sits more than 0.05 Duv from the Planckian locus, the two axes have no meaning. The tint tier then uses total Δu'v' and splits at 0.0025, 0.0040 and 0.0080.

ΔE2000 is reported but does not set the tint tier, because it includes lightness and the luminance tier scores lightness separately.

Luminance uniformity, from the luminance drop:

| Tier | Luminance drop |
| --- | --- |
| Excellent | 10% or less |
| Good | above 10% to 20% |
| Vignetting | above 20% to 30% |
| Severe | above 30% |

## Accuracy and limits

- **Camera-based estimate:** The tool reads the sRGB pixel values of the photo. A phone camera's sensor response, white balance and processing differ from a colorimeter, so absolute values are estimates. Differences within one photo are more reliable than absolute values.
- **White balance:** Camera white balance shifts the absolute a* and b* of every zone. The deltas between zones keep their direction.
- **Lens vignetting:** Camera lenses darken toward the corners of the frame. This adds to the luminance drop, and the 180° flip test does not remove it because the falloff is symmetric around the lens center. Center the monitor in the frame.
- **Crop:** Bezel or background pixels inside the frame pull edge values toward black. Keep the frame inside the lit panel.
- **Clipping:** A pixel with any channel at 255 counts as clipped. Above 15% clipped pixels, the tool shows a warning. Lower the exposure and shoot again.
- **Phone processing:** Local tone mapping and HDR merging change brightness across the frame. Turn them off where the camera app allows it.

## Color math

- **Conversion:** Pixel values are linearized with the sRGB transfer function, converted to CIE XYZ (D65), then to CIELAB and CIE 1976 u'v'.
- **Sampling:** The photo is resized to 820 px on its long side for analysis. A crop larger than 280,000 pixels is sampled at every second pixel.
- **Averaging:** Each zone, profile slice and A vs B point averages linear XYZ over its pixels, then converts the mean to CIELAB and u'v'. An edge band averages the XYZ of its profile slices. Black pixels add no chromaticity, and a region with zero luminance is skipped.
- **Tint axes:** The center's CCT and Duv come from the Krystek (1985) approximation of the Planckian locus. The locus tangent at that CCT gives the warm–cool direction in u'v', and the perpendicular gives the green–magenta direction. `tests/check.mjs` checks that D65 reads 6504 K with Duv +0.0032.
- **ΔE2000:** CIEDE2000 with kL = kC = kH = 1. `tests/check.mjs` checks it against all 34 pairs of the Sharma, Wu and Dalal (2005) test data.

## Tests

Run the checks with Node.js:

```
node tests/check.mjs
```

The script checks that the page script parses, that every element the script looks up exists, and that every button with an id has a click handler. It also checks the color conversions, CIEDE2000, the luminance drop, the tier thresholds, the chart axis scale, HEIC detection, the Display P3 to sRGB conversion and the SHA-256 hash of `vendor/heic-to.js`.

## License

MIT. See [LICENSE](LICENSE).

`vendor/heic-to.js` is [heic-to](https://github.com/hoppergee/heic-to) 1.6.7 under LGPL-3.0. See [vendor/LICENSE-heic-to](vendor/LICENSE-heic-to).
