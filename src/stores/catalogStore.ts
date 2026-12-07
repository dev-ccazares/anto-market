import { create } from 'zustand'
import type { Product } from '../types/catalog'
import { hostService } from '../services/connection/hostService'
import {
  listProducts,
  resetProductMenu,
  setProductAvailable,
  updateProductPrice,
} from '../services/storage/repositories'

interface CatalogState {
  products: Product[]
  loaded: boolean
  load: () => Promise<void>
  reload: () => Promise<void>
  updatePrice: (productId: string, price: number) => Promise<void>
  toggleAvailable: (productId: string) => Promise<void>
  resetMenu: () => Promise<void>
  getProduct: (productId: string) => Product | undefined
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  products: [],
  loaded: false,
  load: async () => {
    if (get().loaded) return
    const products = await listProducts()
    set({ products, loaded: true })
  },
  reload: async () => {
    const products = await listProducts()
    set({ products, loaded: true })
  },
  updatePrice: async (productId, price) => {
    const updated = await updateProductPrice(productId, price)
    if (!updated) return
    const products = get().products.map((product) =>
      product.id === productId ? updated : product,
    )
    set({ products })
    hostService.broadcastMenu(products)
  },
  toggleAvailable: async (productId) => {
    const product = get().products.find((item) => item.id === productId)
    if (!product) return
    const updated = await setProductAvailable(productId, !product.available)
    if (!updated) return
    const products = get().products.map((item) =>
      item.id === productId ? updated : item,
    )
    set({ products })
    hostService.broadcastMenu(products)
  },
  resetMenu: async () => {
    const products = await resetProductMenu()
    set({ products, loaded: true })
    hostService.broadcastMenu(products)
  },
  getProduct: (productId) => get().products.find((product) => product.id === productId),
}))
