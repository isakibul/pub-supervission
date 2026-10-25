const router = require('express').Router();
const controller = require('../controllers/evaluationAssignmentController');
router.use(require('../middleware/requireDepartment')('examiner assignments'));
router.get('/:id', controller.read); router.put('/:id', controller.assign);
module.exports = router;
