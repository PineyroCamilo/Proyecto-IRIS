import { ID } from './config';

/**
 * What may be measured one day, and nothing else. Today the events stay inside
 * the page: nobody listens and nothing is sent. The types leave no room for
 * file names, images, sizes or free text. See docs/PIXELFIT-V1.md.
 */
export type AppEvent =
  | { name: 'app_open' }
  | { name: 'edit_start'; images: number }
  | { name: 'edit_complete'; images: number; format: 'jpg' | 'png' | 'webp' | 'mixed' }
  | { name: 'download'; kind: 'single' | 'zip'; images: number };

export const emit = (event: AppEvent): void => {
  document.dispatchEvent(new CustomEvent('iris:app', { detail: { app: ID, ...event } }));
};
