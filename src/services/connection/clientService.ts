import Peer, { type DataConnection } from 'peerjs'
import type { Product } from '../../types/catalog'
import type {
  ClientConnectionStatus,
  StoreAvailability,
  StoreClosedReason,
} from '../../types/identity'
import type { Order } from '../../types/orders'
import {
  makeMessage,
  parseMessage,
  type MessagePayloads,
  type MessageType,
  type StoreProfilePayload,
} from '../../types/protocol'
import { generateUuid, storePeerId } from '../../utils/ids'
import { Emitter } from './emitter'
import { Heartbeat } from './heartbeat'
import { createPeerOptions } from './peerOptions'
import { reconnectDelay } from './reconnect'

export interface ClientServiceConfig {
  storeId: string
  clientId: string
  token: string
  sessionId: string | null
  name: string
  table: number
}

export type ClientEvent =
  | { type: 'status'; status: ClientConnectionStatus; detail?: string }
  | {
      type: 'welcome'
      storeName: string
      chefName?: string
      theme?: 'girl' | 'boy'
      availability: StoreAvailability
      menu: Product[]
      orders: Order[]
      sessionId: string
      name: string
      table: number
      resumed: boolean
    }
  | { type: 'availability'; availability: StoreAvailability }
  | { type: 'store-profile'; profile: StoreProfilePayload }
  | { type: 'menu'; menu: Product[] }
  | { type: 'orders'; orders: Order[] }
  | { type: 'order-ack'; order: Order }
  | { type: 'order-update'; order: Order }
  | { type: 'order-ready'; orderId: string; status: Order['status'] }
  | { type: 'order-cancelled'; orderId: string; reason: string }
  | { type: 'rejected'; reason: string }
  | { type: 'error'; code: string; message: string; orderId?: string }

const CONNECT_TIMEOUT_MS = 18_000
const HEARTBEAT_TIMEOUT_MS = 15_000

class ClientService {
  private readonly emitter = new Emitter<ClientEvent>()
  private config: ClientServiceConfig | null = null
  private peer: Peer | null = null
  private conn: DataConnection | null = null
  private heartbeat: Heartbeat | null = null
  private status: ClientConnectionStatus = 'idle'
  private started = false
  private generation = 0
  private attempts = 0
  private connectInFlight = false
  private welcomeReceived = false
  private lastMessageAt = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private connectTimer: ReturnType<typeof setTimeout> | null = null
  private storeName = 'Anto Market'
  private availability: StoreAvailability = {
    open: false,
    reason: 'unknown',
    updatedAt: Date.now(),
  }
  private readonly boundOnline = () => this.handleOnline()
  private readonly boundOffline = () => this.handleOffline()
  private readonly boundVisibility = () => this.handleVisibility()
  private readonly boundPageShow = () => this.handleVisibility()

  on(listener: (event: ClientEvent) => void): () => void {
    return this.emitter.on(listener)
  }

  getStatus(): ClientConnectionStatus {
    return this.status
  }

  getAvailability(): StoreAvailability {
    return this.availability
  }

  getStoreName(): string {
    return this.storeName
  }

  getSessionId(): string | null {
    return this.config?.sessionId ?? null
  }

  getLastMessageAt(): number {
    return this.lastMessageAt
  }

  start(config: ClientServiceConfig): void {
    if (
      this.started &&
      this.config?.storeId === config.storeId &&
      this.config.clientId === config.clientId &&
      this.config.token === config.token
    ) {
      this.config = { ...this.config, ...config }
      return
    }
    if (this.started) this.stop()
    this.config = { ...config }
    this.started = true
    this.attempts = 0
    this.storeName = 'Anto Market'
    this.availability = { open: false, reason: 'unknown', updatedAt: Date.now() }
    this.addListeners()
    this.connect()
  }

  stop(): void {
    this.started = false
    this.generation += 1
    this.clearTimers()
    this.removeListeners()
    this.closeConnection()
    this.destroyPeer()
    this.config = null
    this.attempts = 0
    this.connectInFlight = false
    this.welcomeReceived = false
    this.setStatus('idle')
  }

  manualReconnect(): void {
    if (!this.started) return
    this.attempts = 0
    this.clearTimers()
    this.closeConnection()
    this.destroyPeer()
    this.connectInFlight = false
    this.welcomeReceived = false
    this.setStatus('reconnecting', 'Reconectando…')
    this.connect()
  }

