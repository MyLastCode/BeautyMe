"use client";

import { Toggle } from "./FormControls";

/**
 * A Toggle inside a form that posts to a Server Action as soon as it changes.
 * Without JavaScript the form's own submit button (rendered by the caller) still works.
 */
export function AutoSubmitToggle(props: Parameters<typeof Toggle>[0]) {
  return <Toggle {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
