import type { ToolId } from './ids';

/**
 * What may be measured one day. Today the events stay inside the page: nobody
 * listens and nothing is sent. Figures and results are never part of them.
 */
export type AppEvent = { name: 'app_open' | 'calc_complete' | 'result_copy'; tool: ToolId | 'index' | 'graph' | 'geometry' | 'data' };
export const emit = (event: AppEvent): void => { document.dispatchEvent(new CustomEvent('iris:app', { detail: { app: 'abaco', ...event } })); };
