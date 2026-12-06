/**
 * Generates ICAO-style runway markings as rectangles in runway coordinates:
 * `along` metres from the threshold, `across` metres right of the centreline.
 * Pure data so the layout can be unit-tested; the renderer turns it into meshes.
 */

const THRESHOLD_STRIPE_COUNT = { 60: 16, 45: 12, 30: 8 };

/** Markings for one end of a runway (threshold, touchdown zone, aiming point). */
export function endMarkings(length, width) {
  const rects = [];
  const stripes = THRESHOLD_STRIPE_COUNT[width] ?? Math.max(4, Math.round(width / 3.75));
  const stripeWidth = 1.8;
  const usable = width - 6;
  const gap = (usable - stripes * stripeWidth) / (stripes - 1 + 2); // central gap is wider
  // Threshold "piano keys": two groups either side of the centreline, 30 m long, 6 m in.
  for (let i = 0; i < stripes / 2; i++) {
    const offset = gap * 1.5 + stripeWidth / 2 + i * (stripeWidth + gap);
    rects.push({ along: 21, across: -offset, width: stripeWidth, length: 30 });
    rects.push({ along: 21, across: offset, width: stripeWidth, length: 30 });
  }

  // Aiming point: two broad bars 400 m in (300 m on runways under 2400 m).
  const aimingAlong = length >= 2400 ? 400 : 300;
  const aimingInner = width >= 45 ? 9 : 6;
  for (const side of [-1, 1]) {
    rects.push({ along: aimingAlong, across: side * (aimingInner + 5), width: 10, length: 50 });
  }

  // Touchdown zone markings in pairs every 150 m, thinning out (3, 2, 2, 1, 1 bars).
  const pattern = [
    [150, 3],
    [450, 2],
    [600, 2],
    [750, 1],
    [900, 1],
  ];
  for (const [along, bars] of pattern) {
    if (along > length / 2 - 50) break;
    for (let b = 0; b < bars; b++) {
      for (const side of [-1, 1]) {
        rects.push({
          along,
          across: side * (aimingInner + 1 + b * 3),
          width: 1.8,
          length: 22.5,
        });
      }
    }
  }
  return rects;
}

/** Centreline dashes and edge lines for the full length of a runway. */
export function lengthMarkings(length, width) {
  const rects = [];
  const start = 21 + 15 + 12 + 18 + 12; // after threshold stripes and designation numbers
  for (let along = start + 15; along < length - start - 15; along += 50) {
    rects.push({ along, across: 0, width: 0.9, length: 30 });
  }
  for (const side of [-1, 1]) {
    rects.push({ along: length / 2, across: side * (width / 2 - 0.5), width: 0.9, length });
  }
  return rects;
}

/** Position of the designation number, metres from the threshold. */
export const DESIGNATION_ALONG = 21 + 15 + 12 + 9;
