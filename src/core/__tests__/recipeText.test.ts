import { describe, expect, it } from 'vitest';

import { NoRecipeTextError, parseMinutesText, parseRecipeText } from '../recipeText';
import { draftFromImport, draftToRecipe, hasErrors, validateDraft } from '@/src/state/recipeDraft';

/** What copying a WP Recipe Maker card from a browser gives: labels and values on separate lines, tick boxes, buttons. */
const WPRM_COPY = `Chocolate Chip Cookies
Print Recipe
Pin Recipe
4.92 from 37 votes
Soft and chewy cookies with crisp edges.

Prep Time
15
minutes
Cook Time
12
minutes
Total Time
27
minutes
Course Dessert
Cuisine American
Servings 24 cookies
Author Michelle

Ingredients
1x2x3x
▢ 2 1/4 cups (281 g) all-purpose flour
▢ 1 teaspoon baking soda
▢ ½ teaspoon salt
▢ 1 cup (2 sticks) unsalted butter, softened
▢ 2 large eggs

Instructions
Preheat the oven to 375ºF.
Whisk the flour, baking soda and salt together.
Cream the butter, then beat in the eggs.

Notes
Chill the dough for 30 minutes for thicker cookies.
Store in an airtight container for up to 5 days.

Nutrition
Calories: 180kcal | Carbohydrates: 22g`;

const SECTIONED = `Lemon Cheesecake Bars
https://www.lifeloveandsugar.com/lemon-cheesecake-bars/
Serves: 16
Prep time: 30 mins | Cook time: 1 hr 5 mins

INGREDIENTS
CRUST
1 1/2 cups graham cracker crumbs
6 tbsp butter, melted
Filling:
500g cream cheese, softened
3/4 cup sugar
Zest of 2 lemons

METHOD
Crust:
1. Mix the crumbs and butter and press into the tin.
2. Bake 10 minutes.
Filling:
Step 3
Beat the cream cheese and sugar until smooth.
- Stir in the zest and pour over the crust.`;

