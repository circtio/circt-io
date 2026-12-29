import { articles } from './articles.mjs';

export const cases = Object.fromEntries(articles.map(a => [a.slug, a.mutation]));

export function agentTask(slug) {
  const { task, from, to } = cases[slug];
  return `In a temporary directory, save https://circt.io/labs/${slug}/example.rb as example.rb. Run ruby example.rb and confirm the baseline passes.

Copy example.rb to modified.rb. ${task}

Make this one edit in modified.rb and keep the assertions unchanged.

- ${from}
+ ${to}

Run ruby modified.rb. Report the first failing check, its expected and observed values, and the signal or source line that explains the difference. Confirm the original script still passes.`;
}
