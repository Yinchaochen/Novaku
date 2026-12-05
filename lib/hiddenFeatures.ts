// Parts of the app that are hidden for now but kept in the code, so bringing one
// back is a single change here (lisum 2026-11-26, after user feedback).

/** Odyssey's settle-in task lines, the AI task-line creator card and History. */
export const ODYSSEY_TASK_LINES_VISIBLE = false;

/** The "show phone calendar events" switch under the Odyssey calendar. People who
 *  already turned it on still see it, so they can turn it off again. */
export const ODYSSEY_DEVICE_CALENDAR_VISIBLE = false;

/** Buddy (lisum 2026-12-05). Its tab left the tab bar on 2026-10-07; this also hides
 *  the Friends / Buddy switch on Social and its walkthrough step. Chats that began on
 *  a Buddy post stay reachable: they join the one Social list. */
export const BUDDY_VISIBLE = false;
