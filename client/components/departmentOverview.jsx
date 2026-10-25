"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Button from '@/components/button';

function Icon({ name, className = 'size-5' }) {
  const paths = {
    projects: <><path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" /><path d="M3 10h18" /></>,
    assignment: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M19 8v8M15 12h8" /></>,
    active: <><path d="m3 12 5 5L21 4M3 21h18" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 11h18M8 15h3M8 18h6" /></>,
    arrow: <path d="M4 12h16m-5-5 5 5-5 5" />,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>{paths[name]}</svg>;
}
const shortDate = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(value));
const clock = value => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(value));
const panel = 'overflow-hidden rounded-2xl border border-border bg-surface';
const textLink = 'inline-flex items-center gap-1.5 rounded-control text-sm font-semibold text-primary hover:underline';

export default function DepartmentOverview({ departmentName }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [tick, setTick] = useState(0);
  useEffect(() => {
    let current = true, running = false;
    const controller = new AbortController();
    async function load() {
      if (running) return; running = true;
      try {
        const response = await fetch('/api/monitoring/overview', { cache: 'no-store', signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Unable to load your dashboard.');
        if (current) { setData(result); setError(''); }
      } catch (error) { if (current && error.name !== 'AbortError') setError(error.message); }
      finally { running = false; if (current) setLoading(false); }
    }
    load(); const refresh = () => { if (document.visibilityState === 'visible') load(); };
    const timer = setInterval(refresh, 30000); window.addEventListener('focus', refresh);
    return () => { current = false; controller.abort(); clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [tick]);
  const cards = data ? [
    { title: 'Total Projects', value: data.summary.total, detail: 'Projects & theses', icon: 'projects', href: '/department/projects' },
    { title: 'Awaiting Assignment', value: data.summary.awaitingAssignment, detail: 'Need a supervisor', icon: 'assignment', href: '/department/proposals' },
    { title: 'Active Projects', value: data.summary.active, detail: 'Approved & in supervision', icon: 'active', href: '/department/projects' },
    { title: 'Upcoming Defences', value: data.summary.upcoming, detail: 'Scheduled ahead', icon: 'calendar', href: '/department/defences' },
  ] : [];
  return <div className="mx-auto max-w-[1400px] space-y-7 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
    <header className="flex flex-wrap items-start justify-between gap-4 pl-8 min-[761px]:pl-0">
      <div className="min-w-0"><p className="mb-2 mt-0 text-sm font-medium text-text-muted [overflow-wrap:anywhere]">{departmentName}</p><h1 className="m-0 text-[clamp(24px,2.5vw,32px)] font-semibold leading-tight tracking-tight">Coordinator Dashboard</h1><p className="mb-0 mt-3 text-sm text-text-secondary">Your projects, supervision team and next steps.</p></div>
      <div className="flex items-center gap-3 sm:pt-1">{data && <span className="hidden text-[13px] text-text-muted sm:inline">Updated {clock(data.generatedAt)}</span>}<Button appearance="outline" size="small" disabled={loading} onClick={() => { setLoading(true); setTick(value => value + 1); }}>{loading && data ? 'Refreshing…' : 'Refresh'}</Button></div>
    </header>
    {error && <p role="alert" className="rounded-xl border border-danger-border bg-danger-soft p-4 text-sm text-danger">{error}{data && ' Showing the last available update.'}</p>}
    {!data && !error && <div role="status" className="grid grid-cols-2 gap-4 xl:grid-cols-4"><span className="sr-only">Loading dashboard…</span>{[0,1,2,3].map(item => <div key={item} className="h-36 animate-pulse rounded-2xl border border-border bg-surface motion-reduce:animate-none" />)}</div>}
    {data && <>
      <section aria-label="Department summary" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{cards.map(card => <Link key={card.title} href={card.href} className="group min-w-0 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary-border sm:p-5"><div className="mb-4 flex items-center justify-between gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon name={card.icon} className="size-[18px]" /></span><Icon name="arrow" className="size-4 text-text-muted transition-transform group-hover:translate-x-1 motion-reduce:transition-none" /></div><p className="m-0 text-3xl font-semibold leading-none tracking-tight">{card.value}</p><p className="mb-0 mt-3 text-sm font-semibold">{card.title}</p><p className="mb-0 mt-1 text-[13px] text-text-muted">{card.detail}</p></Link>)}</section>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className={panel} aria-labelledby="attentionHeading">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-5 sm:px-6"><div className="flex items-center gap-2.5"><h2 id="attentionHeading" className="m-0 text-lg font-semibold">Needs Attention</h2>{data.attentionCount > 0 && <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[13px] font-semibold text-primary">{data.attentionCount}</span>}</div><Link href="/department/projects" className={textLink}>All Projects<Icon name="arrow" className="size-4" /></Link></div>
          {data.attention.length ? <ul className="m-0 list-none divide-y divide-border px-5 py-1 sm:px-6">{data.attention.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-5"><div className="min-w-0 flex-1 basis-48"><p className="m-0 text-sm font-semibold [overflow-wrap:anywhere]">{item.name}</p><p className="mb-0 mt-1.5 flex items-start gap-2 text-[13px] leading-relaxed text-text-secondary"><span aria-hidden="true" className={`mt-1.5 size-1.5 shrink-0 rounded-full ${item.priority === 0 ? 'bg-warning' : item.priority === 1 ? 'bg-danger' : 'bg-primary'}`} />{item.reason}</p></div><Link href={item.href} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-[13px] font-semibold text-text-secondary hover:border-primary-border hover:bg-primary-soft hover:text-primary">{item.action}<Icon name="arrow" className="size-3.5" /></Link></li>)}</ul> : <div className="px-6 py-12 text-center"><Icon name="check" className="mx-auto mb-4 size-9 text-success" /><p className="m-0 text-sm font-semibold">Nothing Needs Your Attention</p><p className="mb-0 mt-2 text-sm text-text-muted">New proposal and assignment updates will appear here.</p></div>}
          {data.attentionCount > data.attention.length && <p className="m-0 border-t border-border px-6 py-3 text-[13px] text-text-muted">Showing {data.attention.length} of {data.attentionCount} projects needing attention.</p>}
        </section>
        <section className={panel} aria-labelledby="capacityHeading">
          <div className="border-b border-border px-5 py-5 sm:px-6"><div className="flex items-center justify-between gap-3"><h2 id="capacityHeading" className="m-0 text-lg font-semibold">Supervisor Capacity</h2><Link href="/department/supervisorLoads" className={textLink}>Manage</Link></div><p className="mb-0 mt-2 text-[13px] text-text-muted">{data.availablePlaces} available places across {data.supervisorCount} active supervisors</p></div>
          <ul className="m-0 list-none space-y-5 p-5 sm:p-6">{data.supervisors.map(item => <li key={item.id}><div className="flex items-start justify-between gap-3"><Link href={`/department/supervisors/${item.id}`} className="min-w-0 text-sm font-medium hover:text-primary [overflow-wrap:anywhere]">{item.name}</Link><span className="shrink-0 text-[13px] tabular-nums text-text-secondary">{item.currentLoad}<span className="text-text-muted"> / {item.maxLoad}</span></span></div><div role="progressbar" aria-label={`${item.name} supervision load`} aria-valuenow={item.currentLoad} aria-valuemin={0} aria-valuemax={Math.max(1,item.maxLoad)} className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-hover"><div className={`h-full rounded-full ${item.available === 0 ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${Math.min(100,item.currentLoad / Math.max(1,item.maxLoad) * 100)}%` }} /></div><p className="mb-0 mt-1.5 text-[13px] text-text-muted">{item.maxLoad === 0 ? 'New Assignments Paused' : item.available ? `${item.available} Places Available` : 'At Capacity'}</p></li>)}</ul>
          {!data.supervisors.length && <div className="px-6 pb-6"><p className="mt-0 text-sm text-text-muted">Add supervisors to start allocating projects.</p><Link href="/department/supervisors" className={textLink}>Add Supervisors<Icon name="arrow" className="size-4" /></Link></div>}
          {data.supervisorCount > data.supervisors.length && <Link href="/department/supervisorLoads" className="block border-t border-border px-6 py-3 text-sm font-medium text-primary">View All {data.supervisorCount} Supervisors →</Link>}
        </section>
      </div>
      <section className={panel} aria-labelledby="upcomingHeading">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-5 sm:px-6"><div><h2 id="upcomingHeading" className="m-0 text-lg font-semibold">Upcoming Defences</h2><p className="mb-0 mt-1.5 text-[13px] text-text-muted">Next on your department’s schedule · Bangladesh time</p></div><Link href="/department/defences" className={textLink}>View Schedule<Icon name="arrow" className="size-4" /></Link></div>
        {data.upcoming.length ? <ul className="m-0 grid list-none divide-y divide-border p-0 lg:grid-cols-3 lg:divide-x lg:divide-y-0">{data.upcoming.map(item => <li key={item.id}><Link href={`/department/defences#notice-${item.id}`} className="flex h-full items-start gap-4 p-5 hover:bg-surface-hover sm:p-6"><div className="flex min-w-14 shrink-0 flex-col items-center rounded-xl border border-primary-border bg-primary-soft px-2 py-2 text-primary"><span className="text-lg font-semibold leading-none">{shortDate(item.startsAt).split(' ')[0]}</span><span className="mt-1 text-[13px]">{shortDate(item.startsAt).split(' ')[1]}</span></div><div className="min-w-0"><h3 className="m-0 text-sm font-semibold [overflow-wrap:anywhere]">Batch {item.batch} · {item.stream}</h3><p className="mb-0 mt-1.5 text-[13px] font-medium text-primary">{clock(item.startsAt)}</p><p className="mb-0 mt-1 text-[13px] text-text-muted [overflow-wrap:anywhere]">{item.venue}</p></div></Link></li>)}</ul> : <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-8"><div><p className="m-0 text-sm font-medium">No Upcoming Defences</p><p className="mb-0 mt-2 text-sm text-text-muted">Publish the next defence date for your department.</p></div><Link href="/department/defences" className={textLink}>Publish Defence Notice<Icon name="arrow" className="size-4" /></Link></div>}
      </section>
    </>}
  </div>;
}
