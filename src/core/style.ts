import type { TokenStyle } from './types';

/** `fontStyle: ''` counts: it clears the theme's bold or italic. */
export const hasStyle = (style: TokenStyle | null | undefined): style is TokenStyle => Boolean(style && (style.fg || style.fontStyle !== null));
