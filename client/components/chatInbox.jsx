"use client";
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Button from '@/components/button';
export default function ChatInbox({ supervisor = false, compact = false }) {
  const [data, setData] = useState(null), [error, setError] = useState('');
  const load = useCallback(async () => {
    try { const response = await fetch('/api/chat', { cache: 'no-store' }); const result = await response.json(); if (!response.ok) throw new Error(result.message); setData(result); setError(''); }
    catch (err) { setError(err.message); }
  }, []);
  useEffect(() => {
    let active = true, running = false;
    async function refresh() { if (!active || running || document.visibilityState !== 'visible') return; running = true; await load(); running = false; }
    const storage = event => { if (event.key === 'synoria.chatChanged') refresh(); };
    refresh(); const timer = setInterval(refresh, 10000);
    window.addEventListener('focus', refresh); window.addEventListener('synoria.chatChanged', refresh); window.addEventListener('storage', storage); document.addEventListener('visibilitychange', refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('synoria.chatChanged', refresh); window.removeEventListener('storage', storage); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);
  return <section className={`${compact ? 'mt-7 ' : ''}rounded-panel border border-border bg-surface p-6 shadow-panel`}><div className="flex items-center justify-between gap-3"><h2 className="m-0 text-lg font-semibold">Project Chat {data?.totalUnread > 0 && <span className="ml-2 text-primary">{data.totalUnread} Unread</span>}</h2><Button appearance="outline" size="small" onClick={load}>Refresh Chats</Button></div>{error && <p role="status" className="text-sm text-text-secondary">{error}</p>}{!data && !error ? <p role="status" className="text-sm text-text-muted">Loading chats…</p> : !data?.rooms.length ? <p className="text-sm text-text-muted">{supervisor ? 'Your assigned project chats will appear here.' : 'Create or join a project team to start your private chat.'}</p> : <ul className="mb-0 mt-4 list-none divide-y divide-border p-0">{data.rooms.map(room => <li key={room.workspaceId} className="py-4"><Link href={`/${supervisor ? 'supervisor' : 'student'}/chat/${room.workspaceId}`} className="block rounded-control focus-visible:outline-2 focus-visible:outline-primary"><div className="flex items-center justify-between gap-3"><h3 className="m-0 text-base font-semibold text-primary [overflow-wrap:anywhere]">{room.workspaceName}</h3>{room.unreadCount > 0 && <span className="shrink-0 rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary">{room.unreadCount} Unread</span>}</div><p className="mb-0 mt-2 truncate text-sm text-text-secondary">{room.lastMessage ? `${room.lastMessage.sender.name}: ${room.lastMessage.text.slice(0, 120)}` : 'No messages yet. Open Chat To Begin.'}</p></Link></li>)}</ul>}</section>;
}
