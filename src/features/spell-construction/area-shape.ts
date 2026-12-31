/** The area a Spell covers. The owner's rules don't say yet how wide a cone is or how large
 * each Sphere/Cube/Zone step is. That number is `missing`, and the G.O.D. gives it. */
export type AreaShape = {
  kind: 'radius' | 'cone' | 'line' | 'wall' | 'zone';
  feet: number | null;
  steps: number;
  missing: 'degrees' | 'feet' | null;
};

export function areaShape(shape: { ruleId: string; quantity: number } | undefined): AreaShape | undefined {
  if (!shape) return undefined;
  const steps = shape.quantity;
  switch (shape.ruleId) {
    case 'radius': return { kind: 'radius', feet: 10 + 10 * steps, steps, missing: null };
    case 'cone': return { kind: 'cone', feet: 30 + 10 * steps, steps, missing: 'degrees' };
    case 'line': return { kind: 'line', feet: 30 + 10 * steps, steps, missing: null };
    case 'wall': return { kind: 'wall', feet: 30 + 10 * steps, steps, missing: null };
    case 'sphere-cube-zone': return { kind: 'zone', feet: null, steps, missing: 'feet' };
    default: return undefined;
  }
}
