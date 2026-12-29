'use client'

import { useEffect } from 'react'
import { events } from '@/lib/analytics'
import { contarEnHilo } from '@/lib/contar-ficha'

export default function PropertyViewTracker({ propertyId, title, price }: {
  propertyId: number
  title: string
  price: string
}) {
  useEffect(() => {
    events.viewProperty(propertyId, title, price)
    contarEnHilo(propertyId, 'ficha')
  }, [propertyId, title, price])

  return null
}
