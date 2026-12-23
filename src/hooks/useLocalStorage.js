import { useEffect, useState } from 'react'

// Custom Hook: useState jaisa hi hai, bas data localStorage me bhi save hota hai
export default function useLocalStorage(key, initialValue) {
  // Sirf pehli baar: saved data ho to wahi lo, warna initialValue
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved !== null ? JSON.parse(saved) : initialValue
    } catch {
      return initialValue
    }
  })

  // Jab bhi value badle, localStorage me save karo
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // storage band ya full ho to app chalta rahe
    }
  }, [key, value])

  return [value, setValue]
}
