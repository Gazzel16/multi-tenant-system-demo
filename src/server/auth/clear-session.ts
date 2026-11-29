import type { Response } from "express";
import {
  clear_oauth_cookies,
  clear_session_cookie,
} from "./session-cookie";

/** Clear the application session and any in-flight OAuth cookies. */
export function clearAuthSession(res: Response) {
  clear_session_cookie(res);
  clear_oauth_cookies(res);
}
