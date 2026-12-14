/**
 * Turning a recipe into something to send: plain text for messages and a
 * printable page (HTML) for print or PDF. Amounts come in already worked out
 * by the caller, so what's shared matches what's on screen: the same servings
 * and the same Metric / Cups choice.
 */
import { formatMinutes } from './minutes';
import { looksLikeStepHeading } from './ingredientLine';
import type { Recipe, RecipeIngredient } from './types';

export interface ShareIngredient {
  group?: string;
  /** "250 g", "1 1/2 cups", or "" when there's no amount. */
  amount: string;
  name: string;
  note?: string;
  optional?: boolean;
  /** A hint under the amount, such as "about 2 cups". */
  amountNote?: string;
}

export type ShareStep = { heading: string } | { number: number; text: string };

export interface RecipeShare {
  title: string;
  description?: string;
  servings: number;
  stats: Array<[string, string]>;
  ingredients: ShareIngredient[];
  steps: ShareStep[];
  notes?: string;
  sourceUrl?: string;
  /** A web or data address for the cover photo, when there is one to show. */
  photoUrl?: string;
}

/** Puts together what gets shared, from the recipe and the amounts as shown. */
export function buildRecipeShare(
  recipe: Recipe,
  ingredients: ReadonlyArray<RecipeIngredient>,
  opts: {
    servings: number;
    nameOf: (item: RecipeIngredient) => string;
    amountOf: (item: RecipeIngredient) => { text: string; note?: string };
    photoUrl?: string | null;
  },
): RecipeShare {
  const steps: ShareStep[] = [];
  let n = 0;
  recipe.steps.forEach((step, i) => {
    const text = step.text.trim();
    if (!text) return;
    // Same rule as the recipe page: "Garlic Confit:" names the steps below it.
    if (!step.photoUrl && i < recipe.steps.length - 1 && looksLikeStepHeading(text)) {
      steps.push({ heading: text.replace(/:+$/, '') });
    } else {
      steps.push({ number: ++n, text });
    }
  });

  const minutes = formatMinutes;
  const stats: Array<[string, string]> = [];
  if (recipe.prepMinutes) stats.push(['Prep', minutes(recipe.prepMinutes)]);
  if (recipe.cookMinutes) stats.push(['Cook', minutes(recipe.cookMinutes)]);
  if (recipe.prepMinutes && recipe.cookMinutes) stats.push(['Total', minutes(recipe.prepMinutes + recipe.cookMinutes)]);

  const photo = opts.photoUrl && /^(https?:|data:image\/|blob:)/i.test(opts.photoUrl) ? opts.photoUrl : undefined;

  return {
    title: recipe.title.trim(),
    description: recipe.description?.trim() || undefined,
    servings: Math.round(opts.servings * 100) / 100,
    stats,
    ingredients: ingredients.map((item) => {
      const amount = opts.amountOf(item);
      return {
        group: item.group?.trim() || undefined,
        amount: amount.text.trim(),
        name: opts.nameOf(item),
        note: item.note?.trim() || undefined,
        optional: item.optional || undefined,
        amountNote: amount.note || undefined,
      };
    }),
    steps,
    notes: recipe.notes?.trim() || undefined,
    sourceUrl: recipe.sourceUrl?.trim() || undefined,
    photoUrl: photo,
  };
}

const servingsText = (n: number) => `${n} ${n === 1 ? 'serving' : 'servings'}`;

function ingredientLine(item: ShareIngredient): string {
  let line = item.amount ? `${item.amount} ${item.name}` : item.name;
  if (item.note) line += `, ${item.note}`;
  if (item.optional) line += ' (optional)';
  if (item.amountNote) line += ` (${item.amountNote})`;
  return line;
}

