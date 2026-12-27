import { brand } from '@vizora/shared'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(<h1>{brand.name}</h1>)
