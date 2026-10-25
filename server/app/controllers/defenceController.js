const service = require('../services/defenceService');
const action = handler => async (req, res) => { try { res.set('Cache-Control', 'private, no-store'); await handler(req, res); } catch (error) { if (error.status) return res.status(error.status).json({ message: error.message }); throw error; } };
module.exports = {
  list: action(async (req, res) => res.json(await service.list(req))),
  detail: action(async (req, res) => res.json(await service.detail(req))),
  create: action(async (req, res) => res.status(201).json(await service.mutate(req, 'create'))),
  update: action(async (req, res) => res.json(await service.mutate(req, 'update'))),
  cancel: action(async (req, res) => res.json(await service.mutate(req, 'cancel'))),
};
