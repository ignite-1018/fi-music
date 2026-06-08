import { Router, type IRouter } from "express";
import healthRouter from "./health";
import youtubeRouter from "./youtube";
import googleAccountRouter from "./google-account";
import aiRecommendationsRouter from "./ai-recommendations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(youtubeRouter);
router.use(googleAccountRouter);
router.use(aiRecommendationsRouter);

export default router;
