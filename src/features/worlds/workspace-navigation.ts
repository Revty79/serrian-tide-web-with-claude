/** Asks the open editor before leaving it. An editor with unsaved work can hold the move and call `proceed` later. */
export function requestWorkspaceNavigation(name: string, proceed: () => void) {
  const event = new CustomEvent("atlas:request-navigation", { cancelable: true, detail: { name, proceed } });
  if (window.dispatchEvent(event)) proceed();
}
