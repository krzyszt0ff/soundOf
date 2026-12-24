import express from 'express';
import accountRouter from './routes/accountRouter.js';
import profileRouter from './routes/profileRouter.js';
import musicRouter from './routes/musicRouter.js';
import pinRouter from './routes/pinRouter.js';
import feedRouter from './routes/feedRouter.js';
import notificationRouter from './routes/notificationRouter.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit'; 
import { errorHandler } from './middleware/errorHandler.js';
import { UPLOADS_DIR } from './services/storage/index.js';
import { requireAuth } from "./middleware/requireAuth.js";
import { attachRealtime } from './realtime/socketServer.js';

const app = express();
app.use(express.json());
app.use(cors({
  origin: env.CLIENT_BASE_URL,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true
}));
app.use(cookieParser()); 

const musicLimiter = rateLimit({
  windowMs: 60_000,   
  limit: 60,          
  message: { success: false, error: "Too many requests, try again later" },
});

app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '1y', immutable: true }));

app.use("/api/account", accountRouter);
app.use("/api/profile", profileRouter);  
app.use("/api/music", musicLimiter, requireAuth, musicRouter);
app.use("/api/pins", pinRouter);
app.use("/api/feed", requireAuth, feedRouter);
app.use("/api/notifications", requireAuth, notificationRouter);

app.use(errorHandler);

app.get('/', (req, res) => {
  res.json({ message: 'SoundOf server is running a-ok!' });
});

async function start() {
    await prisma.$connect();
    console.log('PostgreSQL (Prisma) connected');

    const server = app.listen(env.PORT, () => {
        console.log(`Server running on http://localhost:${env.PORT}`);
    });
    attachRealtime(server);
}

start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});