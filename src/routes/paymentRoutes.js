import { Router } from 'express';
import {
  getMyPayments,
  createPayment,
  updatePayment,
  deletePayment,
} from '../controllers/paymentController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.route('/').get(getMyPayments).post(createPayment);
router.route('/:id').put(updatePayment).delete(deletePayment);

export default router;
