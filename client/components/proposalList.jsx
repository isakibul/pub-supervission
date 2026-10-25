"use client";
import useInitialLoad from "@/lib/useInitialLoad";
import Link from 'next/link';
import { useCallback, useState } from 'react';
import Button from '@/components/button';
import { proposalStatusLabels } from '@/components/proposalHistory';
import { proposalDate } from '@/components/proposalDetails';
export default function ProposalList({ supervisor = false }) {
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(supervisor ? '/api/supervision' : '/api/proposals', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      setProposals(result.proposals);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [supervisor]);
  useInitialLoad(load);
  const filtered = proposals.filter(item => `${item.title} ${item.workspaceName} ${item.researchArea}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="rounded-panel border border-border bg-surface p-6 shadow-panel"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-lg font-semibold">{supervisor ? "Assigned Projects" : "Submitted Proposals"} <span className="ml-2 text-primary">{proposals.length}</span></h2><Button onClick={load} appearance="outline" size="small" disabled={loading}>Refresh List</Button></div><label htmlFor="proposalSearch">Search Proposals</label><input id="proposalSearch" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Title, workspace or research area" />
    {loading ? <p role="status" className="text-sm text-text-muted">Loading proposals…</p> : error ? <p role="alert" className="text-sm text-text-secondary">{error}</p> : filtered.length ? <ul className="mb-0 mt-5 list-none divide-y divide-border p-0">{filtered.map(item => <li key={item.workspaceId} className="py-5"><Link className="text-base font-semibold text-primary hover:underline [overflow-wrap:anywhere]" href={supervisor ? `/supervisor/projects/${item.workspaceId}` : `/department/proposals/${item.workspaceId}`}>{item.title}</Link><p className="text-sm font-semibold text-primary">{proposalStatusLabels[item.proposalStatus] || "Pending Review"}{item.status === "active" ? " · Active Project" : ""}</p><p className="text-sm text-text-secondary">{item.workspaceName} · {item.memberCount} Member{item.memberCount === 1 ? '' : 's'} · {item.researchArea}</p><p className="text-sm text-text-muted">Preferred Supervisor: {item.supervisorPreference.name}</p>{supervisor && <Link href={`/supervisor/chat/${item.workspaceId}`} className="mb-3 mr-5 inline-block text-sm font-semibold text-primary hover:underline">Open Chat →</Link>}<p className="mb-0 text-[13px] text-text-muted">Submitted {proposalDate(item.submittedAt)}</p></li>)}</ul> : <p className="text-sm text-text-muted">{proposals.length ? 'No proposals match your search.' : supervisor ? 'Projects assigned to you by the coordinator will appear here.' : 'Submitted team proposals will appear here. Student drafts remain private to their teams.'}</p>}
  </section>;
}
