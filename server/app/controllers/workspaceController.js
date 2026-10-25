const reviewService = require('../services/proposalReviewService');
const Workspace = require('../models/workspace');
const Student = require('../models/student');
const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const draft = { status: 'draft', isActive: true };
const memberFields = 'name email studentId isActive deletedAt';
const notFound = res => res.status(404).json({ message: 'Workspace not found.' });
const conflict = res => res.status(409).json({ message: 'A student can belong to only one active project or thesis team. Leave the other draft team first.' });
const studentView = student => student && ({ id: student.id, name: student.name, email: student.email, studentId: student.studentId, isActive: student.isActive !== false && !student.deletedAt });
function workspaceView(workspace, viewerId) {
  const leader = String(workspace.leader) === String(viewerId);
  return {
    id: workspace.id, name: workspace.name, workType: workspace.workType, status: workspace.$locals.workflow?.status || workspace.status, proposalStatus: workspace.$locals.workflow?.proposalStatus || workspace.status,
    leaderId: String(workspace.leader), isLeader: leader, createdAt: workspace.createdAt,
    members: workspace.members.map(studentView).filter(Boolean),
    // Only the leader manages invitation history; members see their team, not other invitees.
    invitations: leader ? workspace.invitations.map(invite => ({ id: invite.id, student: studentView(invite.student), status: invite.status, createdAt: invite.createdAt })) : [],
  };
}
async function populate(workspace) {
  await workspace.populate([{ path: 'members', select: memberFields }, { path: 'invitations.student', select: memberFields }]);
  workspace.$locals.workflow = await reviewService.state(workspace);
  return workspace;
}
function metadata(body) {
  const { name, workType } = body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) return { error: 'Enter a workspace name with up to 120 characters.' };
  if (!['project', 'thesis', 'research'].includes(workType)) return { error: 'Choose Project, Thesis or Research.' };
  return { fields: { name: name.trim(), workType } };
}
async function ownWorkspace(req, id) {
  if (!validId(id)) return null;
  return Workspace.findOne({ _id: id, department: req.student.department, members: req.student._id });
}
async function overview(req, res) {
  await require('../utils/evaluationState').syncArchives(await require('../services/supervisionService').readLedger(req.student.department));
  const workspace = await Workspace.findOne({ department: req.student.department, members: req.student._id, isActive: true });
  const invited = await Workspace.find({ department: req.student.department, ...draft, invitations: { $elemMatch: { student: req.student._id, status: 'pending' } } }).populate('leader', 'name');
  res.json({
    workspace: workspace ? workspaceView(await populate(workspace), req.student.id) : null,
    invitations: invited.flatMap(item => item.invitations.filter(invite => String(invite.student) === req.student.id && invite.status === 'pending').map(invite => ({
      id: invite.id, workspaceId: item.id, workspaceName: item.name, workType: item.workType, leaderName: item.leader?.name || 'Team Leader', createdAt: invite.createdAt,
    }))),
  });
}
async function createWorkspace(req, res) {
  await require('../utils/evaluationState').syncArchives(await require('../services/supervisionService').readLedger(req.student.department));
  const { fields, error } = metadata(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    const workspace = await Workspace.create({ ...fields, department: req.student.department, leader: req.student._id, members: [req.student._id] });
    res.status(201).json({ workspace: workspaceView(await populate(workspace), req.student.id) });
  } catch (error) { if (error.code === 11000) return conflict(res); throw error; }
}
async function getWorkspace(req, res) {
  const workspace = await ownWorkspace(req, req.params.id);
  if (!workspace) return notFound(res);
  res.json({ workspace: workspaceView(await populate(workspace), req.student.id) });
}
async function editWorkspace(req, res) {
  const workspace = await ownWorkspace(req, req.params.id);
  if (!workspace) return notFound(res);
  if (String(workspace.leader) !== req.student.id) return res.status(403).json({ message: 'Only the team leader can edit this workspace.' });
  const { fields, error } = metadata(req.body);
  if (error) return res.status(400).json({ message: error });
  const updated = await Workspace.findOneAndUpdate({ _id: workspace._id, ...draft, leader: req.student._id }, { $set: fields, $inc: { __v: 1 }, $push: { teamEvents: { type: 'workspaceUpdated', actor: { id: req.student._id, name: req.student.name }, createdAt: new Date() } } }, { returnDocument: 'after', runValidators: true });
  if (!updated) return res.status(409).json({ message: 'Only an active draft workspace can be edited.' });
  res.json({ workspace: workspaceView(await populate(updated), req.student.id) });
}
async function inviteStudent(req, res) {
  const workspace = await ownWorkspace(req, req.params.id);
  if (!workspace) return notFound(res);
  if (String(workspace.leader) !== req.student.id) return res.status(403).json({ message: 'Only the team leader can invite students.' });
  const email = req.body?.email;
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ message: 'Enter the student’s account email.' });
  const student = await Student.findOne({ email: email.trim().toLowerCase(), department: req.student.department, isActive: { $ne: false }, deletedAt: null });
  if (!student) return res.status(404).json({ message: 'No eligible student found in your department with this email.' });
  if (workspace.members.some(id => String(id) === student.id)) return res.status(409).json({ message: 'This student is already in your team.' });
  if (await Workspace.exists({ members: student._id, isActive: true })) return conflict(res);
  const updated = await Workspace.findOneAndUpdate({ _id: workspace._id, ...draft, leader: req.student._id, members: { $ne: student._id }, invitations: { $not: { $elemMatch: { student: student._id, status: 'pending' } } } }, { $push: { invitations: { student: student._id } }, $inc: { __v: 1 } }, { returnDocument: 'after', runValidators: true });
  if (!updated) return res.status(409).json({ message: 'An invitation is already pending, or this workspace is no longer a draft.' });
  res.status(201).json({ workspace: workspaceView(await populate(updated), req.student.id) });
}
async function respondToInvitation(req, res) {
  const { id, invitationId } = req.params;
  const action = req.body?.action;
  if (!['accept', 'decline', 'cancel'].includes(action)) return res.status(400).json({ message: 'Choose accept, decline or cancel.' });
  if (!validId(id) || !validId(invitationId)) return notFound(res);
  const selector = { _id: id, department: req.student.department, ...draft, invitations: { $elemMatch: { _id: invitationId, status: 'pending', ...(action === 'cancel' ? {} : { student: req.student._id }) } }, ...(action === 'cancel' ? { leader: req.student._id } : {}) };
  const update = { $inc: { __v: 1 }, $set: { 'invitations.$.status': { accept: 'accepted', decline: 'declined', cancel: 'cancelled' }[action], 'invitations.$.respondedAt': new Date() } };
  if (action === 'accept') update.$addToSet = { members: req.student._id };
  try {
    // The invitation response and membership change commit atomically in one document.
    const updated = await Workspace.findOneAndUpdate(selector, update, { returnDocument: 'after', runValidators: true });
    if (!updated) return res.status(404).json({ message: 'Pending invitation not found.' });
    res.json({ message: `Invitation ${action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'cancelled'}.` });
  } catch (error) { if (error.code === 11000) return conflict(res); throw error; }
}
async function removeMember(req, res) {
  const workspace = await ownWorkspace(req, req.params.id);
  if (!workspace) return notFound(res);
  const target = req.params.studentId;
  if (!validId(target) || !workspace.members.some(id => String(id) === target)) return res.status(404).json({ message: 'Team member not found.' });
  if (target === String(workspace.leader)) return res.status(409).json({ message: 'The team leader cannot leave or be removed. The leader must stay with this workspace.' });
  if (String(workspace.leader) !== req.student.id && target !== req.student.id) return res.status(403).json({ message: 'Only the leader can remove another member.' });
  const updated = await Workspace.findOneAndUpdate({ _id: workspace._id, department: req.student.department, ...draft, members: { $all: [req.student._id, target] } }, { $pull: { members: target }, $inc: { __v: 1 }, $push: { teamEvents: { type: target === req.student.id ? 'memberLeft' : 'memberRemoved', member: target, actor: { id: req.student._id, name: req.student.name }, createdAt: new Date() } } }, { returnDocument: 'after' });
  if (!updated) return res.status(409).json({ message: 'Members can leave or be removed only while the workspace is a draft.' });
  res.json({ message: target === req.student.id ? 'You left the team.' : 'Team member removed.' });
}
module.exports = { overview, createWorkspace, getWorkspace, editWorkspace, inviteStudent, respondToInvitation, removeMember };
