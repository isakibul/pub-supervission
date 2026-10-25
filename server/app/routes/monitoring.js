const router = require('express').Router();
const controller = require('../controllers/monitoringController');
router.use(require('../middleware/requireDepartment')('project monitoring'));
router.get('/', controller.list);
router.get('/overview', controller.overview);
router.get('/:id', controller.detail);
module.exports = router;
