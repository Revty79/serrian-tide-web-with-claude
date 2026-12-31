"use client";

import { NoticePage } from "@/components/notice-page";

export default function PageError({ reset }: { reset: () => void }) {
  return <NoticePage title="This page didn’t open" action={<button type="button" className="st-button is-primary" onClick={reset}>Try again</button>}>Something went wrong on our side. What you saved before is safe.</NoticePage>;
}
