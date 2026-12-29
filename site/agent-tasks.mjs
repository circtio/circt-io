import { processorCases } from './processor-cases.mjs';
import { systemCases } from './system-cases.mjs';

export const cases = { ...processorCases, ...systemCases };

export function agentTask(slug) {
  const { task } = cases[slug];
  return `With the required Ruby gems installed, create a temporary directory and download https://circt.io/labs/${slug}/example.rb into it. Run ruby example.rb there and verify the baseline passes.

Copy example.rb to modified.rb. In modified.rb, keep all expected values and assertions unchanged. ${task}

Run ruby modified.rb. Report the diff and the first failing check. Confirm that ruby example.rb still passes.`;
}
