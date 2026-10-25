const router = require('express').Router();
const controller = require('../controllers/proposalController');
router.use(require('../middleware/requireDepartment')('submitted proposals'));
router.get('/', controller.listSubmitted);
router.get('/:id/assignment', require('../controllers/assignmentController').getAssignment);
router.put('/:id/assignment', require('../controllers/assignmentController').assignSupervisor);
router.get('/:id', controller.getSubmitted);
module.exports = router;
