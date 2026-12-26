import cookieParser from "cookie-parser";
import express from "express";
import { errorHandler } from "../../src/middleware/errorHandler.js";
import { requireAuth } from "../../src/middleware/requireAuth.js";
import accountRouter from "../../src/routes/accountRouter.js";
import feedRouter from "../../src/routes/feedRouter.js";
import musicRouter from "../../src/routes/musicRouter.js";
import notificationRouter from "../../src/routes/notificationRouter.js";
import pinRouter from "../../src/routes/pinRouter.js";
import profileRouter from "../../src/routes/profileRouter.js";

// Import server.ts od razu uruchamia serwer, dlatego składamy tu aplikację z tych samych routerów.
// Po dodaniu routera w server.ts dopisz go też tutaj.
export const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/account", accountRouter);
app.use("/api/profile", profileRouter);
app.use("/api/music", requireAuth, musicRouter); // bez limitu zapytań, który server.ts dodaje przed routerem
app.use("/api/pins", pinRouter);
app.use("/api/feed", requireAuth, feedRouter);
app.use("/api/notifications", requireAuth, notificationRouter);
app.use(errorHandler);
