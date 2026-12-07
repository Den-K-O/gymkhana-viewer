/** All UI text, in the session's language (i18n.ts). */
import { LANG } from './i18n';
import { en, type Strings } from './strings.en';
import { uk } from './strings.uk';

export type { Strings };
export const S: Strings = LANG === 'uk' ? uk : en;
