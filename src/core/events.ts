export type AppEvents = {
  'sale.completed': { saleId: string };
  'sale.voided': { saleId: string };
  'backup.completed': { path: string };
  'stock.low': { productId: string; stockQty: number };
};

type Handler<T> = (payload: T) => void | Promise<void>;

class EventBus {
  private handlers = new Map<keyof AppEvents, Set<Handler<never>>>();

  on<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): () => void {
    const set = this.handlers.get(event) ?? new Set();
    set.add(handler as Handler<never>);
    this.handlers.set(event, set);
    return () => this.off(event, handler);
  }

  off<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): void {
    this.handlers.get(event)?.delete(handler as Handler<never>);
  }

  async emit<K extends keyof AppEvents>(event: K, payload: AppEvents[K]): Promise<void> {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of set) {
      await (h as Handler<AppEvents[K]>)(payload);
    }
  }
}

export const eventBus = new EventBus();
