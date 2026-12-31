import { connection } from "next/server";
import { NoticePage } from "@/components/notice-page";

export default async function NotFound() {
  // Made for each request, because the help button depends on the address.
  await connection();
  return <NoticePage title="This page isn’t here">The address may be mistyped, or the page may have moved.</NoticePage>;
}
