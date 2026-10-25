import { getRoleUser } from "@/lib/roleSession";
import WorkspaceManager from "@/components/workspaceManager";
export const metadata = { title: "Team Invitations | Synoria" };
export default async function Page() {
  const user = await getRoleUser("student");
  return <div className="mx-auto max-w-[1240px] px-[5%] py-10"><h1 className="mb-8 mt-0 text-3xl font-semibold">Team Invitations</h1><WorkspaceManager userId={user.id} view="invitations" /></div>;
}
