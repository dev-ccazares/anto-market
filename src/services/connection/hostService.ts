import Peer, { type DataConnection } from 'peerjs'
import type { Product } from '../../types/catalog'
import type {
  ConnectedClientInfo,
  HostConnectionStatus,
  StoreAvailability,
} from '../../types/identity'
import type { Order } from '../../types/orders'
import {
  makeMessage,
  parseMessage,
  type HelloPayload,
  type MessagePayloads,
  type MessageType,
  type StoreProfilePayload,
} from '../../types/protocol'
import { generateUuid, storePeerId } from '../../utils/ids'
import {
  authenticateClient,
  findOpenOrderConflict,
  getOrder,
  listOrdersByClient,
  markSessionOffline,
  saveOrder,
  touchSession,
} from '../storage/repositories'
import { priceOrderLines, buildOrder } from '../orders/orderLogic'
import { Emitter } from './emitter'
import { Heartbeat } from './heartbeat'
import { createPeerOptions } from './peerOptions'
import { reconnectDelay } from './reconnect'

export interface HostServiceConfig {
  storeId: string
  getStoreName: () => string
  getChefName: () => string
  getTheme: () => 'girl' | 'boy'
  getAvailability: () => StoreAvailability
  getMenu: () => Product[]
}

function getStoreProfile(config: HostServiceConfig): StoreProfilePayload {
  return {
    storeName: config.getStoreName(),
    chefName: config.getChefName(),
    theme: config.getTheme(),
  }
}

export type HostEvent =
  | { type: 'status'; status: HostConnectionStatus; detail?: string }
  | { type: 'clients'; clients: ConnectedClientInfo[] }
  | { type: 'order'; order: Order }
  | { type: 'availability'; availability: StoreAvailability }
  | { type: 'error'; code: string; message: string }

interface HostConnection {
  connectionId: string
  conn: DataConnection
  authenticated: boolean
  clientId: string | null
  sessionId: string | null
  name: string | null
  table: number | null
  connectedAt: number
  heartbeat: Heartbeat
  closed: boolean
}

const NETWORK_ERROR_TYPES = new Set([
  'network',
  'server-error',
  'socket-error',
  'socket-closed',
  'ssl-unavailable',
])

const ID_RETRY_DELAYS_MS = [2_000, 4_000, 8_000]

