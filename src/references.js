// Ideal predictions share the apparatus dimensions used by the live scenes.
export const bobRadius = .327;
export const slideLength = 8;
export const equivalentLength = length => length + .4 * bobRadius ** 2 / length;

// Finite-amplitude period of the hinged solid sphere. The complementary
// modulus is cos(theta/2). See NIST DLMF 22.19(i) and 19.8.5.
export function bobPeriod(length, degrees, gravity) {
  if (gravity >= 0 || length <= 0 || Math.abs(degrees) >= 180) return null;
  let a = 1, b = Math.cos(degrees * Math.PI / 360);
  for (let i = 0; i < 16 && a - b > Number.EPSILON; i++) {
    [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  }
  return 2 * Math.PI * Math.sqrt(equivalentLength(length) / -gravity) / a;
}

export function flightDuration(vy, height, gravity) {
  return gravity < 0 ? (vy + Math.sqrt(vy * vy - 2 * gravity * height)) / -gravity : Infinity;
}

export const referenceCases = ['projectile', 'incline', 'collision', 'wave'];

export function prediction(scene, values, gravity) {
  const { speed, angle, length, height, frictionA, massA, massB, restitution } = values;
  // Both carts are locked to the rail and ignore gravity. B starts at rest.
  if (scene === 'collision') return (1 + restitution) * massA * speed / (massA + massB);
  if (gravity >= 0) return null;
  if (scene === 'wave') return bobPeriod(length, angle, gravity);
  const theta = angle * Math.PI / 180;
  if (scene === 'projectile') {
    return speed * Math.cos(theta) * flightDuration(speed * Math.sin(theta), height, gravity);
  }
  if (scene === 'incline') {
    if (frictionA >= Math.tan(theta)) return null;
    const acceleration = -gravity * (Math.sin(theta) - frictionA * Math.cos(theta));
    return Math.sqrt(2 * slideLength / acceleration);
  }
  return null;
}
