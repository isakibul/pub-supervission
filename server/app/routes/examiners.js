const express = require('express');
const examinerController = require('../controllers/examinerController');
const requireDepartment = require('../middleware/requireDepartment');

const router = express.Router();

router.use(requireDepartment('examiners'));

router.get('/', examinerController.listExaminers);
router.get('/:id', examinerController.getExaminer);
router.post('/', examinerController.createExaminer);

router.patch('/:id', examinerController.updateExaminer);
router.delete('/:id', examinerController.deleteExaminer);

module.exports = router;
