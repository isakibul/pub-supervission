const express = require('express');
const studentController = require('../controllers/studentController');
const requireDepartment = require('../middleware/requireDepartment');

const router = express.Router();

router.use(requireDepartment('students'));

router.get('/', studentController.listStudents);
router.get('/:id', studentController.getStudent);
router.post('/', studentController.createStudent);

router.patch('/:id', studentController.updateStudent);
router.delete('/:id', studentController.deleteStudent);

module.exports = router;
