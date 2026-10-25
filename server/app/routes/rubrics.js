const router = require('express').Router();
const controller = require('../controllers/rubricController');
router.use(require('../middleware/requireDepartment')('evaluation rubrics'));
router.get('/', controller.read);
router.post('/', controller.save);
module.exports = router;
