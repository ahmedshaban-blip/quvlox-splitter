import type { Section } from '../entities/source-file.ts';
import { planParts } from './part-planner.ts';
import { cpLength } from './python-compat.ts';

export interface PartPrediction {
  readonly parts: number;
  /** Characters in each part, in order. */
  readonly sizes: readonly number[];
  readonly chars: number;
  /** Files bigger than one part, which the writer cuts on line breaks. */
  readonly splitFiles: number;
}

/** The planner the run uses, so the predicted count is the count it will write. */
export function predictParts(sections: readonly Section[], chunk: number): PartPrediction {
  const planned = planParts(sections, chunk);
  const sizes = planned.map((part) => part.reduce((sum, item) => sum + cpLength(item.text), 0));
  return {
    parts: sizes.length,
    sizes,
    chars: sizes.reduce((sum, size) => sum + size, 0),
    splitFiles: sections.filter((section) => cpLength(section.text) > chunk).length,
  };
}
