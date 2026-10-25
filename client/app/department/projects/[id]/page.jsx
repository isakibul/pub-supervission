import { getRoleUser } from '@/lib/roleSession';
import CoordinatorProject from '@/components/coordinatorProject';
export const metadata = { title: 'Project Monitoring | Synoria' };
export default async function Page({ params }) {
  await getRoleUser('department');
  const { id } = await params;
  return <main className="mx-auto max-w-[1240px] px-[5%] py-10"><CoordinatorProject key={id} workspaceId={id} /></main>;
}
