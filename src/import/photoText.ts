/**
 * Reading a recipe's text from a photo, on Android: Google ML Kit text
 * recognition runs on the phone, so it works offline and costs nothing. The
 * web app has its own version in photoText.web.ts.
 */
import RecipeOcr from '@/modules/recipe-ocr';
import { ocrToText } from '@/src/core/ocrLayout';

export class PhotoTextError extends Error {}

/**
 * What to show when the phone's text reader fails: a plain sentence, then the
 * reader's own reason in small words, so a screenshot of it says what went wrong.
 */
export function photoErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  // Expo prefixes native errors with the function name; keep just the reason.
  const reason = raw.replace(/^Call to function '[^']*' has been rejected\.\s*(→\s*Caused by:\s*)?/i, '').trim().slice(0, 200);
  const base = 'Couldn’t read the writing in that picture. Try again, or paste the recipe text instead.';
  return reason ? `${base}\n(Reason: ${reason})` : base;
}

/** The recipe text in the picture at `uri`, ready for the paste-text reader. */
export async function readPhotoText(uri: string): Promise<string> {
  if (!RecipeOcr) {
    throw new PhotoTextError('Reading photos needs the installed Android app. Update to the newest test build.');
  }
  let blocks;
  try {
    blocks = await RecipeOcr.recognize(uri);
  } catch (e) {
    console.error('Photo import: text recognition failed', e);
    throw new PhotoTextError(photoErrorMessage(e));
  }
  return ocrToText(blocks);
}
