import Dexie, { type Table } from 'dexie'
import type { Product } from '../../types/catalog'
import type {
  CartRecord,
  Order,
  OutboxRecord,
  Sale,
} from '../../types/orders'
import type { KnownClient, SessionRecord } from '../../types/identity'
import { cloneSeedProducts } from '../../data/products'

export interface MenuCacheRecord {
  storeId: string
  products: Product[]
  updatedAt: number
}

export class AntoMarketDatabase extends Dexie {
  products!: Table<Product, string>
  clients!: Table<KnownClient, string>
  sessions!: Table<SessionRecord, string>
  orders!: Table<Order, string>
  sales!: Table<Sale, string>
  carts!: Table<CartRecord, string>
  outbox!: Table<OutboxRecord, string>
  menus!: Table<MenuCacheRecord, string>

  constructor(name = 'anto-market') {
    super(name)
    this.version(1).stores({
      products: 'id, position, available',
      clients: 'key, storeId, clientId, lastSeen',
      sessions: 'key, storeId, clientId, online, lastSeen',
      orders: 'id, storeId, clientId, status, createdAt, updatedAt, [storeId+status]',
      sales: 'id, storeId, createdAt',
      carts: 'key, storeId, clientId, updatedAt',
      outbox: 'orderId, storeId, clientId, createdAt',
      menus: 'storeId, updatedAt',
    })
  }
}

export const db = new AntoMarketDatabase()

let initialization: Promise<void> | null = null

export function initializeDatabase(): Promise<void> {
  if (initialization) return initialization
  initialization = (async () => {
    await db.open()
    const productCount = await db.products.count()
    if (productCount === 0) {
      await db.products.bulkPut(cloneSeedProducts())
    }
    // Sessions are never trusted as online across app launches.
    await db.sessions
      .filter((session) => session.online)
      .modify({ online: false })
  })().catch((error: unknown) => {
    initialization = null
    throw error
  })
  return initialization
}
