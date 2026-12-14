import { describe, expect, it } from 'vitest';

import { buildRecipeShare, recipeFileName, recipeToHtml, recipeToText } from '../recipeShare';
import { kitchenAmount } from '../kitchenAmount';
import { scaleIngredients } from '../scaling';
import type { Recipe } from '../types';
import { catalog, pancakes } from './fixtures';

const curry: Recipe = {
  id: 'curry',
  title: 'Butter <chicken>',
  description: 'Weeknight curry.',
  servings: 4,
  prepMinutes: 10,
  cookMinutes: 30,
  ingredients: [
    { ingredientId: 'butter', quantity: 50, unit: 'g', scalable: true, group: 'For the sauce' },
    { ingredientId: 'garlic', quantity: 3, unit: 'clove', scalable: true, group: 'For the sauce', note: 'crushed' },
    { ingredientId: 'salt', quantity: null, unit: null, scalable: false, note: 'to taste', optional: true },
  ],
  steps: [{ text: 'Sauce:' }, { text: 'Melt the butter.' }, { text: '' }, { text: 'Add garlic & simmer.' }],
  notes: 'Keeps 3 days.\n\nFreezes well.',
  sourceUrl: 'https://www.recipetineats.com/butter-chicken/',
};

const share = (recipe: Recipe, factor: number, view: 'metric' | 'cups' = 'metric') =>
  buildRecipeShare(recipe, scaleIngredients(recipe, factor), {
    servings: recipe.servings * factor,
    nameOf: (i) => catalog.get(i.ingredientId)?.name ?? i.ingredientId,
    amountOf: (i) => {
      const q = (i as { scaledQuantity?: number | null }).scaledQuantity;
      if (q == null) return { text: '' };
      const ing = catalog.get(i.ingredientId);
      return kitchenAmount(q, i.unit, 'metric', { name: ing?.name, density: ing?.density, view });
    },
    photoUrl: 'file:///local/photo.jpg',
  });

describe('recipe sharing', () => {
  it('writes scaled text with groups, headings and numbered steps', () => {
    const text = recipeToText(share(curry, 2));
    expect(text).toContain('Makes 8 servings · Prep 10 min · Cook 30 min · Total 40 min');
    expect(text).toContain('For the sauce:\n- 100 g Butter\n- 6 clove Garlic, crushed');
    expect(text).toContain('- Salt, to taste (optional)');
    expect(text).toContain('METHOD\n\nSauce:\n1. Melt the butter.\n2. Add garlic & simmer.');
    expect(text).toContain('Source: https://www.recipetineats.com/butter-chicken/');
    expect(text.startsWith('Butter <chicken>\n\nWeeknight curry.')).toBe(true);
  });

  it('shows long times in hours and minutes', () => {
    const text = recipeToText(share({ ...curry, prepMinutes: 20, cookMinutes: 100 }, 2));
    expect(text).toContain('Prep 20 min · Cook 1 hr 40 min · Total 2 hr');
  });

  it('follows the Metric / Cups choice', () => {
    expect(recipeToText(share(pancakes, 1, 'metric'))).toMatch(/- 250 ml Milk/);
    expect(recipeToText(share(pancakes, 1, 'cups'))).toMatch(/- 1 cup Milk/);
  });

  it('escapes the printable page and leaves out local photos', () => {
    const html = recipeToHtml(share(curry, 1));
    expect(html).toContain('<h1>Butter &lt;chicken&gt;</h1>');
    expect(html).toContain('Add garlic &amp; simmer.');
    expect(html).toContain('<p>Keeps 3 days.</p><p>Freezes well.</p>');
    expect(html).not.toContain('<img');
    const withPhoto = buildRecipeShare(curry, curry.ingredients, {
      servings: 4,
      nameOf: () => 'x',
      amountOf: () => ({ text: '' }),
      photoUrl: 'https://example.com/a.jpg',
    });
    expect(recipeToHtml(withPhoto)).toContain('<img class="photo" src="https://example.com/a.jpg"');
  });

  it('makes a safe file name', () => {
    expect(recipeFileName('Mum\'s "best" lasagne / v2')).toBe("Mum's best lasagne v2.pdf");
    expect(recipeFileName('???')).toBe('Recipe.pdf');
  });
});
