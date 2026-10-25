import { getRoleUser } from '@/lib/roleSession';
import RubricManager from '@/components/rubricManager';
export const metadata = { title: 'Evaluation Rubrics | Synoria' };
export default async function Page() { await getRoleUser('department'); return <main className="mx-auto max-w-[1240px] px-[5%] py-10"><h1 className="mb-8 mt-0 text-3xl font-semibold">Evaluation Rubrics</h1><RubricManager /></main>; }
