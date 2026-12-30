import { length } from './format.js';
/** Landlord letter. English on purpose: it is for a US housing provider. */
export function letter(plan, units, url) {
  const run = plan.runs.reduce((s, r) => s + r.length, 0);
  return `Date: ____________

Dear ____________,

I live at ____________. A member of my household uses a wheelchair or has difficulty with steps, and the entrance has a rise of ${length(plan.rise, units)}. I am asking for your permission to add a ramp as a reasonable modification under the Fair Housing Act.

Description of the work:
- Layout: ${plan.id === 'wall' ? 'along the wall' : plan.id === 'turn' ? 'one turn' : plan.id}
- Ramp length: ${length(run, units, { long: true })}, slope 1:${plan.slope}
- Clear width: ${length(plan.width - 3, units)}
- Space used: ${length(plan.out, units, { long: true })} out from the entrance by ${length(plan.side, units, { long: true })} along the building
- Plan: ${url}

The joint statement on reasonable modifications by HUD and the Department of Justice (March 5, 2008) lists adding a ramp at a primary entrance as an example of a modification that is typically reasonable. I understand that I am responsible for the cost, that the work must be done in a workmanlike manner, and that any required building permits must be obtained.
https://www.hud.gov/sites/documents/reasonable_modifications_mar08.pdf

Please reply in writing by ____________.

Thank you,
____________`;
}
