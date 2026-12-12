import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View as RNView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, Text, useTheme, type IconName } from '@/components/Themed';
import { Fonts } from '@/constants/Colors';
import { recipeFileName, recipeToHtml, recipeToText, type RecipeShare } from '@/src/core';
import {
  copyRecipeText,
  exportAbilities,
  printRecipe,
  shareRecipePdf,
  shareRecipeText,
  type ShareOutcome,
} from '@/src/share/recipeExport';

/**
 * The "Share recipe" sheet: send the recipe as text, as a PDF, print it, or copy it.
 * What's shared is what's on screen: the servings and Metric / Cups chosen.
 */
export function ShareRecipeSheet({
  visible,
  onClose,
  share,
  measureLabel,
}: {
  visible: boolean;
  onClose: () => void;
  share: RecipeShare;
  measureLabel: string;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);

  const close = () => {
    setNote(null);
    onClose();
  };

  const run = async (action: () => Promise<ShareOutcome>, failure: string) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const outcome = await action();
      if (outcome === 'copied') setNote({ text: 'Copied. Paste it into a message, email or notes.', ok: true });
      else if (outcome === 'shared') close();
    } catch {
      setNote({ text: failure, ok: false });
    } finally {
      setBusy(false);
    }
  };

  const text = () => recipeToText(share);
  const html = () => recipeToHtml(share);

  type Option = { icon: IconName; title: string; detail: string; onPress: () => void };
  const options = ([
    {
      icon: 'text',
      title: 'Share as text',
      detail: exportAbilities.copy ? 'Send it in a message or email. Copies it if this browser can’t share.' : 'Send it in WhatsApp, Messages, email or notes.',
      onPress: () => run(() => shareRecipeText(share.title, text()), 'Couldn’t share the recipe. Try again.'),
    },
    exportAbilities.pdfFile
      ? {
          icon: 'pdf',
          title: 'Share as PDF',
          detail: 'A tidy one-page file, with the photo, to send or save.',
          onPress: () =>
            run(() => shareRecipePdf(share.title, html(), recipeFileName(share.title)), 'Couldn’t make the PDF. Try again.'),
        }
      : null,
    exportAbilities.print
      ? {
          icon: 'print',
          title: exportAbilities.pdfFile ? 'Print' : 'Print or save as PDF',
          detail: exportAbilities.pdfFile
            ? 'Send it to a printer.'
            : 'Opens the print window. Pick “Save as PDF” there for a file.',
          onPress: () => run(() => printRecipe(html()), 'Couldn’t open printing. Try again.'),
        }
      : null,
    exportAbilities.copy
      ? {
          icon: 'copy',
          title: 'Copy text',
          detail: 'Copies the whole recipe to paste anywhere.',
          onPress: () => run(() => copyRecipeText(text()), 'Couldn’t copy. Try Share as text instead.'),
        }
      : null,
  ] as Array<Option | null>).filter((o): o is Option => !!o);

  const servingsText = `${share.servings} ${share.servings === 1 ? 'serving' : 'servings'}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <RNView style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" accessibilityRole="button" />
        <RNView
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: c.background, paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
          <RNView style={styles.head}>
            <RNView style={{ flex: 1, gap: 2 }}>
              <Text variant="heading" accessibilityRole="header">Share recipe</Text>
              <Text variant="muted" style={{ fontSize: 14 }}>
                {servingsText} · {measureLabel}, as on screen
              </Text>
            </RNView>
            <IconButton icon="close" label="Close" tone="sunken" size={40} onPress={close} />
          </RNView>
          <RNView style={[styles.list, { backgroundColor: c.card, borderColor: c.border }]}>
            {options.map((o, i) => (
              <Pressable
                key={o.title}
                accessibilityRole="button"
                accessibilityHint={o.detail}
                accessibilityState={{ disabled: busy }}
                disabled={busy}
                onPress={o.onPress}
                style={({ pressed }) => [
                  styles.option,
                  { borderTopColor: c.border, borderTopWidth: i ? 1 : 0, opacity: busy ? 0.5 : pressed ? 0.6 : 1 },
                ]}>
                <RNView style={[styles.optionIcon, { backgroundColor: c.tintSoft }]}>
                  <Icon name={o.icon} size={20} color={c.onTintSoft} />
                </RNView>
                <RNView style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16 }}>{o.title}</Text>
                  <Text variant="muted" style={{ fontSize: 13, lineHeight: 18 }}>{o.detail}</Text>
                </RNView>
              </Pressable>
            ))}
          </RNView>
          {note ? (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: note.ok ? c.accent : c.tint, fontFamily: Fonts.bodyBold }}>
              {note.text}
            </Text>
          ) : null}
        </RNView>
      </RNView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 14, 10, 0.45)' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 14,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 14 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, minHeight: 64 },
  optionIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
