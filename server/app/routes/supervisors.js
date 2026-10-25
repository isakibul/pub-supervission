const express = require('express');
const supervisorController = require('../controllers/supervisorController');
const requireDepartment = require('../middleware/requireDepartment');

const router = express.Router();

router.use(requireDepartment('supervisors'));

router.get('/', supervisorController.listSupervisors);
router.get('/:id', supervisorController.getSupervisor);
router.post('/', supervisorController.createSupervisor);

router.patch('/:id', supervisorController.updateSupervisor);
router.delete('/:id', supervisorController.deleteSupervisor);

module.exports = router;