describe('parseRecipeText', () => {
  it('reads a copied recipe card, skipping buttons, ratings and nutrition', () => {
    const r = parseRecipeText(WPRM_COPY);
    expect(r.foundBy).toBe('pasted');
    expect(r.title).toBe('Chocolate Chip Cookies');
    expect(r.description).toBe('Soft and chewy cookies with crisp edges.');
    expect(r).toMatchObject({ prepMinutes: 15, cookMinutes: 12, servings: 24 });
    expect(r.tags).toEqual(['dessert', 'american']);
    expect(r.ingredients).toEqual([
      {
        items: [
          '2 1/4 cups (281 g) all-purpose flour',
          '1 teaspoon baking soda',
          '½ teaspoon salt',
          '1 cup (2 sticks) unsalted butter, softened',
          '2 large eggs',
        ],
      },
    ]);
    expect(r.instructions).toEqual([
      { steps: ['Preheat the oven to 375ºF.', 'Whisk the flour, baking soda and salt together.', 'Cream the butter, then beat in the eggs.'] },
    ]);
    expect(r.notes).toBe('Chill the dough for 30 minutes for thicker cookies.\nStore in an airtight container for up to 5 days.');
    expect(r.sourceUrl).toBe('');
  });

  it('keeps ingredient and step sections, and picks up the address', () => {
    const r = parseRecipeText(SECTIONED);
    expect(r.sourceUrl).toBe('https://www.lifeloveandsugar.com/lemon-cheesecake-bars/');
    expect(r).toMatchObject({ title: 'Lemon Cheesecake Bars', servings: 16, prepMinutes: 30, cookMinutes: 65 });
    expect(r.description).toBeUndefined();
    expect(r.ingredients.map((g) => g.heading)).toEqual(['CRUST', 'Filling']);
    expect(r.ingredients[1].items).toEqual(['500g cream cheese, softened', '3/4 cup sugar', 'Zest of 2 lemons']);
    expect(r.instructions).toEqual([
      { heading: 'Crust', steps: ['Mix the crumbs and butter and press into the tin.', 'Bake 10 minutes.'] },
      { heading: 'Filling', steps: ['Beat the cream cheese and sugar until smooth.', 'Stir in the zest and pour over the crust.'] },
    ]);
  });

  it('keeps the address the import was tried with when the text has none', () => {
    expect(parseRecipeText(WPRM_COPY, 'https://www.browneyedbaker.com/cookies/').sourceUrl).toBe(
      'https://www.browneyedbaker.com/cookies/',
    );
  });

  it('sorts a recipe with no headings into ingredients and steps', () => {
    const r = parseRecipeText(`Nan's scones

3 cups self-raising flour
1 cup cream
1 cup lemonade
Mix everything into a soft dough without overworking it, then pat it out 3 cm thick.
Cut into rounds and bake at 220°C for 12–15 minutes.`);
    expect(r.title).toBe("Nan's scones");
    expect(r.ingredients[0].items).toEqual(['3 cups self-raising flour', '1 cup cream', '1 cup lemonade']);
    expect(r.instructions[0].steps).toHaveLength(2);
  });

  it('joins an amount that the copy put on its own line', () => {
    const r = parseRecipeText('Toast\nIngredients\n2\nslices bread\n1 tbsp butter\nMethod\nToast it.');
    expect(r.ingredients[0].items).toEqual(['2 slices bread', '1 tbsp butter']);
  });

  it('reads details that a copy scattered over several lines', () => {
    const r = parseRecipeText(`Subscribe to my newsletter for the latest updates.
Beef Stew
 Author:Chef Sam  Prep: 15
minutes
 mins  Cook: 1
hour
 hr  Main  French
Servings4 Tap or hover to scale
A rich stew for cold nights, slow cooked until tender.
Ingredients
Cups
Metric
▢
1 kg beef chuck, cubed
BRAISE
▢
2 cups beef stock
Cook Mode
Prevent screen from sleeping
Instructions
BROWN
Brown the beef in batches.
SIMMER
Add the stock and simmer.`);
    expect(r).toMatchObject({ title: 'Beef Stew', prepMinutes: 15, cookMinutes: 60, servings: 4 });
    expect(r.description).toBe('A rich stew for cold nights, slow cooked until tender.');
    expect(r.ingredients).toEqual([{ items: ['1 kg beef chuck, cubed'] }, { heading: 'BRAISE', items: ['2 cups beef stock'] }]);
    expect(r.instructions.map((g) => g.heading)).toEqual(['BROWN', 'SIMMER']);
  });

  it('reads a caption with amounts after the names and a method sub-heading', () => {
    const r = parseRecipeText(
      'Cheesy Garlic Bread\n\nIngredients\nGarlic, 50g\nOlive oil, 1/2 Cup\nChili Flakes, 1/2 tsp (optional)\nMozarella cheese\n\n' +
        'Method\nGarlic Confit\nSimmer garlic cloves in olive oil on low heat for 25-30 mins until soft.\nGarlic Bread\nMash the garlic with the butter.\nEnjoy',
    );
    expect(r.instructions).toEqual([
      { heading: 'Garlic Confit', steps: ['Simmer garlic cloves in olive oil on low heat for 25-30 mins until soft.'] },
      { heading: 'Garlic Bread', steps: ['Mash the garlic with the butter.', 'Enjoy'] },
    ]);
    const saved = draftToRecipe(draftFromImport(r, 2));
    expect(saved.ingredients[0]).toMatchObject({ name: 'Garlic', quantity: 50, unit: 'g', scalable: true });
    expect(saved.ingredients[2]).toMatchObject({ name: 'Chili Flakes', quantity: 0.5, unit: 'tsp', optional: true });
    expect(saved.ingredients[3]).toMatchObject({ name: 'Mozarella cheese', quantity: null, scalable: false });
    expect(saved.steps.map((s) => s.text)).toEqual([
      'Garlic Confit:',
      'Simmer garlic cloves in olive oil on low heat for 25-30 mins until soft.',
      'Garlic Bread:',
      'Mash the garlic with the butter.',
      'Enjoy',
    ]);
  });

  it('says so when there are no ingredients', () => {
    expect(() => parseRecipeText('Just a story about my holiday.')).toThrow(NoRecipeTextError);
    expect(() => parseRecipeText('')).toThrow(NoRecipeTextError);
  });

  it('opens in the editor and saves cleanly', () => {
    const d = draftFromImport(parseRecipeText(SECTIONED), 2);
    expect(d.lines[0]).toMatchObject({ kind: 'heading', text: 'CRUST' });
    expect(d.lines[1]).toMatchObject({ amount: '1 1/2', unit: 'cups', name: 'Graham cracker crumbs' });
    expect(hasErrors(validateDraft(d))).toBe(false);
    const saved = draftToRecipe(d);
    expect(saved.ingredients.find((i) => i.name === 'Cream cheese')).toMatchObject({ quantity: 500, group: 'Filling' });
    expect(saved.steps[0].text).toBe('Crust:');
    expect(saved.steps[1].text).toBe('Mix the crumbs and butter and press into the tin.');
  });
});

