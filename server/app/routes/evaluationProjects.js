const router = require('express').Router();
router.use(require('../middleware/requireExaminer'));
router.get('/', require('../controllers/evaluationProjectController').list);
module.exports = router;
