/** Sending a recipe from the browser: the Web Share sheet where there is one, the clipboard, or print (which can save a PDF). */
export type ShareOutcome = 'shared' | 'copied' | 'cancelled';

const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/** What this browser can do, so the menu only offers what works. */
export const exportAbilities = { pdfFile: false, print: true, copy: true };

export async function copyRecipeText(text: string): Promise<ShareOutcome> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return 'copied';
  }
  // Older browsers: a hidden text box and the copy command.
  const box = document.createElement('textarea');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.position = 'fixed';
  box.style.opacity = '0';
  document.body.appendChild(box);
  box.select();
  const ok = document.execCommand('copy');
  box.remove();
  if (!ok) throw new Error('Copy failed');
  return 'copied';
}

export async function shareRecipeText(title: string, text: string): Promise<ShareOutcome> {
  if (canShare()) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
      // Not allowed here (some desktop browsers): fall back to copying.
    }
  }
  return copyRecipeText(text);
}

export async function shareRecipePdf(_title: string, html: string, _fileName: string): Promise<ShareOutcome> {
  return printRecipe(html);
}

/** Prints the recipe page from a hidden frame; the print dialog also offers "Save as PDF". */
export async function printRecipe(html: string): Promise<ShareOutcome> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  await new Promise<void>((resolve) => {
    const images = Array.from(doc.images).filter((img) => !img.complete);
    if (!images.length) return resolve();
    let left = images.length;
    const done = () => --left <= 0 && resolve();
    images.forEach((img) => {
      img.onload = done;
      img.onerror = done;
    });
    setTimeout(resolve, 3000);
  });
  frame.contentWindow!.focus();
  frame.contentWindow!.print();
  // Some browsers return from print() straight away; give the dialog time before removing the frame.
  setTimeout(() => frame.remove(), 60_000);
  return 'shared';
}

/** The cover photo in a form the printed page can show. */
export async function printablePhoto(uri: string | null | undefined): Promise<string | undefined> {
  return uri && /^(https?:|data:image\/|blob:)/i.test(uri) ? uri : undefined;
}
