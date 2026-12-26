// Open the comparable scenario without passing PhysX-only scene controls.
export function comparisonUrl(lang, scene, solver, standalone = Boolean(globalThis.labPreviews)) {
  const experiment = scene === 'projectile' ? 'flight' : scene === 'collision' ? 'collision' : 'stack';
  const params = new URLSearchParams({ lang, case: experiment });
  if (solver === 'PGS') params.set('a', 'physx-pgs');
  return (standalone ? '?view=compare&' : './compare.html?') + params;
}