describe('parseRecipeText with text read from a photo', () => {
  // What the web photo reader made of a recipe app screenshot (Chapli Kabob Taco).
  const photo = `Chapli Kabob Taco

INGREDIENTS

Ingredients
» 11b ground beef

» 1 cup finely diced onion

» 1 cup chopped cilantro

*» 1/3 cup chopped tomatoes

» 2 tsp ginger paste
» 1 tbsp garlic paste

» 1 whole beaten egg
» 3 tbsp cornstarch
» thai Chili Pepper

Seasoning Mix
» 1 tbsp cumin powder

+ 1 tbsp coriander powder

» 1 tsp whole fennel seeds

» 1 tsp garam masala powder

* 1 tsp turmeric powder

+ 1/4 tsp cardamom powder

» 1/4 tsp clove powder

* 1tsp sugar

» 1 tbsp salt

Sauce Mix

» 1.5 cup cilantro bunch
» 1 whole juice of lime
2 tbsp diced shallots

» 3 whole garlic

« thai Chili peppers

* 1 cup yogurt

* 1 tsp cumin

» 1 tsp sugar

* 1/2 tsp salt

DIRECTIONS

1. Marinate the Beef First, marinate the beef by combining diced onions, chopped cilantro, chopped tomatoes, ginger paste, garlic paste, beaten egg, cornstarch, thai chili pepper, and our seasoning mix. Try not to get too much pulp from the tomato. Refrigerate for 3 hours.

2. Cilantro Sauce To make the cilantro sauce, combine cilantro, juice of lime, shallots, garlic, and thai chili peppers in a blender.

Blend until you get a smooth paste. You will need to scrape the sides of the blender a few times.

3. Mix with Yogurt Mix well with yogurt, cilantro paste, yogurt, cumin, sugar, and salt in a bowl. Taste and adjust for salt and

lime.

4. Make Layer of Beef On a tortilla, smash in the ground beef. Be sure to have a thin layer. You do not want this to be thick.

5. Cook Beef On a pan, on medium heat, add some oil and cook it ground beef face down first for about 3-5 mins. Then flip and

cook for another 1 min.

6. Top with Sauce Add the cilantro sauce on top and serve.`;

  it('reads misread bullets, part headings and steps split over lines', () => {
    const r = parseRecipeText(photo);
    expect(r.ingredients.map((g) => [g.heading, g.items.length])).toEqual([
      [undefined, 9],
      ['Seasoning Mix', 9],
      ['Sauce Mix', 9],
    ]);
    expect(r.ingredients[1].items[1]).toBe('1 tbsp coriander powder');
    expect(r.ingredients[2].items[4]).toBe('thai Chili peppers');
    expect(r.instructions).toHaveLength(1);
    expect(r.instructions[0].steps).toHaveLength(6);
    expect(r.instructions[0].steps[1]).toMatch(/blender\. Blend until you get a smooth paste\./);
    expect(r.instructions[0].steps[2]).toMatch(/adjust for salt and lime\.$/);
  });
});

describe('parseMinutesText', () => {
  it.each([
    ['15 minutes', 15],
    ['1 hr 5 mins', 65],
    ['1 hour 20 minutes', 80],
    ['1h20m', 80],
    ['45', 45],
    ['2 hours', 120],
    ['soon', undefined],
  ])('%s', (s, m) => expect(parseMinutesText(s)).toBe(m));
});