/** Plain text for a message, email or notes app. */
export function recipeToText(r: RecipeShare): string {
  const out: string[] = [r.title];
  if (r.description) out.push('', r.description);
  out.push('', [`Makes ${servingsText(r.servings)}`, ...r.stats.map(([k, v]) => `${k} ${v}`)].join(' · '));

  if (r.ingredients.length) {
    out.push('', 'INGREDIENTS');
    let group: string | undefined;
    for (const item of r.ingredients) {
      if (item.group && item.group !== group) out.push('', `${item.group}:`);
      group = item.group;
      out.push(`- ${ingredientLine(item)}`);
    }
  }

  if (r.steps.length) {
    out.push('', 'METHOD');
    for (const step of r.steps) {
      if ('heading' in step) out.push('', `${step.heading}:`);
      else out.push(`${step.number}. ${step.text}`);
    }
  }

  if (r.notes) out.push('', 'NOTES', r.notes);
  if (r.sourceUrl) out.push('', `Source: ${r.sourceUrl}`);
  return out.join('\n');
}

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const paragraphs = (s: string) =>
  s
    .split(/\n\s*\n/)
    .map((p) => `<p>${escape(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');

/** A printable page: what gets printed, or saved as a PDF. Fits A4 and Letter. */
export function recipeToHtml(r: RecipeShare): string {
  const meta = [servingsText(r.servings), ...r.stats.map(([k, v]) => `${k} ${v}`)]
    .map((m) => `<span>${escape(m)}</span>`)
    .join('');

  let group: string | undefined;
  const ingredients = r.ingredients
    .map((item) => {
      const head = item.group && item.group !== group ? `<li class="group">${escape(item.group)}</li>` : '';
      group = item.group;
      const extra = [item.note ? `, ${escape(item.note)}` : '', item.optional ? ' <em>(optional)</em>' : '']
        .join('');
      const hint = item.amountNote ? `<small>${escape(item.amountNote)}</small>` : '';
      return `${head}<li><b>${escape(item.amount)}</b><span>${escape(item.name)}${extra}${hint}</span></li>`;
    })
    .join('');

  const steps = r.steps
    .map((s) =>
      'heading' in s
        ? `<li class="group">${escape(s.heading)}</li>`
        : `<li><b>${s.number}</b><span>${escape(s.text)}</span></li>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(r.title)}</title>
<style>
  @page { margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #241A12; margin: 0; font-size: 11pt; line-height: 1.45; }
  h1, h2 { font-family: Georgia, "Times New Roman", serif; font-weight: 700; margin: 0; }
  h1 { font-size: 24pt; line-height: 1.15; }
  h2 { font-size: 14pt; color: #B4441C; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1px solid #EDE3D5; }
  .photo { width: 100%; max-height: 220pt; object-fit: cover; border-radius: 10pt; margin-bottom: 12pt; }
  .desc { color: #6E5F52; margin: 6pt 0 0; }
  .meta { margin-top: 10pt; display: flex; flex-wrap: wrap; gap: 6pt; }
  .meta span { border: 1px solid #EDE3D5; border-radius: 99pt; padding: 2pt 9pt; font-size: 10pt; }
  ul, ol { list-style: none; margin: 0; padding: 0; }
  li { display: flex; gap: 10pt; padding: 4pt 0; break-inside: avoid; }
  .ing li b { flex: 0 0 82pt; }
  .ing li small { display: block; color: #6E5F52; }
  .steps li { padding: 5pt 0; }
  .steps li b { flex: 0 0 18pt; height: 18pt; border-radius: 9pt; background: #F6DCCD; color: #8E3415; text-align: center; font-size: 9.5pt; line-height: 18pt; }
  li.group { display: block; font-size: 9pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #6E5F52; padding-top: 8pt; }
  .notes p { margin: 0 0 6pt; }
  .source { margin-top: 16pt; font-size: 9.5pt; color: #6E5F52; word-break: break-all; }
  em { color: #6E5F52; font-style: normal; }
  @media screen { body { padding: 24px; max-width: 760px; margin: 0 auto; } }
</style>
</head>
<body>
${r.photoUrl ? `<img class="photo" src="${escape(r.photoUrl)}" alt="">` : ''}
<h1>${escape(r.title)}</h1>
${r.description ? `<p class="desc">${escape(r.description)}</p>` : ''}
<div class="meta">${meta}</div>
${r.ingredients.length ? `<h2>Ingredients</h2><ul class="ing">${ingredients}</ul>` : ''}
${r.steps.length ? `<h2>Method</h2><ol class="steps">${steps}</ol>` : ''}
${r.notes ? `<h2>Notes</h2><div class="notes">${paragraphs(r.notes)}</div>` : ''}
${r.sourceUrl ? `<p class="source">Source: ${escape(r.sourceUrl)}</p>` : ''}
</body>
</html>`;
}

/** A safe file name for the PDF, from the recipe title. */
export function recipeFileName(title: string): string {
  const name = title
    .replace(/[\\/:*?"<>|#%{}^~[\]`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${name || 'Recipe'}.pdf`;
}
