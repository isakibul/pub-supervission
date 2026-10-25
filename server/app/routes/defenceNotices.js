const router=require('express').Router();
const controller=require('../controllers/defenceNoticeController');
router.use(require('../middleware/requireDefenceUser'));
router.get('/',controller.list);router.post('/',controller.save);router.patch('/:id',controller.save);router.delete('/:id',controller.remove);
module.exports=router;
