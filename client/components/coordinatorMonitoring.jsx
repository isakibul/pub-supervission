"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Button from '@/components/button';
import { dateFor, labelFor } from '@/lib/monitoringFormat';
const initial = { search: '', status: '', workType: '', risk: '', supervisorId: '' };
const fieldClass = 'min-w-0 rounded-control border border-border bg-surface-soft px-3 py-2.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary';
export default function CoordinatorMonitoring() {
  const [filters, setFilters] = useState(initial), [query, setQuery] = useState(''), [tick, setTick] = useState(0);
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  useEffect(() => {
    let current = true, running = false;
    const controller = new AbortController();
    async function load() {
      if (running) return;
      running = true;
      try {
        const response = await fetch(`/api/monitoring?${query}`, { cache: 'no-store', signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to load project monitoring.');
        if (current) { setData(result); setError(''); }
      } catch (err) { if (current && err.name !== 'AbortError') setError(err.message); }
      finally { running = false; if (current) setLoading(false); }
    }
    load();
    const refresh = () => { if (document.visibilityState === 'visible') load(); };
    const timer = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { current = false; controller.abort(); clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [query, tick]);
  function apply(event) {
    event.preventDefault(); setLoading(true);
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    setQuery(params.toString()); setTick(value => value + 1);
  }
  function page(number) { const params = new URLSearchParams(query); params.set('page', String(number)); setLoading(true); setQuery(params.toString()); }
  const summary = data?.summary;
  return <div className="space-y-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="m-0 text-sm text-text-secondary">Monitor your department’s projects and theses.</p><Button appearance="outline" size="small" onClick={() => { setLoading(true); setTick(value => value + 1); }} disabled={loading}>Refresh</Button></div>
    {error && <p role="alert" className="rounded-control border border-danger-border bg-danger-soft p-4 text-sm text-danger">{error}{data && ' Showing the last successful snapshot.'}</p>}
    {loading && !data && <p role="status" className="text-text-secondary">Loading department projects…</p>}
    {summary && <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[['All Projects', summary.total], ['Active Projects', summary.byStatus.active || 0], ['Defence Ready', summary.defenceReady], ['At Risk', summary.atRisk], ['Revision Pending', summary.revisionPending]].map(([title, count]) => <div key={title} className="rounded-panel border border-border bg-surface p-5"><p className="m-0 text-sm text-text-secondary">{title}</p><p className="mb-0 mt-2 text-3xl font-semibold">{count}</p></div>)}</div>
      <div className="flex flex-wrap gap-2 text-sm">{Object.entries(summary.byStatus).map(([status, count]) => <span className="rounded-control bg-surface px-3 py-2 text-text-secondary" key={status}>{labelFor(status)}: {count}</span>)}</div>
    </>}
    <section className="rounded-panel border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-4 mt-0 text-lg font-semibold">Department Projects</h2>
      <form onSubmit={apply} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-2 text-sm">Search<input className={fieldClass} type="search" maxLength={200} placeholder="Project, title, area or supervisor" value={filters.search} onChange={event => setFilters({ ...filters, search: event.target.value })} /></label>
        {[['status', 'Project Status', ['draft', 'submitted', 'active', 'defenceScheduled', 'evaluated', 'archived']], ['workType', 'Work Type', ['project', 'thesis', 'research']], ['risk', 'Risk', ['atRisk', 'onTrack', 'defenceReady']]].map(([key, title, values]) => <label className="grid gap-2 text-sm" key={key}>{title}<select className={fieldClass} value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}><option value="">All</option>{values.map(value => <option key={value} value={value}>{value === 'atRisk' ? 'At Risk' : value === 'onTrack' ? 'No Current Risk Flags' : value === 'defenceReady' ? 'Defence Ready' : labelFor(value)}</option>)}</select></label>)}
        <label className="grid gap-2 text-sm">Supervisor<select className={fieldClass} value={filters.supervisorId} onChange={event => setFilters({ ...filters, supervisorId: event.target.value })}><option value="">All Supervisors</option><option value="unassigned">Unassigned</option>{data?.supervisors.map(item => <option key={item.id} value={item.id}>{item.name}{item.isActive ? '' : ' (Inactive)'}</option>)}</select></label>
        <div className="flex items-end justify-end gap-3"><Button type="button" appearance="outline" onClick={() => { setFilters(initial); setQuery(''); setLoading(true); setTick(value => value + 1); }}>Reset</Button><Button type="submit">Apply Filters</Button></div>
      </form>
      {data && <><p className="mt-5 text-sm text-text-secondary" role="status">{loading ? 'Updating…' : `${data.total} matching project(s). Summary counts cover the whole department.`}</p><div className="divide-y divide-border">{data.projects.map(item => <article className="py-5 first:pt-2" key={item.id}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><Link href={`/department/projects/${item.id}`} className="text-lg font-semibold text-primary [overflow-wrap:anywhere]">{item.name}</Link><p className="mb-0 mt-1 text-sm text-text-secondary [overflow-wrap:anywhere]">{item.title || 'Proposal Not Submitted'}</p></div><span className={`rounded-control px-3 py-1.5 text-sm ${item.atRisk ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'}`}>{item.defenceReady ? 'Defence Ready' : item.atRisk ? 'At Risk' : labelFor(item.status)}</span></div>
        <p className="my-3 text-sm text-text-secondary">{labelFor(item.workType)} · {labelFor(item.status)} · Proposal: {labelFor(item.proposalStatus)} · {item.supervisor?.name || 'Unassigned'} · {item.memberCount} Member(s)</p>
        {item.riskReasons.length > 0 && <ul className="mb-0 mt-2 list-disc space-y-1 pl-5 text-sm text-danger">{item.riskReasons.map(reason => <li key={reason.code}>{reason.text}</li>)}</ul>}
      </article>)}</div>{!data.projects.length && <p className="text-sm text-text-secondary">No projects match these filters.</p>}
        <div className="mt-4 flex items-center justify-between gap-3"><Button appearance="outline" size="small" disabled={loading || data.page <= 1} onClick={() => page(data.page - 1)}>Previous</Button><span className="text-sm text-text-secondary">Page {data.page} Of {Math.max(1, Math.ceil(data.total / data.pageSize))}</span><Button appearance="outline" size="small" disabled={loading || data.page * data.pageSize >= data.total} onClick={() => page(data.page + 1)}>Next</Button></div>
      </>}
    </section>
    {data && <section className="rounded-panel border border-border bg-surface p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><h2 className="m-0 text-lg font-semibold">Supervisor Loads</h2><Link href="/department/supervisorLoads" className="text-sm text-primary">Manage Capacity</Link></div><p className="text-sm text-text-secondary">Current active assignments / maximum capacity. Completed projects release their load.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.supervisors.map(item => <div key={item.id} className="rounded-control border border-border p-4"><div className="flex justify-between gap-3"><Link className="font-semibold text-primary" href={`/department/supervisors/${item.id}`}>{item.name}</Link><span className="shrink-0 text-sm">{item.currentLoad} / {item.maxLoad}</span></div><progress aria-label={`${item.name} supervision load`} className="mt-3 h-2 w-full accent-primary" max={Math.max(1, item.maxLoad)} value={item.currentLoad} /><p className="mb-0 mt-2 text-sm text-text-secondary">{item.isActive ? item.available ? `${item.available} Place(s) Available` : 'At Capacity' : 'Account Inactive'}</p></div>)}</div>{!data.supervisors.length && <p className="text-sm text-text-secondary">No supervisors created yet.</p>}</section>}
    {data && <details className="rounded-panel border border-border bg-surface p-5 text-sm text-text-secondary"><summary className="cursor-pointer font-semibold text-foreground">Risk Rules And Snapshot</summary><p>Active projects are flagged for a requested proposal revision or a submitted proposal awaiting supervisor assignment for more than {data.policy.unassignedProposalDays} days.</p><p>Updates every 30 seconds while visible. Last snapshot: {dateFor(data.generatedAt)}.</p></details>}
  </div>;
}
