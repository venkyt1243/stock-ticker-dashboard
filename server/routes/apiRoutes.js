import { Router } from 'express';
import {
  getHistory,
  getLatestStocks,
  getSummary,
  getTickers,
  healthCheck,
} from '../controllers/stocksController.js';

const router = Router();

router.get('/health', healthCheck);
router.get('/tickers', getTickers);
router.get('/stocks/summary', getSummary);
router.get('/stocks/latest', getLatestStocks);
router.get('/stocks/:symbol/history', getHistory);

export default router;
