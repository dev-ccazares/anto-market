import { create } from 'zustand'
import type {
  ConnectedClientInfo,
  HostConnectionStatus,
  KnownClient,
  StoreAvailability,
  StoreClosedReason,
  StoreIdentity,
} from '../types/identity'
import { hostService } from '../services/connection/hostService'
import { markAllSessionsOffline, listKnownClients } from '../services/storage/repositories'
import {
  getStoreIdentity,
  isStoreOpenByDefault,
  persistStoreOpen,
  refreshStoreId,
  renameChef,
  renameStore,
} from '../services/storage/identity'

interface StoreState {
  identity: StoreIdentity
  open: boolean
  closedReason: StoreClosedReason | null
  availability: StoreAvailability
  hostStatus: HostConnectionStatus
  hostDetail: string | null
  connectedClients: ConnectedClientInfo[]
  knownClients: KnownClient[]
  initialized: boolean
  initialize: () => Promise<void>
  setName: (name: string) => void
  setChefName: (chefName: string) => void
  setOpen: (open: boolean) => void
  toggleOpen: () => void
  refreshId: () => StoreIdentity
  setHostStatus: (status: HostConnectionStatus, detail?: string) => void
  setConnectedClients: (clients: ConnectedClientInfo[]) => void
  loadKnownClients: () => Promise<void>
}

function availabilityFrom(open: boolean, reason: StoreClosedReason | null): StoreAvailability {
  return {
    open,
    reason: open ? null : (reason ?? 'manual'),
    updatedAt: Date.now(),
  }
}

const initialIdentity = getStoreIdentity()
const initialOpen = isStoreOpenByDefault()

export const useStoreStore = create<StoreState>((set, get) => ({
  identity: initialIdentity,
  open: initialOpen,
  closedReason: initialOpen ? null : 'manual',
  availability: availabilityFrom(initialOpen, initialOpen ? null : 'manual'),
  hostStatus: 'idle',
  hostDetail: null,
  connectedClients: [],
  knownClients: [],
  initialized: false,
  initialize: async () => {
    const identity = getStoreIdentity()
    const open = isStoreOpenByDefault()
    set({
      identity,
      open,
      closedReason: open ? null : 'manual',
      availability: availabilityFrom(open, open ? null : 'manual'),
      initialized: true,
    })
    await get().loadKnownClients()
  },
  setName: (name) => {
    const identity = renameStore(name)
    set({ identity })
  },
  setChefName: (chefName) => {
    const identity = renameChef(chefName)
    set({ identity })
  },
  setOpen: (open) => {
    persistStoreOpen(open)
    const availability = availabilityFrom(open, open ? null : 'manual')
    set({ open, closedReason: open ? null : 'manual', availability })
    hostService.broadcastAvailability(availability)
  },
  toggleOpen: () => {
    get().setOpen(!get().open)
  },
  refreshId: () => {
    const previous = get().identity
    hostService.stop()
    void markAllSessionsOffline(previous.id)
    const identity = refreshStoreId()
    const availability = availabilityFrom(get().open, get().open ? null : 'manual')
    set({
      identity,
      availability,
      connectedClients: [],
      knownClients: [],
      hostStatus: 'idle',
      hostDetail: null,
    })
    return identity
  },
  setHostStatus: (status, detail) => set({ hostStatus: status, hostDetail: detail ?? null }),
  setConnectedClients: (clients) => set({ connectedClients: clients }),
  loadKnownClients: async () => {
    const clients = await listKnownClients(get().identity.id)
    set({ knownClients: clients })
  },
}))
