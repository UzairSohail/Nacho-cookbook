/** Sending a recipe from the phone: the Android share sheet, a PDF file, or the system print dialog. */
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled';

/** What this device can do, so the menu only offers what works. */
export const exportAbilities = { pdfFile: true, print: true, copy: false };

export async function shareRecipeText(title: string, text: string): Promise<ShareOutcome> {
  const result = await Share.share({ title, message: text }, { dialogTitle: `Share ${title}` });
  return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
}

// A4 at 72 points per inch.
const PAGE = { width: 595, height: 842 };

export async function shareRecipePdf(title: string, html: string, fileName: string): Promise<ShareOutcome> {
  const { uri } = await Print.printToFileAsync({ html, ...PAGE });
  // Named after the recipe, so it isn't "a1b2c3.pdf" in someone's chat.
  let shareUri = uri;
  try {
    const named = new File(Paths.cache, fileName);
    if (named.exists) named.delete();
    new File(uri).move(named);
    shareUri = named.uri;
  } catch {
    // Keep the generated name if renaming fails.
  }
  await Sharing.shareAsync(shareUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Share ${title}` });
  return 'shared';
}

export async function printRecipe(html: string): Promise<ShareOutcome> {
  await Print.printAsync({ html, ...PAGE });
  return 'shared';
}

export async function copyRecipeText(_text: string): Promise<ShareOutcome> {
  return 'cancelled';
}

/** The cover photo in a form the PDF can show: phone photos are copied into the page. */
export async function printablePhoto(uri: string | null | undefined): Promise<string | undefined> {
  if (!uri) return undefined;
  if (/^(https?:|data:image\/)/i.test(uri)) return uri;
  if (!uri.startsWith('file:')) return undefined;
  try {
    const type = /\.png$/i.test(uri) ? 'png' : /\.webp$/i.test(uri) ? 'webp' : 'jpeg';
    return `data:image/${type};base64,${await new File(uri).base64()}`;
  } catch {
    return undefined;
  }
}
