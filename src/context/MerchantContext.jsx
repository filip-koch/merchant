import { useState, useEffect, useCallback } from 'react'
import { MerchantContext } from './MerchantContextObject.js'
import {
  loadMerchantData,
  initializeMerchantInstance,
  saveMerchantSettings,
  saveMerchantProduct,
  deleteMerchantProduct,
  addMerchantEvent,
  updateMerchantEvent,
  deleteMerchantEvent,
  addMerchantEventExpense,
  deleteMerchantEventExpense,
  addMerchantSale,
  deleteMerchantSale,
  clearMerchantStatistics,
  exportMerchantBackup,
  importMerchantBackup,
  deleteMerchantInstance,
} from '../services/storage/merchantStorage.js'
import {
  checkStorageStatus,
  requestStoragePersistence,
} from '../services/storage/indexedDbAdapter.js'

export function MerchantProvider({ children }) {
  const [instance, setInstance] = useState(null)
  const [settings, setSettings] = useState({
    businessName: 'Pokladna',
    accountNumber: '',
    bankId: '',
    logo: '',
    currency: 'CZK',
    language: 'cs',
  })
  const [products, setProducts] = useState([])
  const [events, setEvents] = useState([])
  const [sales, setSales] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [storageStatus, setStorageStatus] = useState({
    isPersisted: false,
    quota: 0,
    usage: 0,
  })

  // Load initial merchant data on mount
  useEffect(() => {
    let isMounted = true

    async function init() {
      try {
        const data = await loadMerchantData()
        if (isMounted) {
          setInstance(data.instance)
          setSettings(data.settings)
          setProducts(data.products)
          setEvents(data.events || [])
          setSales(data.sales || [])
          setStorageStatus(data.storageStatus)
        }
      } catch (err) {
        console.error('Chyba při načítání dat pokladny:', err)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    init()

    return () => {
      isMounted = false
    }
  }, [])

  const refreshStorageStatus = useCallback(async () => {
    const status = await checkStorageStatus()
    setStorageStatus(status)
    return status
  }, [])

  const requestPersistence = useCallback(async () => {
    const granted = await requestStoragePersistence()
    const status = await checkStorageStatus()
    setStorageStatus(status)
    return granted
  }, [])

  const updateSettings = useCallback(async (newSettings) => {
    const { settings: savedSettings, instance: savedInstance } =
      await saveMerchantSettings(newSettings)
    setSettings(savedSettings)
    if (savedInstance) {
      setInstance(savedInstance)
    }
    return savedSettings
  }, [])

  const addProduct = useCallback(async (rawProduct) => {
    const newProduct = {
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: rawProduct.name.trim(),
      price: Number(rawProduct.price),
      script: rawProduct.script ? rawProduct.script.trim() : '',
      createdAt: Date.now(),
    }
    const saved = await saveMerchantProduct(newProduct)
    setProducts(saved)
    return saved.find((p) => p.id === newProduct.id) || newProduct
  }, [])

  const updateProduct = useCallback(
    async (id, updates) => {
      const existing = products.find((p) => p.id === id)
      const nextProduct = existing
        ? { ...existing, ...updates, id }
        : { ...updates, id }
      const saved = await saveMerchantProduct(nextProduct)
      setProducts(saved)
      return saved
    },
    [products]
  )

  const deleteProduct = useCallback(async (id) => {
    const saved = await deleteMerchantProduct(id)
    setProducts(saved)
    return saved
  }, [])

  const addEvent = useCallback(async (rawEvent) => {
    const { newEvent, allEvents } = await addMerchantEvent(rawEvent)
    setEvents(allEvents)
    return newEvent
  }, [])

  const updateEvent = useCallback(async (id, updates) => {
    const { updatedEvent, allEvents } = await updateMerchantEvent(id, updates)
    setEvents(allEvents)
    return updatedEvent
  }, [])

  const deleteEvent = useCallback(async (id) => {
    const updated = await deleteMerchantEvent(id)
    setEvents(updated)
    return updated
  }, [])

  const addEventExpense = useCallback(async (eventId, rawExpense) => {
    const { newExpense, updatedEvent, allEvents } =
      await addMerchantEventExpense(eventId, rawExpense)
    setEvents(allEvents)
    return { newExpense, updatedEvent }
  }, [])

  const deleteEventExpense = useCallback(async (eventId, expenseId) => {
    const { updatedEvent, allEvents } = await deleteMerchantEventExpense(
      eventId,
      expenseId
    )
    setEvents(allEvents)
    return { updatedEvent }
  }, [])

  const recordSale = useCallback(async (rawSale) => {
    const { newSale, allSales } = await addMerchantSale(rawSale)
    setSales(allSales)
    return newSale
  }, [])

  const deleteSale = useCallback(async (saleId) => {
    const nextSales = await deleteMerchantSale(saleId)
    setSales(nextSales)
    return nextSales
  }, [])

  const clearStatistics = useCallback(async () => {
    await clearMerchantStatistics()
    setEvents([])
    setSales([])
  }, [])

  const initializeInstance = useCallback(async (initParams) => {
    setIsLoading(true)
    try {
      const res = await initializeMerchantInstance(initParams)
      setInstance(res.instance)
      setSettings(res.settings)
      setProducts(res.products)
      setEvents(res.events || [])
      setSales(res.sales || [])
      const status = await checkStorageStatus()
      setStorageStatus(status)
      return res
    } finally {
      setIsLoading(false)
    }
  }, [])

  const importInstance = useCallback(async (backupPayload) => {
    setIsLoading(true)
    try {
      const res = await importMerchantBackup(backupPayload)
      setInstance(res.instance)
      setSettings(res.settings)
      setProducts(res.products)
      setEvents(res.events || [])
      setSales(res.sales || [])
      const status = await checkStorageStatus()
      setStorageStatus(status)
      return res
    } finally {
      setIsLoading(false)
    }
  }, [])

  const exportInstance = useCallback(async (options = {}) => {
    return exportMerchantBackup(options)
  }, [])

  const deleteInstance = useCallback(async () => {
    setIsLoading(true)
    try {
      await deleteMerchantInstance()
      setInstance(null)
      setSettings({
        businessName: 'Pokladna',
        accountNumber: '',
        bankId: '',
        logo: '',
        currency: 'CZK',
        language: 'cs',
      })
      setProducts([])
      setEvents([])
      setSales([])
      const status = await checkStorageStatus()
      setStorageStatus(status)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const value = {
    instance,
    settings,
    products,
    events,
    sales,
    isLoading,
    storageStatus,
    refreshStorageStatus,
    requestPersistence,
    updateSettings,
    addProduct,
    updateProduct,
    deleteProduct,
    addEvent,
    updateEvent,
    deleteEvent,
    addEventExpense,
    deleteEventExpense,
    recordSale,
    deleteSale,
    clearStatistics,
    initializeInstance,
    importInstance,
    exportInstance,
    deleteInstance,
  }

  return (
    <MerchantContext.Provider value={value}>
      {children}
    </MerchantContext.Provider>
  )
}
