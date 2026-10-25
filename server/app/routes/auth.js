const express = require('express');
const authController = require('../controllers/authController');
const authRequest = require('../middleware/authRequest');
const authLimiter = require('../middleware/authLimiter');

const router = express.Router();

router.use(authRequest);

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.get('/me', authController.getCurrentUser);
router.post('/logout', authController.logout);

router.use('/notifications', require('./notifications'));
router.use('/rubrics', require('./rubrics'));
router.use('/defenceNotices', require('./defenceNotices'));
router.use('/defences', require('./defences'));
router.use('/chat', require('./chat'));
router.use('/monitoring', require('./monitoring'));
router.use('/supervisors', require('./supervisors'));
router.use('/supervisorLoads', require('./supervisorLoads'));
router.use('/supervision', require('./supervision'));
router.use('/proposals', require('./proposals'));
router.use('/workspaces', require('./workspaces'));
router.use('/evaluationAssignments', require('./evaluationAssignments'));
router.use('/evaluationProjects', require('./evaluationProjects'));
router.use('/examiners', require('./examiners'));
router.use('/students', require('./students'));

module.exports = router;
