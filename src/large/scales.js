// The three choices show actual dynamic body counts (including both
// halves of each parachute). Keep the selected tier local to each lab.
export const scales = {
  spectrometer: [768, 3072, 9216],
  diffraction: [1080, 2460, 6240],
  compression: [588, 2000, 7168],
  gyroscopes: [112, 302, 1022],
  parachutes: [288, 1152, 3200],
  domains: [768, 3072, 6912],
};

export const zeroGravity = new Set(['orbital', 'spectrometer', 'diffraction', 'compression', 'domains', 'deflector', 'binary', 'transfer', 'flyby']);
