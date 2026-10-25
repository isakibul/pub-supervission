import { getRoleUser } from '@/lib/roleSession';
import CoordinatorMonitoring from '@/components/coordinatorMonitoring';
export const metadata = { title: 'Coordinator Dashboard | Synoria' };
export default async function Page() {
  await getRoleUser('department');
  return <main className="mx-auto max-w-[1440px] px-[5%] py-10"><h1 className="mb-8 mt-0 text-3xl font-semibold">Coordinator Dashboard</h1><CoordinatorMonitoring /></main>;
}
