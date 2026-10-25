import { getRoleUser } from "@/lib/roleSession";
import WorkspaceManager from "@/components/workspaceManager";
export const metadata = { title: "My Workspace | Synoria" };
export default async function Page({ params }) {
  const user = await getRoleUser("student");
  const { id } = await params;
  return <div className="mx-auto max-w-[1240px] px-[5%] py-10"><h1 className="mb-8 mt-0 text-3xl font-semibold">My Project</h1><WorkspaceManager userId={user.id} workspaceId={id} /></div>;
}
