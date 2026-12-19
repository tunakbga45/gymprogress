import { useState } from 'react'
import { parseNumber } from '../lib/format'

interface Props {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
  label: string
  step?: string
}

/**
 * Ondalık sayı girişi. Yazılan metni kendi tutar, böylece "82," gibi yarım
 * değerler silinmez; geçerli her değeri sayı olarak yukarı iletir.
 */
export function NumberInput({ value, onChange, placeholder, label, step = 'any' }: Props) {
  const [text, setText] = useState(value == null ? '' : String(value))
  const [lastValue, setLastValue] = useState(value)

  // Değer dışarıdan değiştiyse (ör. geçen seferki değerle dolduruldu) metni eşitle.
  if (value !== lastValue) {
    setLastValue(value)
    if (parseNumber(text) !== value) setText(value == null ? '' : String(value))
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      step={step}
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseNumber(e.target.value))
      }}
    />
  )
}
