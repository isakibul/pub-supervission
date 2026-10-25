const router = require('express').Router();
const controller = require('../controllers/assignmentController');
router.use(require('../middleware/requireDepartment')('supervisor capacity'));
router.get('/', controller.listLoads);
router.patch('/:id', controller.updateCapacity);
module.exports = router;
