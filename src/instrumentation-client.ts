import { restoreMessages } from "@/platform/messages";

// Runs in the browser before any page does.
if (process.env.NODE_ENV === "production") restoreMessages();
