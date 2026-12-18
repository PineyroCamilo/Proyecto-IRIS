import type { Locale } from '../../../i18n/locales';
import { ar } from './ar';
import { en } from './en';
import { es } from './es';
import { hi } from './hi';
import type { PixelFitText } from './types';
import { zhHans } from './zh-hans';

export const pixelfitText: Record<Locale, PixelFitText> = { en, 'zh-hans': zhHans, hi, es, ar };
