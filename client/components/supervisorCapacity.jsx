"use client";
import useInitialLoad from "@/lib/useInitialLoad";
import Link from 'next/link';
import { useCallback, useState } from 'react';
import Button from '@/components/button';
import ActionMessage from '@/components/actionMessage';
export default function SupervisorCapacity({ supervisorId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [available, setAvailable] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const dismiss = useCallback(() => setFeedback(null), []);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/supervisorLoads', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setItems(data.supervisors);
      if (supervisorId) setAvailable(data.supervisors.find(item => item.id === supervisorId)?.available ?? 0);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [supervisorId]);
  useInitialLoad(load);
  async function save(event) {
    event.preventDefault(); setBusy(true);
    try {
      const response = await fetch(`/api/supervisorLoads/${supervisorId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ available: Number(available) }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.message);
      await load(); setFeedback({ icon: 'success', title: 'Capacity Updated', text: 'The supervisor’s available places have been updated.' });
    } catch (err) { setFeedback({ icon: 'error', title: 'Capacity Not Updated', text: err.message }); }
    finally { setBusy(false); }
  }
  const visible = supervisorId ? items.filter(item => item.id === supervisorId) : items;
  return <section className="mt-6 rounded-panel border border-border bg-surface p-6 shadow-panel"><ActionMessage message={feedback} onDismiss={dismiss} /><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-lg font-semibold">Supervisor Capacity</h2><Button appearance="outline" size="small" disabled={loading || busy} onClick={load}>Refresh Loads</Button></div><p className="text-sm leading-relaxed text-text-secondary">Assigned active projects count towards the load, including proposals awaiting review. Completed projects release their slots.</p>
    {loading ? <p role="status" className="text-sm text-text-muted">Loading supervisor loads…</p> : error ? <p role="alert" className="text-sm text-text-secondary">{error}</p> : visible.length ? <ul className="m-0 list-none divide-y divide-border p-0">{visible.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><Link href={`/department/supervisors/${item.id}`} className="text-sm font-semibold text-primary hover:underline">{item.name}</Link><p className="mb-0 mt-2 text-sm text-text-secondary">{item.currentLoad} / {item.maxLoad} Assigned · {item.available} Available{!item.isActive ? ' · Inactive Account' : item.available === 0 ? ' · At Capacity' : ''}</p></div></li>)}</ul> : <p className="text-sm text-text-muted">No supervisors found.</p>}
    {supervisorId && visible.length > 0 && !loading && !error && <form onSubmit={save} className="mt-4"><fieldset disabled={busy}><label htmlFor="availableSupervisorPlaces">Available Places</label><input id="availableSupervisorPlaces" type="number" min={0} max={1000 - visible[0].currentLoad} step={1} required value={available} onChange={event => setAvailable(event.target.value)} /><p className="text-[13px] text-text-muted">{visible[0].currentLoad} Assigned + {Number(available) || 0} Available = {visible[0].currentLoad + (Number(available) || 0)} Total Capacity. Set 0 to pause new assignments.</p><div className="ml-auto mt-5 flex w-fit"><Button type="submit">{busy ? 'Saving…' : 'Save Capacity'}</Button></div></fieldset></form>}
  </section>;
}
