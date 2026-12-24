import type { Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, WebSocket } from "ws";
import { env } from "../config/env.js";
import { verifyAuthToken } from "../lib/authToken.js";
import type { RealtimeMessage } from "./messages.js";

const HEARTBEAT_MS = 30_000;

// userId -> every open tab/device of that user
const connections = new Map<string, Set<WebSocket>>();
// sockets that answered the last ping
const alive = new WeakSet<WebSocket>();

function readCookie(header: string | undefined, name: string): string | null {
    for (const part of header?.split(";") ?? []) {
        const [key, ...rest] = part.trim().split("=");
        if (key === name) return decodeURIComponent(rest.join("="));
    }
    return null;
}

// before the upgrade the connection is still plain HTTP, so we answer with a raw HTTP response
function reject(socket: Duplex, status: number, reason: string) {
    socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
}

function register(userId: string, ws: WebSocket) {
    let sockets = connections.get(userId);
    if (!sockets) {
        sockets = new Set();
        connections.set(userId, sockets);
    }
    sockets.add(ws);
    alive.add(ws);

    ws.on("pong", () => alive.add(ws));
    ws.on("error", (err) => console.error("WebSocket error:", err));
    ws.on("close", () => {
        sockets.delete(ws);
        if (sockets.size === 0 && connections.get(userId) === sockets) connections.delete(userId);
    });
}

export function attachRealtime(server: Server) {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });

    server.on("upgrade", (req, socket, head) => {
        const { pathname } = new URL(req.url ?? "/", "http://localhost");
        if (pathname !== "/ws") return reject(socket, 404, "Not Found");

        // browsers don't apply cors to websockets, so checking the origin is on us
        if (req.headers.origin !== env.CLIENT_BASE_URL) return reject(socket, 403, "Forbidden");

        const token = readCookie(req.headers.cookie, "token");
        const user = token ? verifyAuthToken(token) : null;
        if (!user) return reject(socket, 401, "Unauthorized");

        wss.handleUpgrade(req, socket, head, (ws) => register(user.id, ws));
    });

    // drop connections that stopped answering (closed laptop lid, lost wifi, etc)
    const heartbeat = setInterval(() => {
        for (const ws of wss.clients) {
            if (!alive.has(ws)) {
                ws.terminate();
                continue;
            }
            alive.delete(ws);
            ws.ping();
        }
    }, HEARTBEAT_MS);

    wss.on("close", () => clearInterval(heartbeat));
}

export function isOnline(userId: string): boolean {
    return connections.has(userId);
}

export function sendToUser(userId: string, message: RealtimeMessage) {
    const sockets = connections.get(userId);
    if (!sockets) return;

    const data = JSON.stringify(message);
    for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) ws.send(data);
    }
}