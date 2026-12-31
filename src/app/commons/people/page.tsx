import { redirect } from "next/navigation";

/** The Commons shows people beside the conversation now. Saved links still lead there. */
export default async function PeopleAddress({ searchParams }: { searchParams: Promise<{ find?: string | string[] }> }) {
  const { find } = await searchParams;
  redirect(typeof find === "string" && find ? `/commons?${new URLSearchParams({ show: "members", find })}` : "/commons?show=friends");
}