  /** Called when returning to the app after iOS suspended it. */
  checkNow(): void {
    if (!this.started) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.handleOffline()
      return
    }
    if (this.status === 'connected') {
      if (Date.now() - this.lastMessageAt > HEARTBEAT_TIMEOUT_MS) {
        this.manualReconnect()
      } else {
        this.requestStateSync()
      }
      return
    }
    if (this.status !== 'connecting') {
      this.attempts = 0
      this.connect()
    }
  }

  requestStateSync(): boolean {
    return this.send('STATE_SYNC', { availability: null, menu: null, orders: null })
  }

  sendOrder(order: Order): boolean {
    if (!this.config) return false
    if (this.status !== 'connected') return false
    if (!this.availability.open) return false
    if (!this.config.sessionId) return false
    return this.send('ORDER_CREATE', {
      orderId: order.id,
      storeId: this.config.storeId,
      clientId: this.config.clientId,
      sessionId: this.config.sessionId,
      name: order.customerName,
      table: order.table ?? 1,
      items: order.items.map((item) => ({ ...item })),
    })
  }

  updateProfile(name: string, table: number): boolean {
    if (!this.config) return false
    this.config.name = name.trim().slice(0, 40) || 'Amiguito'
    this.config.table = Math.max(1, Math.min(99, Math.floor(table) || 1))
    if (!this.conn?.open) return false
    return this.sendHello()
  }

  private addListeners(): void {
    if (typeof window === 'undefined') return
    window.addEventListener('online', this.boundOnline)
    window.addEventListener('offline', this.boundOffline)
    window.addEventListener('pageshow', this.boundPageShow)
    document.addEventListener('visibilitychange', this.boundVisibility)
  }

  private removeListeners(): void {
    if (typeof window === 'undefined') return
    window.removeEventListener('online', this.boundOnline)
    window.removeEventListener('offline', this.boundOffline)
    window.removeEventListener('pageshow', this.boundPageShow)
    document.removeEventListener('visibilitychange', this.boundVisibility)
  }

  private connect(): void {
    if (!this.started || !this.config) return
    if (this.connectInFlight || this.status === 'connecting') return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.handleOffline()
      return
    }

    this.clearReconnectTimer()
    this.clearConnectTimer()
    this.connectInFlight = true
    this.welcomeReceived = false
    const generation = ++this.generation
    this.setStatus(this.attempts > 0 ? 'reconnecting' : 'connecting', 'Conectando…')

    this.connectTimer = setTimeout(() => {
      if (generation !== this.generation || this.welcomeReceived) return
      this.failAttempt('La tienda no respondió. Reintentando…')
    }, CONNECT_TIMEOUT_MS)

    this.ensurePeer(generation)
  }

  private ensurePeer(generation: number): void {
    if (!this.started) return
    if (this.peer && !this.peer.destroyed && !this.peer.disconnected) {
      if (this.peer.open) this.openDataConnection(generation)
      return
    }

    this.destroyPeer()
    let peer: Peer
    try {
      peer = new Peer(createPeerOptions())
    } catch (error) {
      this.failAttempt(error instanceof Error ? error.message : 'No se pudo iniciar la conexión.')
      return
    }
    this.peer = peer

    peer.on('open', () => {
      if (generation !== this.generation || this.peer !== peer) return
      this.openDataConnection(generation)
    })

    peer.on('disconnected', () => {
      if (generation !== this.generation || this.peer !== peer) return
      if (this.status === 'connected' && this.conn?.open) {
        // Existing DataChannel may still be healthy; retry signaling in place.
        setTimeout(() => {
          if (generation !== this.generation || this.peer !== peer || peer.destroyed) return
          try {
            peer.reconnect()
          } catch {
            this.failAttempt('Señalización interrumpida.')
          }
        }, 1_500)
        return
      }
      this.failAttempt('Señalización interrumpida.')
    })

    peer.on('close', () => {
      if (generation !== this.generation || this.peer !== peer) return
      this.failAttempt('Conexión cerrada.')
    })

    peer.on('error', (error: unknown) => {
      if (generation !== this.generation || this.peer !== peer) return
      this.handlePeerError(error)
    })
  }

  private openDataConnection(generation: number): void {
    if (!this.peer?.open || !this.config) return
    if (generation !== this.generation) return
    if (this.conn && !this.conn.open) {
      this.closeConnection()
    }
    if (this.conn?.open) return

    let conn: DataConnection
    try {
      conn = this.peer.connect(storePeerId(this.config.storeId), { reliable: true })
    } catch {
      this.failAttempt('No se pudo abrir el canal con la tienda.')
      return
    }
    this.conn = conn

    conn.on('open', () => {
      if (generation !== this.generation || this.conn !== conn) return
      this.onChannelOpen()
    })
    conn.on('data', (raw: unknown) => {
      if (this.conn !== conn) return
      this.handleData(raw)
    })
    conn.on('close', () => {
      if (this.conn !== conn) return
      this.onChannelClosed()
    })
    conn.on('error', () => {
      if (this.conn !== conn) return
      this.onChannelClosed()
    })

    if (conn.open) this.onChannelOpen()
  }

  private onChannelOpen(): void {
    if (!this.conn?.open) return
    this.startHeartbeat()
    if (!this.sendHello()) {
      this.failAttempt('No se pudo saludar a la tienda.')
    }
  }

  private startHeartbeat(): void {
    this.heartbeat?.stop()
    this.heartbeat = new Heartbeat({
      onPing: () => {
        this.send('PING', { nonce: generateUuid() })
      },
      onTimeout: () => {
        this.setAvailability({
          open: false,
          reason: 'heartbeat_timeout',
          updatedAt: Date.now(),
        })
        this.emitter.emit({
          type: 'error',
          code: 'heartbeat_timeout',
          message: 'La tienda dejó de responder.',
        })
        this.failAttempt('La tienda dejó de responder.')
      },
    })
    this.heartbeat.start()
  }

  private sendHello(): boolean {
    if (!this.config) return false
    const payload = {
      storeId: this.config.storeId,
      clientId: this.config.clientId,
      token: this.config.token,
      sessionId: this.config.sessionId,
      name: this.config.name,
      table: this.config.table,
    }
    return this.send(this.config.sessionId ? 'SESSION_RESUME' : 'HELLO', payload)
  }

  private handleData(raw: unknown): void {
    const message = parseMessage(raw)
    const config = this.config
    if (!message || !config) return
    if (!this.welcomeReceived && !['WELCOME', 'SESSION_REJECTED', 'PING', 'PONG', 'ERROR'].includes(message.type)) return
    const owned = (order: Order) =>
      order.source === 'remote' && order.storeId === config.storeId && order.clientId === config.clientId
    this.lastMessageAt = Date.now()
    this.heartbeat?.touch()

    switch (message.type) {
      case 'WELCOME': {
        if (message.payload.storeId !== config.storeId || message.payload.session.clientId !== config.clientId ||
            !message.payload.orders.every(owned)) return
        this.welcomeReceived = true
        this.connectInFlight = false
        this.attempts = 0
        this.clearConnectTimer()
        this.storeName = message.payload.storeName
        this.availability = message.payload.availability
        if (this.config) {
          this.config.sessionId = message.payload.session.id
          this.config.name = message.payload.session.name
          this.config.table = message.payload.session.table
        }
        this.setStatus('connected')
        this.emitter.emit({
          type: 'welcome',
          storeName: message.payload.storeName,
          chefName: message.payload.chefName,
          theme: message.payload.theme,
          availability: message.payload.availability,
          menu: message.payload.menu,
          orders: message.payload.orders,
          sessionId: message.payload.session.id,
          name: message.payload.session.name,
          table: message.payload.session.table,
          resumed: message.payload.resumed,
        })
        this.emitter.emit({ type: 'availability', availability: this.availability })
        this.emitter.emit({ type: 'menu', menu: message.payload.menu })
        return
      }
      case 'SESSION_REJECTED': {
        this.clearTimers()
        this.connectInFlight = false
        this.welcomeReceived = false
        this.closeConnection()
        this.destroyPeer()
        this.setStatus('rejected', message.payload.message)
        this.emitter.emit({ type: 'rejected', reason: message.payload.message })
        return
      }
      case 'PONG': {
        this.setAvailability({
          open: message.payload.open,
          reason: message.payload.reason,
          updatedAt: Date.now(),
        })
        return
      }
      case 'STORE_STATUS': {
        if (message.payload.profile) {
          this.storeName = message.payload.profile.storeName
          this.emitter.emit({ type: 'store-profile', profile: message.payload.profile })
        }
        this.setAvailability(message.payload.availability)
        return
      }
      case 'STORE_OPEN': {
        this.setAvailability({ open: true, reason: null, updatedAt: message.payload.at })
        return
      }
      case 'STORE_CLOSED': {
        this.setAvailability({
          open: false,
          reason: message.payload.reason,
          updatedAt: message.payload.at,
        })
        return
      }
      case 'MENU_SYNC': {
        this.emitter.emit({ type: 'menu', menu: message.payload.menu })
        return
      }
      case 'ORDER_ACK': {
        if (!owned(message.payload.order)) return
        this.emitter.emit({ type: 'order-ack', order: message.payload.order })
        return
      }
      case 'ORDER_UPDATE': {
        if (!owned(message.payload.order)) return
        this.emitter.emit({ type: 'order-update', order: message.payload.order })
        return
      }
      case 'ORDER_READY': {
        this.emitter.emit({
          type: 'order-ready',
          orderId: message.payload.orderId,
          status: message.payload.status,
        })
        return
      }
      case 'ORDER_CANCELLED': {
        this.emitter.emit({
          type: 'order-cancelled',
          orderId: message.payload.orderId,
          reason: message.payload.reason ?? 'Pedido cancelado.',
        })
        return
      }
      case 'STATE_SYNC': {
        if (message.payload.orders && !message.payload.orders.every(owned)) return
        if (message.payload.availability) this.setAvailability(message.payload.availability)
        if (message.payload.menu) this.emitter.emit({ type: 'menu', menu: message.payload.menu })
        if (message.payload.orders) this.emitter.emit({ type: 'orders', orders: message.payload.orders })
        return
      }
      case 'PING': {
        this.send('PONG', {
          nonce: message.payload.nonce,
          open: this.availability.open,
          reason: this.availability.reason,
        })
        return
      }
      case 'ERROR': {
        this.emitter.emit({
          type: 'error',
          code: message.payload.code,
          message: message.payload.message,
          orderId: message.payload.orderId,
        })
        return
      }
      default:
        return
    }
  }

  private onChannelClosed(): void {
    if (this.status === 'rejected' || !this.started) return
    this.heartbeat?.stop()
    this.heartbeat = null
    this.conn = null
    const reason: StoreClosedReason =
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : 'host_offline'
    this.setAvailability({ open: false, reason, updatedAt: Date.now() })
    this.failAttempt('Conexión perdida. Reintentando…')
  }

  private handlePeerError(error: unknown): void {
    const type =
      typeof error === 'object' && error !== null && 'type' in error
        ? String((error as { type?: unknown }).type)
        : 'unknown'
    if (type === 'peer-unavailable') {
      this.setAvailability({
        open: false,
        reason: 'host_offline',
        updatedAt: Date.now(),
      })
      this.emitter.emit({
        type: 'error',
        code: 'store_unavailable',
        message: 'La tienda no está disponible. Reintentando…',
      })
      this.failAttempt('La tienda no está disponible.')
      return
    }
    if (type === 'unavailable-id') {
      this.destroyPeer()
      this.failAttempt('Reintentando conexión…')
      return
    }
    this.failAttempt('No se pudo conectar con la tienda.')
  }

  private failAttempt(detail: string): void {
    if (!this.started || this.status === 'rejected') return
    this.connectInFlight = false
    this.welcomeReceived = false
    this.clearConnectTimer()
    this.heartbeat?.stop()
    this.heartbeat = null
    this.closeConnection()
    this.destroyPeer()

    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    if (offline) {
      this.setAvailability({ open: false, reason: 'offline', updatedAt: Date.now() })
      this.setStatus('offline', 'Sin internet')
      return
    }

    this.attempts += 1
    this.setStatus('reconnecting', detail)
    this.scheduleReconnect(reconnectDelay(this.attempts))
  }

  private scheduleReconnect(delay: number): void {
    this.clearReconnectTimer()
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, delay)
  }

  private handleOnline(): void {
    if (!this.started) return
    if (this.status === 'rejected') return
    this.attempts = 0
    this.clearTimers()
    this.connectInFlight = false
    this.closeConnection()
    this.destroyPeer()
    this.connect()
  }

  private handleOffline(): void {
    if (!this.started) return
    this.clearTimers()
    this.connectInFlight = false
    this.welcomeReceived = false
    this.closeConnection()
    this.destroyPeer()
    this.setAvailability({ open: false, reason: 'offline', updatedAt: Date.now() })
    this.setStatus('offline', 'Sin internet')
  }

  private handleVisibility(): void {
    if (!this.started) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    this.checkNow()
  }

  private send<T extends MessageType>(type: T, payload: MessagePayloads[T]): boolean {
    if (!this.conn?.open) return false
    try {
      this.conn.send(makeMessage(type, payload))
      return true
    } catch {
      return false
    }
  }

  private setStatus(status: ClientConnectionStatus, detail?: string): void {
    this.status = status
    this.emitter.emit({ type: 'status', status, detail })
  }

  private setAvailability(availability: StoreAvailability): void {
    this.availability = availability
    this.emitter.emit({ type: 'availability', availability })
  }

  private clearConnectTimer(): void {
    if (!this.connectTimer) return
    clearTimeout(this.connectTimer)
    this.connectTimer = null
  }

  private clearReconnectTimer(): void {
    if (!this.reconnectTimer) return
    clearTimeout(this.reconnectTimer)
    this.reconnectTimer = null
  }

  private clearTimers(): void {
    this.clearConnectTimer()
    this.clearReconnectTimer()
    this.heartbeat?.stop()
    this.heartbeat = null
  }

  private closeConnection(): void {
    const conn = this.conn
    this.conn = null
    if (!conn) return
    try {
      conn.close()
    } catch {
      // Ignore already closed sockets.
    }
  }

  private destroyPeer(): void {
    this.heartbeat?.stop()
    this.heartbeat = null
    this.closeConnection()
    const peer = this.peer
    this.peer = null
    if (!peer) return
    try {
      peer.destroy()
    } catch {
      // Ignore teardown errors.
    }
  }
}

export const clientService = new ClientService()
