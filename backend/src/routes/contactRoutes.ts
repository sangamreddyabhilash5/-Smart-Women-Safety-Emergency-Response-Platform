import { Router } from 'express';
import * as contactCtrl from '../controllers/contactController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { contactSchema } from '../validations/schemas';

const router = Router();

router.use(authenticate);
router.get('/', contactCtrl.listContacts);
router.post('/', validate(contactSchema), contactCtrl.createContact);
router.put('/:id', validate(contactSchema), contactCtrl.updateContact);
router.patch('/:id/verify', contactCtrl.verifyContact);
router.delete('/:id', contactCtrl.deleteContact);

export default router;
