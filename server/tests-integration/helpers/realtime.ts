import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import type { RealtimeMessage } from "../../src/realtime/messages.js";
import { attachRealtime } from "../../src/realtime/socketServer.js";
import { app } from "./app.js";

export async function startRealtime() {
    const server = createServer(app);
    attachRealtime(server);
    await new Promise<void>((resolve) => server.listen(0, resolve)); // 0 = dowolny wolny port
    const { port } = server.address() as AddressInfo;
    const url = `ws://localhost:${port}/ws`;
    const sockets: WebSocket[] = [];

    // Zwraca listę odebranych wiadomości albo rzuca błąd, gdy serwer odrzuci połączenie
    async function connect(cookie: string, origin = "http://localhost:3000"): Promise<RealtimeMessage[]> {
        const ws = new WebSocket(url, { headers: { cookie, origin } });
        const messages: RealtimeMessage[] = [];
        ws.on("message", (data) => messages.push(JSON.parse(data.toString())));
        await new Promise((resolve, reject) => ws.once("open", resolve).once("error", reject));
        sockets.push(ws);
        return messages;
    }

    async function stop() {
        for (const ws of sockets) ws.terminate();
        await new Promise((resolve) => server.close(resolve));
    }

    return { url, connect, stop };
}
