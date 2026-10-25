"use client";
import Link from 'next/link';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Button from '@/components/button';
import { notifyChatChanged } from '@/lib/chatEvents';
import { showActionAlert } from '@/lib/actionAlerts';
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
const day = value => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(new Date(value));
const time = value => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(value));
const date = value => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(value));
async function api(path, options) { const response = await fetch(path, { cache: 'no-store', ...options }); const data = await response.json().catch(() => ({ message: 'Unable to reach project chat.' })); if (!response.ok) { const error = new Error(data.message); error.status = response.status; throw error; } return data; }
export default function ProjectChat({ workspaceId, supervisor = false }) {
  const base = `/api/${supervisor ? 'supervision' : 'workspaces'}/${workspaceId}/chat`;
  const [room, setRoom] = useState(null), [messages, setMessages] = useState([]), [error, setError] = useState('');
  const [sending, setSending] = useState(false), [olderBusy, setOlderBusy] = useState(false), [hasOlder, setHasOlder] = useState(false);
  const [text, setText] = useState(''), [newMessages, setNewMessages] = useState(false);
  const scroll = useRef(null), form = useRef(null), lastSeq = useRef(0), readSeq = useRef(0), nearBottom = useRef(true), reading = useRef(false), polling = useRef(false), active = useRef(true), retryKey = useRef('');
  const markVisible = useCallback(async () => {
    if (!active.current || reading.current || !nearBottom.current || document.visibilityState !== 'visible' || !document.hasFocus() || !lastSeq.current || lastSeq.current <= readSeq.current) return;
    reading.current = true;
    try { const result = await api(`${base}/read`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ upToSeq: lastSeq.current }) }); if (active.current) { readSeq.current = Math.max(readSeq.current, result.lastReadSeq); setRoom(current => current && ({ ...current, unreadCount: result.unreadCount })); notifyChatChanged(); } }
    catch {} finally { reading.current = false; }
  }, [base]);
  const merge = useCallback(incoming => setMessages(current => [...new Map([...current, ...incoming].map(item => [item.seq, item])).values()].sort((a, b) => a.seq - b.seq)), []);
  const refresh = useCallback(async (initial = false) => {
    if (!active.current || polling.current || (!initial && document.visibilityState !== 'visible')) return;
    polling.current = true;
    try {
      let batch = 0, more;
      do {
        const result = await api(initial ? base : `${base}?after=${lastSeq.current}`);
        if (!active.current) return;
        setRoom(result); readSeq.current = Math.max(readSeq.current, result.lastReadSeq); setError('');
        if (initial) { setMessages(result.messages); setHasOlder(result.hasOlder); lastSeq.current = result.messages.at(-1)?.seq || 0; initial = false; more = false; }
        else { if (result.messages.length) { merge(result.messages); lastSeq.current = Math.max(lastSeq.current, result.messages.at(-1).seq); if (!nearBottom.current) setNewMessages(true); } more = result.hasMore; }
        batch += 1;
      } while (more && batch < 4);
      requestAnimationFrame(() => { if (nearBottom.current && scroll.current) { scroll.current.scrollTop = scroll.current.scrollHeight; markVisible(); } });
    } catch (err) { if (active.current) { setError(err.message); if ([401, 403, 404].includes(err.status)) { setMessages([]); setRoom(null); } } }
    finally { polling.current = false; }
  }, [base, markVisible, merge]);
  useEffect(() => {
    active.current = true; lastSeq.current = 0; readSeq.current = 0; nearBottom.current = true; retryKey.current = crypto.randomUUID();
    refresh(true); const timer = setInterval(() => refresh(), 3000);
    const focus = () => { if (document.visibilityState === 'visible') { refresh(); markVisible(); } };
    window.addEventListener('focus', focus); document.addEventListener('visibilitychange', focus);
    return () => { active.current = false; clearInterval(timer); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', focus); };
  }, [refresh, markVisible]);
  useEffect(() => { if (nearBottom.current && scroll.current) { scroll.current.scrollTop = scroll.current.scrollHeight; markVisible(); } }, [messages, room?.workspaceId, markVisible]);
  async function earlier() {
    if (!messages.length) return; setOlderBusy(true); nearBottom.current = false;
    const node = scroll.current, previousHeight = node?.scrollHeight || 0, previousTop = node?.scrollTop || 0;
    try { const result = await api(`${base}?before=${messages[0].seq}`); merge(result.messages); setHasOlder(result.hasOlder); requestAnimationFrame(() => { if (node) node.scrollTop = previousTop + node.scrollHeight - previousHeight; }); }
    catch (err) { setError(err.message); } finally { setOlderBusy(false); }
  }
  async function send(event) {
    event.preventDefault(); if (!text.trim() || sending) return; setSending(true);
    try {
      await api(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, requestKey: retryKey.current }) });
      setText(''); retryKey.current = crypto.randomUUID(); nearBottom.current = true; setNewMessages(false); notifyChatChanged(); await refresh();
    } catch (err) { await showActionAlert({ icon: 'error', titleText: 'Message Not Sent', text: `${err.message} Your draft is kept for retry.` }); }
    finally { setSending(false); }
  }
  function onScroll() {
    const node = scroll.current; if (!node) return;
    nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48;
    if (nearBottom.current) { setNewMessages(false); markVisible(); }
  }
  if (!room) return <section className="flex min-h-0 flex-1 items-center justify-center bg-surface p-6"><div className="text-center"><p role="status" className="text-sm text-text-secondary">{error || 'Loading project chat…'}</p>{error && <Button appearance="outline" onClick={() => refresh(true)}>Try Again</Button>}</div></section>;
  return <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface">
    <header className="shrink-0 border-b border-border px-4 py-4 pl-12 sm:px-6 sm:pl-12 min-[761px]:pl-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-sm font-semibold text-primary">{initials(room.workspaceName)}</div>
          <div className="min-w-0"><h2 className="m-0 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{room.workspaceName}</h2><p className="mb-0 mt-1 flex items-center gap-1.5 text-[13px] text-text-muted"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-3.5 shrink-0"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>Team & Supervisor Only</p></div>
        </div>
        {supervisor && <Link href="/supervisor/chat" aria-label="All Project Chats" title="All Project Chats" className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-control border border-border px-3 text-sm font-medium text-text-secondary hover:border-primary-border hover:bg-primary-soft hover:text-primary"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d="m10 6-6 6 6 6M4 12h16" /></svg><span className="hidden sm:inline">All Chats</span></Link>}
      </div>
      <ul aria-label="Chat participants" className="mb-0 mt-3 flex list-none flex-wrap gap-2 p-0">{room.participants.map(item => <li key={`${item.role}-${item.id}`} className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-surface-soft py-1 pl-1 pr-3"><span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${item.role === 'supervisor' ? 'bg-primary-soft text-primary' : 'bg-surface-hover text-text-secondary'}`}>{initials(item.name)}</span><span className="min-w-0 text-[13px] text-text-secondary [overflow-wrap:anywhere]">{item.name}<span className="ml-1.5 text-text-muted">· {item.role === 'supervisor' ? 'Supervisor' : 'Student'}{!item.isActive ? ' (Inactive)' : ''}</span></span></li>)}</ul>
      {!room.participants.some(item => item.role === 'supervisor') && <p className="mb-0 mt-2 text-[13px] text-text-muted">No supervisor assigned yet.</p>}
      {error && <div role="status" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-text-secondary"><span>{error}</span><Button appearance="outline" size="small" onClick={() => refresh()}>Retry Updates</Button></div>}
    </header>
    {hasOlder && <div className="shrink-0 border-b border-border p-2 text-center"><Button appearance="ghost" size="small" disabled={olderBusy} onClick={earlier}>{olderBusy ? 'Loading…' : 'Load Earlier Messages'}</Button></div>}
    <div ref={scroll} onScroll={onScroll} tabIndex={0} aria-label="Project message history" className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-soft px-4 py-5 sm:px-8 sm:py-6">
      <ol role="log" aria-live="polite" aria-relevant="additions" className="mx-auto my-0 max-w-[1040px] list-none space-y-5 p-0">{messages.map((message, index) => {
        const own = message.sender.id === room.viewer.id && message.sender.role === room.viewer.role;
        const newDay = index === 0 || day(messages[index - 1].createdAt) !== day(message.createdAt);
        return <Fragment key={message.id}>{newDay && <li className="flex justify-center py-2"><span className="rounded-full border border-border bg-surface px-3 py-1 text-[13px] text-text-muted">{day(message.createdAt)}</span></li>}<li className={`flex items-end gap-2.5 ${own ? 'justify-end' : 'justify-start'}`}>
          {!own && <span aria-hidden="true" className="mb-6 grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface text-[11px] font-semibold text-primary">{initials(message.sender.name)}</span>}
          <article className="min-w-0 max-w-[85%] sm:max-w-[75%]">
            <p className={`mb-1.5 mt-0 text-[13px] font-medium text-text-secondary ${own ? 'text-right' : ''}`}>{own ? 'You' : message.sender.name}<span className="ml-1.5 font-normal text-text-muted">· {message.sender.role === 'supervisor' ? 'Supervisor' : 'Student'}</span></p>
            <div className={`rounded-2xl px-4 py-3 ${own ? 'rounded-br-sm bg-primary text-white dark:text-background' : 'rounded-bl-sm border border-border bg-surface text-foreground'}`}><p className="m-0 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{message.text}</p></div>
            <p className={`mb-0 mt-1 text-[13px] text-text-muted ${own ? 'text-right' : ''}`}><time title={date(message.createdAt)} dateTime={message.createdAt}>{time(message.createdAt)}</time></p>
          </article>
        </li></Fragment>;
      })}</ol>
      {!messages.length && <div className="flex h-full flex-col items-center justify-center gap-3 text-center"><span aria-hidden="true" className="grid size-14 place-items-center rounded-2xl border border-border bg-surface text-primary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-7"><path d="M21 11a8 8 0 0 1-8 8H6l-4 3V11a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8Z" /><path d="M7 9h9M7 13h6" /></svg></span><p className="m-0 font-semibold">Start Your Project Conversation</p><p className="m-0 max-w-xs text-sm text-text-muted">Share an update or ask your team and supervisor a question.</p></div>}
    </div>
    {newMessages && <div className="shrink-0 border-t border-border p-2 text-center"><Button size="small" onClick={() => { nearBottom.current = true; setNewMessages(false); if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; markVisible(); }}>New Messages ↓</Button></div>}
    <form ref={form} onSubmit={send} className="shrink-0 border-t border-border bg-surface px-4 pb-3 pt-4 sm:px-8">
      <fieldset disabled={sending || !room.enabled} className="mx-auto max-w-[1040px]">
        <label htmlFor="chatMessage" className="sr-only">Message</label>
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-surface-soft p-2 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-soft">
          <textarea id="chatMessage" className="min-h-14 min-w-0 flex-1 resize-none !border-0 !bg-transparent !px-2 !py-2 !shadow-none !outline-none !ring-0" rows={2} maxLength={2000} value={text} onChange={event => { setText(event.target.value); retryKey.current = crypto.randomUUID(); }} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (text.trim() && !sending) form.current?.requestSubmit(); } }} placeholder={room.enabled ? 'Write a message to your team…' : 'This project chat is read-only.'} />
          <Button type="submit" aria-label="Send Message" title="Send Message" className="!min-h-10 !rounded-xl !px-3 sm:!px-4" disabled={!text.trim() || sending}><span className="hidden sm:inline">{sending ? 'Sending…' : 'Send'}</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d="m22 2-7 20-4-9-9-4L22 2ZM11 13 22 2" /></svg></Button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[13px] text-text-muted"><p className="m-0">{room.enabled ? <><span className="hidden sm:inline">Enter To Send · </span>Shift + Enter For A New Line</> : 'Completed Project · Read Only'}</p><span className="shrink-0 tabular-nums">{text.length}/2000</span></div>
      </fieldset>
    </form>
  </section>;
}
