import type { Locale } from '../../../i18n/locales';
import { ar } from './ar';
import { en, type Text } from './en';
import { es } from './es';
import { hi } from './hi';
import { zhHans } from './zh-hans';

export const empireText: Record<Locale, Text> = { en, 'zh-hans': zhHans, hi, es, ar };
export type { Text };
