const same = (a, b) => String(a) === String(b);
const categories = ['account', 'team', 'proposal', 'supervision', 'chat', 'defence', 'evaluation', 'result', 'reminder'];
function buildEvents({ viewer, workspaces, ledger, chats = [], notices = [], now = new Date(), account }) {
  const id = viewer.id, role = viewer.role, events = new Map(), cutoff = new Date(now.getTime() - 30 * 86400000);
  const assigned = new Set((ledger.assignments || []).filter(item => same(item.supervisor, id)).map(item => String(item.workspace)));
  const archived = new Set((ledger.defences || []).filter(item => item.evaluation?.publication).map(item => String(item.workspace)));
  const owns = workspace => role === 'department' || (role === 'student' ? workspace.members.some(member => same(member, id)) : role === 'supervisor' && assigned.has(String(workspace._id)));
  const allowed = workspaces.filter(owns), workspaceIds = allowed.map(item => String(item._id));
  const defenceIds = (ledger.defences || []).filter(item => role === 'department' || (role === 'examiner' ? item.board.some(member => same(member.id, id)) : workspaceIds.includes(String(item.workspace)))).map(item => String(item._id));
  const byId = new Map(workspaces.map(item => [String(item._id), item]));
  const isArchived = workspace => !workspace.isActive || workspace.status === 'archived' || archived.has(String(workspace._id));
  function link(workspace, section = '') {
    if (role === 'department') return `/department/projects/${workspace._id}${section ? `#${section}` : ''}`;
    if (role === 'supervisor') return `/supervisor/projects/${workspace._id}${section === 'proposal' ? '' : section ? `/${section}` : ''}`;
    return section === 'proposal' ? '/student/proposal' : `/student/project/${workspace._id}`;
  }
  function emit(key, data) {
    const at = new Date(data.at || now);
    if (!Number.isFinite(at.getTime()) || (!data.force && at < cutoff) || at > now || (data.actor?.id && same(data.actor.id, id))) return;
    events.set(key, { eventKey: key, category: data.category, title: data.title.slice(0, 180), message: data.message.slice(0, 500), href: data.href, scope: data.scope || 'workspace', workspace: data.workspace?._id || data.workspace, defence: data.defence, occurredAt: at, dynamic: !!data.dynamic });
  }
  function project(key, workspace, data) { if (workspace && owns(workspace)) emit(key, { ...data, workspace, href: data.href || link(workspace, data.section) }); }
  if (account?.createdAt) emit(`account:created:${id}`, { category: 'account', title: 'Welcome To Synoria', message: 'Your account is ready. View your account details and academic workspace.', scope: 'personal', href: `/${role}/account`, at: account.createdAt });
  if (account?.updatedAt && new Date(account.updatedAt) - new Date(account.createdAt) > 0) emit(`account:updated:${new Date(account.updatedAt).toISOString()}`, { category: 'account', title: 'Account Updated', message: 'Your account details or sign-in settings were updated by your department.', scope: 'personal', href: `/${role}/account`, at: account.updatedAt });
  for (const workspace of workspaces) {
    const wid = String(workspace._id);
    for (const invite of workspace.invitations || []) {
      if (role === 'student' && same(invite.student, id) && invite.status === 'pending' && workspace.isActive && workspace.status === 'draft') emit(`invite:${invite._id}`, { category: 'team', title: 'Team Invitation', message: `You have been invited to ${workspace.name}.`, scope: 'personal', href: '/student/invitations', at: invite.createdAt, dynamic: true, force: true });
      if (invite.status !== 'pending') {
        const actorId = invite.status === 'cancelled' ? workspace.leader : invite.student;
        if (role === 'student' && (same(workspace.leader, id) || same(invite.student, id))) emit(`invite:${invite._id}:${invite.status}`, { category: 'team', title: `Invitation ${invite.status === 'accepted' ? 'Accepted' : invite.status === 'declined' ? 'Declined' : 'Cancelled'}`, message: `A team invitation for ${workspace.name} was ${invite.status}.`, scope: 'personal', workspace, href: same(workspace.leader, id) && owns(workspace) ? link(workspace) : '/student/invitations', at: invite.respondedAt, actor: { id: actorId } });
      }
    }
    for (const event of workspace.teamEvents || []) if (role === 'student' && (owns(workspace) || same(event.member, id))) emit(`team:${event._id}`, { category: 'team', title: event.type === 'workspaceUpdated' ? 'Workspace Updated' : 'Team Membership Updated', message: event.type === 'workspaceUpdated' ? `${workspace.name}: the workspace details were updated.` : same(event.member, id) ? `You are no longer a member of ${workspace.name}.` : `The membership of ${workspace.name} changed.`, scope: same(event.member, id) ? 'personal' : 'workspace', workspace, href: same(event.member, id) ? '/student/project' : link(workspace), at: event.createdAt, actor: event.actor });
    for (const version of workspace.proposalVersions || []) if (role !== 'examiner') project(`proposal:${wid}:${version.version}`, workspace, { category: 'proposal', title: 'Proposal Submitted', message: `${workspace.name}: proposal Version ${version.version} was submitted.`, section: 'proposal', at: version.submittedAt, actor: { id: version.submittedBy } });
  }
  for (const event of ledger.history || []) {
    const workspace = byId.get(String(event.workspace)); if (!workspace) continue;
    if (role === 'supervisor' && (same(event.from?.id, id) || same(event.to?.id, id))) {
      const removed = same(event.from?.id, id), current = assigned.has(String(event.workspace));
      emit(`assignment:${event._id}`, { category: 'supervision', title: removed ? 'Supervision Assignment Removed' : 'New Supervision Assignment', message: `${workspace.name}: your supervision assignment changed.`, scope: current && !removed ? 'workspace' : 'personal', workspace, href: current && !removed ? link(workspace, 'proposal') : '/supervisor/projects', at: event.createdAt, actor: { id: event.actor } });
    } else if (role === 'student') project(`assignment:${event._id}`, workspace, { category: 'supervision', title: 'Supervisor Assignment Updated', message: `${workspace.name}: your department updated the assigned supervisor.`, section: 'proposal', at: event.createdAt, actor: { id: event.actor } });
  }
  for (const event of ledger.capacityHistory || []) if (role === 'supervisor' && same(event.supervisor, id)) emit(`capacity:${event._id}`, { category: 'supervision', title: 'Supervision Capacity Updated', message: `Your maximum active project load changed from ${event.from} to ${event.to}.`, scope: 'personal', href: '/supervisor/dashboard', at: event.createdAt, actor: { id: event.actor } });
  for (const review of ledger.reviews || []) if (role !== 'examiner') project(`proposalReview:${review._id}`, byId.get(String(review.workspace)), { category: 'proposal', title: review.decision === 'approved' ? 'Proposal Approved' : review.decision === 'rejected' ? 'Proposal Rejected' : 'Proposal Revision Requested', message: `Proposal Version ${review.version} has a new supervisor decision. Open the proposal to read the feedback.`, section: 'proposal', at: review.createdAt, actor: review.reviewer });
  for (const event of ledger.scopeChanges || []) if (role !== 'examiner') project(`scope:${event._id}`, byId.get(String(event.workspace)), { category: 'proposal', title: 'Scope Change Requested', message: 'The project team requested a change to the approved proposal scope.', section: 'proposal', at: event.createdAt, actor: { id: event.requestedBy } });
  for (const defence of ledger.defences || []) {
    const workspace = byId.get(String(defence.workspace)); if (!workspace) continue;
    const canSee = defenceIds.includes(String(defence._id)), href = `/${role}/defences/${defence._id}`;
    let previous = [];
    for (const event of defence.history || []) {
      const wasOnBoard = previous.some(member => same(member.id, id)), onBoard = event.board.some(member => same(member.id, id));
      if (role === 'examiner' && wasOnBoard && !onBoard) emit(`boardRemoved:${event._id}`, { category: 'defence', title: 'Defence Board Assignment Removed', message: `Your board assignment for ${workspace.name} was removed.`, scope: 'personal', href: '/examiner/results', at: event.createdAt, actor: event.actor });
      if (canSee && event.type !== 'published' && (role !== 'examiner' || onBoard)) emit(`defence:${event._id}`, { category: 'defence', title: event.type === 'cancelled' ? 'Defence Cancelled' : event.type === 'rescheduled' ? 'Defence Schedule Updated' : 'Defence Scheduled', message: `${workspace.name}: view the defence time, venue and board details.`, scope: 'defence', defence: defence._id, workspace, href, at: event.createdAt, actor: event.actor });
      previous = event.board;
    }
    if (!canSee) continue;
    for (const event of defence.evaluation?.history || []) {
      if (event.type === 'assign' && role === 'examiner') emit(`evaluation:${event._id}`, { category: 'evaluation', title: 'Defence Rubric Selected', message: `${workspace.name}: the evaluation rubric is available.`, scope: 'defence', defence: defence._id, href: `${href}#evaluation`, at: event.createdAt, actor: event.actor });
      if (event.type === 'submit' && role === 'department') emit(`evaluation:${event._id}`, { category: 'evaluation', title: 'Board Evaluation Submitted', message: `${workspace.name}: an examiner submitted an evaluation for your review.`, scope: 'defence', defence: defence._id, href: `${href}#evaluation`, at: event.createdAt, actor: event.actor });
      if (event.type === 'reopen' && role === 'examiner' && same(event.examinerId, id)) emit(`evaluation:${event._id}`, { category: 'evaluation', title: 'Your Evaluation Was Reopened', message: `${workspace.name}: the coordinator requested another review of your evaluation.`, scope: 'defence', defence: defence._id, href: `${href}#evaluation`, at: event.createdAt, actor: event.actor });
    }
    if (defence.evaluation?.publication) { const result = defence.evaluation.publication; emit(`result:${defence._id}`, { category: 'result', title: 'Result Published', message: `${workspace.name}: the final result is published and the project is complete.`, scope: 'defence', defence: defence._id, workspace, href: `${href}#evaluation`, at: result.publishedAt, actor: result.publishedBy }); }
    const until = new Date(defence.startsAt).getTime() - now.getTime();
    if (defence.status === 'scheduled' && until >= 0 && until <= 86400000) emit(`reminder:defence:${defence._id}:${new Date(defence.startsAt).toISOString()}`, { category: 'reminder', title: 'Defence Starts Within 24 Hours', message: `${workspace.name}: check your defence time and venue.`, scope: 'defence', defence: defence._id, workspace, href, at: now, dynamic: true, force: true });
  }
  for (const notice of notices) emit(`defenceNotice:${notice._id}:${notice.revision}`, { category: 'defence', title: notice.revision ? 'Defence Notice Updated' : 'New Defence Notice', message: `Batch ${notice.batch} · ${notice.stream} · ${notice.venue}. View the published date and time.`, href: `/${role}/defences#notice-${notice._id}`, scope: 'personal', at: notice.updatedAt, dynamic: true, force: true, actor: { id: viewer.department } });
  for (const chat of chats) { const workspace = byId.get(String(chat._id)); if (!workspace || !owns(workspace) || isArchived(workspace)) continue; project(`chat:${chat._id}:${chat.seq}`, workspace, { category: 'chat', title: 'New Project Message', message: `${chat.message.senderName || 'A participant'} sent a message in ${workspace.name}.`, href: `/${role}/chat/${workspace._id}`, at: chat.message.createdAt, dynamic: true, force: true, actor: { id: chat.message.senderId } }); }
  return { events: [...events.values()], workspaceIds, defenceIds };
}
module.exports = { buildEvents, categories };
