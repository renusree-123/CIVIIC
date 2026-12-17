import crypto from 'node:crypto';
import type { Request, Response } from 'express';

const DEFAULT_HEARTBEAT_INTERVAL_MS = 25_000;

interface StreamClient {
  id: string;
  userId: string;
  res: Response;
  heartbeatTimer: NodeJS.Timeout;
}

class NotificationStreamManager {
  private readonly clientsByUser = new Map<string, Set<StreamClient>>();
  private heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS;

  /**
   * Allows tests to configure a shorter heartbeat interval.
   */
  public setHeartbeatIntervalMs(ms: number): void {
    this.heartbeatIntervalMs = ms;
  }

  public resetHeartbeatIntervalMs(): void {
    this.heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS;
  }

  /**
   * Registers an authenticated SSE response stream for a user and starts heartbeats.
   */
  public addClient(userId: string, req: Request, res: Response): string {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const clientId = crypto.randomUUID();

    const heartbeatTimer = setInterval(() => {
      this.sendRawEvent(client, 'heartbeat', {
        timestamp: new Date().toISOString(),
      });
    }, this.heartbeatIntervalMs);
    heartbeatTimer.unref?.();

    const client: StreamClient = {
      id: clientId,
      userId,
      res,
      heartbeatTimer,
    };

    let userClients = this.clientsByUser.get(userId);
    if (!userClients) {
      userClients = new Set<StreamClient>();
      this.clientsByUser.set(userId, userClients);
    }
    userClients.add(client);

    this.sendRawEvent(client, 'connected', {
      status: 'connected',
      clientId,
    });

    const cleanup = () => {
      this.removeClient(client);
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
    res.on('error', cleanup);

    return clientId;
  }

  /**
   * Sends an SSE event to all active connections belonging to a specific user.
   */
  public broadcastToUser(
    userId: string,
    eventName: string,
    data: unknown,
  ): void {
    const userClients = this.clientsByUser.get(userId);
    if (!userClients || userClients.size === 0) {
      return;
    }

    for (const client of Array.from(userClients)) {
      this.sendRawEvent(client, eventName, data);
    }
  }

  /**
   * Gracefully closes all active SSE connections and clears heartbeat timers.
   */
  public closeAll(): void {
    for (const userClients of Array.from(this.clientsByUser.values())) {
      for (const client of Array.from(userClients)) {
        clearInterval(client.heartbeatTimer);
        try {
          if (!client.res.writableEnded) {
            client.res.write('event: shutdown\ndata: {}\n\n');
            client.res.end();
          }
        } catch {
          // Ignore write errors during shutdown
        }
      }
      userClients.clear();
    }
    this.clientsByUser.clear();
  }

  public getConnectionCount(userId?: string): number {
    if (userId) {
      return this.clientsByUser.get(userId)?.size ?? 0;
    }
    let total = 0;
    for (const userClients of this.clientsByUser.values()) {
      total += userClients.size;
    }
    return total;
  }

  private removeClient(client: StreamClient): void {
    clearInterval(client.heartbeatTimer);
    const userClients = this.clientsByUser.get(client.userId);
    if (!userClients) return;
    userClients.delete(client);
    if (userClients.size === 0) {
      this.clientsByUser.delete(client.userId);
    }
  }

  private sendRawEvent(
    client: StreamClient,
    eventName: string,
    data: unknown,
  ): void {
    if (client.res.writableEnded || client.res.destroyed) {
      this.removeClient(client);
      return;
    }

    try {
      const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
      client.res.write(payload);
    } catch {
      this.removeClient(client);
    }
  }
}

export const notificationStreamManager = new NotificationStreamManager();
