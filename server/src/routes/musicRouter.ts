import express from "express";
import { getTrackPreview, streamTrackPreview, searchTracks, getRecentTracks, getTrackDropXp } from "../controllers/musicController.js";

const router = express.Router();

// searching for tracks using Deezer API
// INPUT: q(search query), limit (optional), index(optional)
// OUTPUT: 
router.get("/search/tracks", searchTracks);

// getting a fresh 30s preview link for a track
// INPUT (params): deezerId
// OUTPUT: success: true, preview OR success: false, error
router.get("/tracks/:deezerId/preview", getTrackPreview);

// redirecting to fresh mp3 file with preview (for <audio src>)
// INPUT (params): deezerId
// OUTPUT: 302 → plik MP3 OR success: false, error
router.get("/tracks/:deezerId/preview/audio", streamTrackPreview);

// last songs pinned by a logged in user (from database, no Deezer API)
// OUTPUT: success: true, tracks OR success: false, error
router.get("/tracks/recent", getRecentTracks);

// how much XP dropping this track would earn the logged in user right now
// INPUT (params): deezerId
// OUTPUT: success: true, preview: { niche_score, xp, status } OR success: false, error
router.get("/tracks/:deezerId/xp", getTrackDropXp);

export default router;