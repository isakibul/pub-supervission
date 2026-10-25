const router = require('express').Router();
const controller = require('../controllers/notificationController');
router.use(require('../middleware/requireAccount')('notifications'));
router.get('/', controller.list);
router.patch('/:id/read', controller.readOne);
router.post('/readAll', controller.readAll);
module.exports = router;
