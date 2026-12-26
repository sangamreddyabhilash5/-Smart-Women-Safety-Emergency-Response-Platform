import { Router } from 'express';
import * as groupCtrl from '../controllers/groupController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createGroupSchema, joinGroupSchema } from '../validations/schemas';

const router = Router();

router.use(authenticate);
router.get('/', groupCtrl.listMyGroups);
router.post('/', validate(createGroupSchema), groupCtrl.createGroup);
router.post('/join', validate(joinGroupSchema), groupCtrl.joinGroup);
router.get('/:id/members', groupCtrl.getGroupMembers);
router.patch('/:id/sharing', groupCtrl.toggleGroupLocationSharing);
router.post('/:id/regenerate-code', groupCtrl.regenerateInviteCode);
router.delete('/:id/members/:userId', groupCtrl.removeMember);
router.post('/:id/leave', groupCtrl.leaveGroup);

export default router;
