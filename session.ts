import type { Session } from "./types";

export interface AppOutletContext {
  session: Session;
  canWrite: boolean;
}
