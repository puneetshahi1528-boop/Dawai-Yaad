import type { Response } from 'express';

class SSEManager {
  private clients: Map<number, Set<Response>> = new Map();

  addClient(elderId: number, res: Response): void {
    if (!this.clients.has(elderId)) {
      this.clients.set(elderId, new Set());
    }
    this.clients.get(elderId)!.add(res);
  }

  removeClient(elderId: number, res: Response): void {
    const elderClients = this.clients.get(elderId);
    if (elderClients) {
      elderClients.delete(res);
      if (elderClients.size === 0) {
        this.clients.delete(elderId);
      }
    }
  }

  emit(elderId: number, event: string, data: any): void {
    const elderClients = this.clients.get(elderId);
    if (elderClients) {
      const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
      for (const client of elderClients) {
        try {
          client.write(payload);
        } catch {
          // Client may have disconnected
          elderClients.delete(client);
        }
      }
    }
  }

  getClientCount(elderId?: number): number {
    if (elderId !== undefined) {
      return this.clients.get(elderId)?.size ?? 0;
    }
    let total = 0;
    for (const clients of this.clients.values()) {
      total += clients.size;
    }
    return total;
  }
}

export const sseManager = new SSEManager();
