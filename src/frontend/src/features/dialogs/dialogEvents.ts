// Other components open the dialogs of DialogHost through window events, so
// that they need not be inside it.

export const accountDialogEvent = "account:open";
export const noticeEvent = "notice:show";

export function requestAccountDialog(): void {
  window.dispatchEvent(new CustomEvent(accountDialogEvent));
}

/** Shows a short message at the bottom of the screen. */
export function showNotice(message: string): void {
  window.dispatchEvent(new CustomEvent(noticeEvent, { detail: message }));
}
