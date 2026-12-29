import { Router } from 'express';
import { getAllPayments } from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/payments', protect, requireAdmin, getAllPayments);

export default router;