class HostService {
  private readonly emitter = new Emitter<HostEvent>()
  private config: HostServiceConfig | null = null
  private peer: Peer | null = null
  private status: HostConnectionStatus = 'idle'
  private connections = new Map<string, HostConnection>()
  private started = false
  private generation = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private retryAttempt = 0
  private idRetryAttempt = 0
  /**
   * Serializes order creation so the one-order-per-table check and the save
   * happen atomically, even when two customers order at the same time.
   */
  private orderChain: Promise<void> = Promise.resolve()
  private readonly boundOnline = () => this.retryNow()
  private readonly boundOffline = () => {
    if (this.status !== 'offline') this.setStatus('offline', 'Sin internet')
  }
  private readonly boundVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      if (this.status !== 'online') this.retryNow()
    }
  }

  on(listener: (event: HostEvent) => void): () => void {
    return this.emitter.on(listener)
  }

  getStatus(): HostConnectionStatus {
    return this.status
  }

  isOnline(): boolean {
    return this.status === 'online' && this.peer?.open === true
  }

  start(config: HostServiceConfig): void {
    if (this.started && this.config?.storeId === config.storeId) {
      this.config = config
      return
    }
    if (this.started) this.stop()
    this.config = config
    this.started = true
    this.status = 'connecting'
    this.emitter.emit({ type: 'status', status: 'connecting' })
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.boundOnline)
      window.addEventListener('offline', this.boundOffline)
      window.addEventListener('pageshow', this.boundVisibility)
      document.addEventListener('visibilitychange', this.boundVisibility)
    }
    this.createPeer()
  }

  stop(): void {
    this.started = false
    this.generation += 1
    this.clearRetryTimer()
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.boundOnline)
      window.removeEventListener('offline', this.boundOffline)
      window.removeEventListener('pageshow', this.boundVisibility)
      document.removeEventListener('visibilitychange', this.boundVisibility)
    }
    for (const connection of Array.from(this.connections.values())) {
      this.cleanupConnection(connection, true)
    }
    this.connections.clear()
    this.destroyPeer()
    this.config = null
    this.retryAttempt = 0
    this.idRetryAttempt = 0
    this.setStatus('idle')
  }

  /** Manual retry from the adult profile. */
  retryNow(): void {
    if (!this.started) return
    this.clearRetryTimer()
    this.retryAttempt = 0
    this.idRetryAttempt = 0
    this.destroyPeer()
    this.setStatus('connecting')
    this.createPeer()
  }

  connectedClients(): ConnectedClientInfo[] {
    return Array.from(this.connections.values())
      .filter((connection) => connection.authenticated && connection.clientId)
      .map((connection) => ({
        connectionId: connection.connectionId,
        clientId: connection.clientId ?? '',
        sessionId: connection.sessionId ?? '',
        name: connection.name ?? 'Amiguito',
        table: connection.table ?? 1,
        connectedAt: connection.connectedAt,
      }))
      .sort((a, b) => a.connectedAt - b.connectedAt)
  }

  broadcastAvailability(availability: StoreAvailability): void {
    this.emitter.emit({ type: 'availability', availability })
    if (!this.config) return
    for (const connection of this.connections.values()) {
      if (!connection.authenticated) continue
      this.send(connection, 'STORE_STATUS', { availability, profile: getStoreProfile(this.config) })
      if (availability.open) {
        this.send(connection, 'STORE_OPEN', { at: availability.updatedAt })
      } else {
        this.send(connection, 'STORE_CLOSED', {
          reason: availability.reason ?? 'manual',
          at: availability.updatedAt,
        })
      }
    }
  }

  /** Refreshes store wording without restarting customer connections. */
  broadcastProfile(): void {
    if (!this.config) return
    const availability = this.config.getAvailability()
    const profile = getStoreProfile(this.config)
    for (const connection of this.connections.values()) {
      if (connection.authenticated) this.send(connection, 'STORE_STATUS', { availability, profile })
    }
  }

  broadcastMenu(menu: Product[]): void {
    for (const connection of this.connections.values()) {
      if (connection.authenticated) this.send(connection, 'MENU_SYNC', { menu })
    }
  }

  /** Sends the current state of an order to its owning client. */
  sendOrderUpdate(order: Order): void {
    if (!order.clientId) return
    const connection = this.findConnectionForClient(order.clientId)
    if (!connection) return
    this.send(connection, 'ORDER_UPDATE', { order })
    if (order.status === 'ready' || order.status === 'delivered') {
      this.send(connection, 'ORDER_READY', {
        orderId: order.id,
        status: order.status,
        updatedAt: order.updatedAt,
      })
    }
    if (order.status === 'cancelled') {
      this.send(connection, 'ORDER_CANCELLED', {
        orderId: order.id,
        reason: 'La tienda canceló el pedido.',
      })
    }
  }

  cancelOrderForClient(order: Order, reason: string): void {
    if (!order.clientId) return
    const connection = this.findConnectionForClient(order.clientId)
    if (!connection) return
    this.send(connection, 'ORDER_CANCELLED', { orderId: order.id, reason })
  }

  private createPeer(): void {
    if (!this.started || !this.config) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setStatus('offline', 'Sin internet')
      return
    }
    this.destroyPeer()
    const generation = ++this.generation
    const config = this.config
    this.setStatus('connecting')
    let peer: Peer
    try {
      peer = new Peer(storePeerId(config.storeId), createPeerOptions())
    } catch (error) {
      this.setStatus('error', error instanceof Error ? error.message : 'No se pudo abrir la tienda')
      this.scheduleRetry()
      return
    }
    this.peer = peer

    peer.on('open', () => {
      if (generation !== this.generation || this.peer !== peer) return
      this.retryAttempt = 0
      this.idRetryAttempt = 0
      this.setStatus('online')
      this.broadcastCurrentState()
    })

    peer.on('connection', (connection) => {
      if (generation !== this.generation || this.peer !== peer) {
        connection.close()
        return
      }
      this.handleConnection(connection)
    })

    peer.on('disconnected', () => {
      if (generation !== this.generation || this.peer !== peer) return
      this.setStatus('offline', 'Señalización interrumpida')
      setTimeout(() => {
        if (generation !== this.generation || this.peer !== peer || peer.destroyed) return
        try {
          peer.reconnect()
        } catch {
          this.scheduleRetry()
        }
      }, 1_500)
    })

    peer.on('close', () => {
      if (generation !== this.generation || this.peer !== peer) return
      this.setStatus('offline', 'Conexión cerrada')
      this.scheduleRetry()
    })

    peer.on('error', (error: unknown) => {
      if (generation !== this.generation || this.peer !== peer) return
      this.handlePeerError(error)
    })
  }

  private handlePeerError(error: unknown): void {
    const type =
      typeof error === 'object' && error !== null && 'type' in error
        ? String((error as { type?: unknown }).type)
        : 'unknown'

    if (type === 'unavailable-id') {
      this.destroyPeer()
      if (this.idRetryAttempt < ID_RETRY_DELAYS_MS.length) {
        const delay = ID_RETRY_DELAYS_MS[this.idRetryAttempt] ?? 8_000
        this.idRetryAttempt += 1
        this.setStatus('connecting', 'El código está ocupado; reintentando')
        this.emitter.emit({
          type: 'error',
          code: 'id_busy',
          message: 'El código de tienda está ocupado un momento. Reintentando…',
        })
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null
          this.createPeer()
        }, delay)
        return
      }
      this.setStatus('error', 'El código de tienda no está disponible')
      this.emitter.emit({
        type: 'error',
        code: 'id_unavailable',
        message:
          'El código de tienda está ocupado. Conservamos tu código; puedes refrescar el ID desde el perfil si el problema continúa.',
      })
      return
    }

    if (NETWORK_ERROR_TYPES.has(type)) {
      this.destroyPeer()
      this.setStatus('offline', 'Sin conexión con la señalización')
      this.emitter.emit({
        type: 'error',
        code: 'network',
        message: 'La tienda perdió la conexión. Reintentando automáticamente…',
      })
      this.scheduleRetry()
      return
    }

    this.emitter.emit({
      type: 'error',
      code: type,
      message: 'No se pudo mantener la conexión de la tienda.',
    })
    this.destroyPeer()
    this.setStatus('error', 'Error de conexión')
    this.scheduleRetry()
  }

  private scheduleRetry(): void {
    if (!this.started || this.retryTimer) return
    this.retryAttempt += 1
    const delay = reconnectDelay(this.retryAttempt)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      this.createPeer()
    }, delay)
  }

  private clearRetryTimer(): void {
    if (!this.retryTimer) return
    clearTimeout(this.retryTimer)
    this.retryTimer = null
  }

  private destroyPeer(): void {
    // Drop every DataConnection before replacing the Peer. This prevents stale
    // clients from remaining in the connected list after a signalling restart.
    for (const connection of Array.from(this.connections.values())) {
      this.cleanupConnection(connection, true)
    }
    this.connections.clear()
    const peer = this.peer
    this.peer = null
    if (!peer) return
    try {
      peer.destroy()
    } catch {
      // Ignore teardown errors.
    }
  }

  private setStatus(status: HostConnectionStatus, detail?: string): void {
    this.status = status
    this.emitter.emit({ type: 'status', status, detail })
  }

  private broadcastCurrentState(): void {
    if (!this.config) return
    const availability = this.config.getAvailability()
    const menu = this.config.getMenu()
    for (const connection of this.connections.values()) {
      if (!connection.authenticated) continue
      this.send(connection, 'STORE_STATUS', { availability, profile: getStoreProfile(this.config) })
      this.send(connection, 'MENU_SYNC', { menu })
    }
  }

  private handleConnection(conn: DataConnection): void {
    const connectionId = conn.connectionId || generateUuid()
    const hostConnection: HostConnection = {
      connectionId,
      conn,
      authenticated: false,
      clientId: null,
      sessionId: null,
      name: null,
      table: null,
      connectedAt: Date.now(),
      closed: false,
      heartbeat: new Heartbeat({
        onPing: () => {
          if (conn.open) this.send(hostConnection, 'PING', { nonce: generateUuid() })
        },
        onTimeout: () => {
          this.cleanupConnection(hostConnection, true)
        },
      }),
    }
    this.connections.set(connectionId, hostConnection)

    const startHeartbeat = () => {
      if (hostConnection.closed) return
      hostConnection.heartbeat.start()
    }

    conn.on('open', startHeartbeat)
    if (conn.open) startHeartbeat()

    conn.on('data', (raw: unknown) => {
      void this.handleData(hostConnection, raw)
    })
    conn.on('close', () => {
      this.cleanupConnection(hostConnection, false)
    })
    conn.on('error', () => {
      this.cleanupConnection(hostConnection, true)
    })
  }

  private async handleData(connection: HostConnection, raw: unknown): Promise<void> {
    if (connection.closed) return
    const message = parseMessage(raw)
    if (!message) {
      this.send(connection, 'ERROR', {
        code: 'invalid_message',
        message: 'Mensaje no válido.',
      })
      return
    }
    connection.heartbeat.touch()

    switch (message.type) {
      case 'HELLO':
      case 'SESSION_RESUME':
        await this.handleHello(connection, message.payload)
        return
      case 'PING':
        this.send(connection, 'PONG', {
          nonce: message.payload.nonce,
          open: this.config?.getAvailability().open ?? false,
          reason: this.config?.getAvailability().reason ?? 'unknown',
        })
        return
      case 'ORDER_CREATE':
        await this.handleOrderCreate(connection, message.payload)
        return
      case 'STATE_SYNC':
        await this.sendStateSync(connection)
        return
      case 'PONG':
        return
      default:
        return
    }
  }

  private async handleHello(connection: HostConnection, payload: HelloPayload): Promise<void> {
    if (!this.config) return
    if (payload.storeId !== this.config.storeId) {
      this.send(connection, 'SESSION_REJECTED', {
        reason: 'store_mismatch',
        message: 'Este código no pertenece a la tienda.',
      })
      this.closeSoon(connection)
      return
    }

    const auth = await authenticateClient({
      storeId: this.config.storeId,
      clientId: payload.clientId,
      token: payload.token,
      sessionId: payload.sessionId,
      name: payload.name,
      table: payload.table,
    })

    if (!this.connections.has(connection.connectionId) || connection.closed) return

    if (!auth.ok) {
      this.send(connection, 'SESSION_REJECTED', {
        reason: auth.reason,
        message: 'No pudimos reconocer tu sesión. Vuelve a vincularte con la tienda.',
      })
      this.emitter.emit({
        type: 'error',
        code: 'session_rejected',
        message: 'Un cliente no pudo validar su sesión.',
      })
      this.closeSoon(connection)
      return
    }

    // A reconnecting client replaces its previous connection instead of
    // creating duplicate sessions or duplicate connected clients.
    for (const other of Array.from(this.connections.values())) {
      if (
        other !== connection &&
        other.authenticated &&
        other.clientId === auth.session.clientId
      ) {
        this.send(other, 'ERROR', {
          code: 'replaced',
          message: 'Tu sesión se abrió en otro dispositivo.',
        })
        this.cleanupConnection(other, true)
      }
    }

    connection.authenticated = true
    connection.clientId = auth.session.clientId
    connection.sessionId = auth.session.id
    connection.name = auth.session.name
    connection.table = auth.session.table

    const orders = await listOrdersByClient(this.config.storeId, auth.session.clientId)
    if (!this.connections.has(connection.connectionId) || connection.closed) return

    const availability = this.config.getAvailability()
    this.send(connection, 'WELCOME', {
      storeId: this.config.storeId,
      ...getStoreProfile(this.config),
      availability,
      menu: this.config.getMenu(),
      session: {
        id: auth.session.id,
        clientId: auth.session.clientId,
        name: auth.session.name,
        table: auth.session.table,
      },
      orders,
      resumed: auth.resumed,
    })
    this.emitter.emit({ type: 'clients', clients: this.connectedClients() })
  }

  private async handleOrderCreate(
    connection: HostConnection,
    payload: MessagePayloads['ORDER_CREATE'],
  ): Promise<void> {
    if (!this.config) return
    if (!connection.authenticated || !connection.clientId || !connection.sessionId) {
      this.send(connection, 'ERROR', {
        code: 'not_authenticated',
        message: 'Primero debes vincularte con la tienda.',
      })
      return
    }
    if (
      payload.storeId !== this.config.storeId ||
      payload.clientId !== connection.clientId ||
      payload.sessionId !== connection.sessionId
    ) {
      this.send(connection, 'ERROR', {
        code: 'invalid_order',
        message: 'El pedido no corresponde a esta sesión.',
      })
      return
    }

    const task = this.orderChain.then(() => this.processOrderCreate(connection, payload))
    this.orderChain = task.catch(() => undefined)
    try {
      await task
    } catch {
      this.send(connection, 'ERROR', {
        code: 'order_failed',
        message: 'No pudimos guardar el pedido. Inténtalo otra vez.',
      })
    }
  }

  private async processOrderCreate(
    connection: HostConnection,
    payload: MessagePayloads['ORDER_CREATE'],
  ): Promise<void> {
    if (!this.config || connection.closed || !connection.clientId ||
        payload.storeId !== this.config.storeId || payload.clientId !== connection.clientId ||
        payload.sessionId !== connection.sessionId) return

    const existing = await getOrder(payload.orderId)
    if (existing) {
      if (existing.storeId !== payload.storeId || existing.clientId !== payload.clientId || existing.source !== 'remote') {
        this.send(connection, 'ERROR', {
          code: 'duplicate_order',
          message: 'Ese identificador de pedido ya existe.',
        })
        return
      }
      this.send(connection, 'ORDER_ACK', { order: existing })
      return
    }

    // One open order per table (and per customer). A retry of an existing
    // order was already acknowledged above, so only genuinely new orders are
    // rejected here. The authenticated session owns the table; a client cannot
    // spoof it by sending another number.
    const table = connection.table || payload.table || 1
    const conflict = await findOpenOrderConflict(
      this.config.storeId,
      connection.clientId,
      table,
      payload.orderId,
    )
    if (conflict) {
      this.send(connection, 'ERROR', {
        code: 'table_busy',
        message:
          conflict.clientId === connection.clientId
            ? 'Ya tienes un pedido en curso. Espera a que Anto lo entregue.'
            : `La mesa ${table} ya tiene un pedido en curso. Espera a que lo entreguen.`,
        orderId: payload.orderId,
      })
      return
    }

    if (connection.closed || !this.config.getAvailability().open) {
      this.send(connection, 'ERROR', {
        code: 'store_closed',
        message: 'La tienda está cerrada. Tu pedido se reintentará al abrir.',
        orderId: payload.orderId,
      })
      return
    }
    // The store recalculates everything with its own menu.
    const priced = priceOrderLines(payload.items, this.config.getMenu())
    if (!priced.ok) {
      this.send(connection, 'ERROR', {
        code: 'invalid_order',
        message: priced.reason,
      })
      return
    }

    const built = buildOrder({
      id: payload.orderId,
      storeId: this.config.storeId,
      clientId: connection.clientId,
      customerName: connection.name || 'Amiguito',
      table,
      items: payload.items,
      products: this.config.getMenu(),
      source: 'remote',
      status: 'received',
    })
    if (!built.ok) {
      this.send(connection, 'ERROR', { code: 'invalid_order', message: built.reason })
      return
    }

    const order: Order = {
      ...built.order,
      ackedAt: Date.now(),
    }
    // Persist before acknowledging so a reload cannot lose a confirmed order.
    await saveOrder(order)
    await touchSession(this.config.storeId, connection.clientId)
    this.send(connection, 'ORDER_ACK', { order })
    this.emitter.emit({ type: 'order', order })
  }

  private async sendStateSync(connection: HostConnection): Promise<void> {
    if (!this.config || !connection.authenticated || !connection.clientId) return
    const orders = await listOrdersByClient(this.config.storeId, connection.clientId)
    this.send(connection, 'STATE_SYNC', {
      availability: this.config.getAvailability(),
      menu: this.config.getMenu(),
      orders,
    })
  }

  private findConnectionForClient(clientId: string): HostConnection | null {
    for (const connection of this.connections.values()) {
      if (connection.authenticated && connection.clientId === clientId) return connection
    }
    return null
  }

  private send<T extends MessageType>(
    connection: HostConnection,
    type: T,
    payload: MessagePayloads[T],
  ): boolean {
    if (connection.closed || !connection.conn.open) return false
    try {
      connection.conn.send(makeMessage(type, payload))
      return true
    } catch {
      return false
    }
  }

  private closeSoon(connection: HostConnection): void {
    setTimeout(() => this.cleanupConnection(connection, true), 200)
  }

  private cleanupConnection(connection: HostConnection, closeSocket: boolean): void {
    if (connection.closed) return
    connection.closed = true
    connection.heartbeat.stop()
    this.connections.delete(connection.connectionId)
    if (closeSocket) {
      try {
        connection.conn.close()
      } catch {
        // Ignore already closed sockets.
      }
    }
    if (connection.clientId && this.config) {
      const stillConnected = this.findConnectionForClient(connection.clientId)
      if (!stillConnected) {
        void markSessionOffline(this.config.storeId, connection.clientId)
      }
    }
    this.emitter.emit({ type: 'clients', clients: this.connectedClients() })
  }
}

export const hostService = new HostService()
