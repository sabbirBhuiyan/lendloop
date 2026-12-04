/**
 * Clerk's sign-in modal and account menu, dressed in the app's tokens so
 * they read as part of LendLoop rather than a third-party widget.
 * Colours Clerk derives shades from (backdrop, borders) are set on the
 * elements directly, since a CSS variable can't be lightened in JS.
 */
const CARD = {
  boxShadow: '0 0 0 1px var(--color-ink), var(--shadow-lift)',
  borderRadius: 'var(--radius-entry)',
};

export const clerkAppearance = {
  variables: {
    colorPrimary: 'var(--color-ink)',
    colorPrimaryForeground: 'var(--color-paper)',
    colorForeground: 'var(--color-ink)',
    colorMutedForeground: 'var(--color-muted)',
    colorMuted: 'var(--color-paper-3)',
    colorBackground: 'var(--color-paper-2)',
    colorInput: 'var(--color-paper-2)',
    colorInputForeground: 'var(--color-ink)',
    colorNeutral: 'var(--color-ink)',
    colorDanger: 'var(--color-error)',
    colorSuccess: 'var(--color-green)',
    colorShadow: 'var(--color-ink)',
    fontFamily: 'var(--font-body)',
    fontFamilyButtons: 'var(--font-body)',
    borderRadius: 'var(--radius-pill)',
  },
  elements: {
    modalBackdrop: {
      background: 'color-mix(in oklab, var(--color-ink) 42%, transparent)',
    },
    cardBox: CARD,
    userButtonPopoverCard: CARD,
    headerTitle: {
      fontFamily: 'var(--font-display)',
      fontWeight: 600,
      letterSpacing: '-0.02em',
      // The app's h1 measure would push it off centre.
      maxWidth: 'none',
    },
    formFieldInput: {
      border: '1px solid var(--color-muted)',
      boxShadow: 'none',
    },
    socialButtonsBlockButton: {
      border: '1px solid var(--color-rule)',
    },
  },
};
