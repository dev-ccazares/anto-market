export type StoreId = string

export interface StoreIdentity {
  id: StoreId
  name: string
  chefName: string
  createdAt: number
}

export interface ClientIdentity {
  id: string
  /** Secret credential used to resume a session with the store. */
  token: string
  createdAt: number
}

export interface ClientBinding {
  storeId: StoreId
  storeName: string
  name: string
  table: number
  sessionId: string | null
  joinedAt: number
  /** Style chosen by the store, so words like "Nuestro/Nuestra" match it. */
  storeTheme?: 'girl' | 'boy'
}

export type StoreClosedReason =
  | 'manual'
  | 'offline'
  | 'heartbeat_timeout'
  | 'disconnected'
  | 'host_offline'
  | 'unknown'

export interface StoreAvailability {
  open: boolean
  reason: StoreClosedReason | null
  updatedAt: number
}

export interface SessionRecord {
  /** `${storeId}:${clientId}` */
  key: string
  /** Independent public session identifier. */
  id: string
  storeId: StoreId
  clientId: string
  token: string
  name: string
  table: number
  online: boolean
  createdAt: number
  lastSeen: number
}

export interface KnownClient {
  /** `${storeId}:${clientId}` */
  key: string
  storeId: StoreId
  clientId: string
  name: string
  table: number
  createdAt: number
  lastSeen: number
}

export type HostConnectionStatus = 'idle' | 'connecting' | 'online' | 'offline' | 'error'

export type ClientConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'offline'
  | 'rejected'
  | 'error'

export interface ConnectedClientInfo {
  connectionId: string
  clientId: string
  sessionId: string
  name: string
  table: number
  connectedAt: number
}
