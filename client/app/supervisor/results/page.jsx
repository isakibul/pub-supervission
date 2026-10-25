import { getRoleUser } from '@/lib/roleSession';
import DefenceManager from '@/components/defenceManager';
export const metadata = { title: 'Results | Synoria' };
export default async function Page() { await getRoleUser('supervisor'); return <main className="mx-auto max-w-[1240px] px-[5%] py-10"><h1 className="mb-8 mt-0 text-3xl font-semibold">Results</h1><DefenceManager role="supervisor" resultsOnly /></main>; }
