import type { Product } from '../types/catalog'

export const CUPCAKE_COLORS = {
  chocolate: '#85503c',
  fresa: '#f48eaa',
  vainilla: '#f6d37b',
} as const

export const DEFAULT_STORE_NAME = 'Anto Market'
export const DEFAULT_CHEF_NAME = 'Anto'

/** Menu preserved from the original Anto Market reference. */
export const SEED_PRODUCTS: Product[] = [
  {
    id: 'cupcake-chocolate',
    name: 'Cupcake de chocolate',
    plural: 'cupcakes de chocolate',
    price: 2,
    art: { kind: 'icon', name: 'cupcake', color: CUPCAKE_COLORS.chocolate },
    available: true,
    position: 0,
  },
  {
    id: 'cupcake-fresa',
    name: 'Cupcake de fresa',
    plural: 'cupcakes de fresa',
    price: 2,
    art: { kind: 'icon', name: 'cupcake', color: CUPCAKE_COLORS.fresa },
    available: true,
    position: 1,
  },
  {
    id: 'cupcake-vainilla',
    name: 'Cupcake de vainilla',
    plural: 'cupcakes de vainilla',
    price: 2,
    art: { kind: 'icon', name: 'cupcake', color: CUPCAKE_COLORS.vainilla },
    available: true,
    position: 2,
  },
  {
    id: 'galletas',
    name: 'Galletas con chispas',
    plural: 'galletas con chispas de chocolate',
    price: 1,
    art: { kind: 'icon', name: 'cookie' },
    available: true,
    position: 3,
  },
  {
    id: 'pastel',
    name: 'Pastel',
    plural: 'porciones de pastel',
    price: 3,
    art: { kind: 'icon', name: 'cake' },
    available: true,
    position: 4,
  },
  {
    id: 'huevos',
    name: 'Huevos',
    plural: 'huevos',
    price: 1,
    art: { kind: 'icon', name: 'eggs' },
    available: true,
    position: 5,
  },
  {
    id: 'jugo-naranja',
    name: 'Jugo de naranja',
    plural: 'jugos de naranja',
    price: 2,
    art: { kind: 'icon', name: 'orange-juice' },
    available: true,
    position: 6,
  },
  {
    id: 'arroz-huevo',
    name: 'Arroz con huevo',
    plural: 'platos de arroz con huevo',
    price: 3,
    art: { kind: 'icon', name: 'rice-egg' },
    available: true,
    position: 7,
  },
  {
    id: 'helado',
    name: 'Helado',
    plural: 'helados',
    price: 2,
    art: { kind: 'icon', name: 'ice-cream' },
    available: true,
    position: 8,
  },
  {
    id: 'pizza',
    name: 'Pizza',
    plural: 'pizzas',
    price: 3,
    art: { kind: 'icon', name: 'pizza' },
    available: true,
    position: 9,
  },
  {
    id: 'sanduche',
    name: 'Sanduche',
    plural: 'sánduches',
    price: 2,
    art: { kind: 'icon', name: 'sandwich' },
    available: true,
    position: 10,
  },
  {
    id: 'leche',
    name: 'Leche',
    plural: 'vasos de leche',
    price: 1,
    art: { kind: 'icon', name: 'milk' },
    available: true,
    position: 11,
  },
]

export function cloneSeedProducts(): Product[] {
  return SEED_PRODUCTS.map((product) => ({ ...product, art: { ...product.art } }))
}
