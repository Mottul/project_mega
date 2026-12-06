import { lazy } from 'react'
import { ScanEye } from 'lucide-react'
import type { ToolModule } from '../types'

export const viewingDistanceTool: ToolModule = {
  id: 'viewing-distance',
  name: 'Betrachtungsabstand & Schrift',
  description: 'Pixel sichtbar ab, Schriftgröße für die Wand',
  icon: ScanEye,
  category: 'visual',
  keywords: [
    'betrachtungsabstand',
    'sehabstand',
    'abstand',
    'viewing distance',
    'pixelpitch',
    'pitch',
    'pixelabstand',
    'raster',
    'pixel',
    'led',
    'ledwall',
    'wand',
    'leinwand',
    'beamer',
    'schrift',
    'schriftgröße',
    'schriftgroesse',
    'lesbarkeit',
    'lesbar',
    'versalhöhe',
    'versalhoehe',
    'buchstaben',
    'font',
    'powerpoint',
    'folie',
    'punkt',
    'pt',
    'letzte reihe'
  ],
  component: lazy(() => import('./ViewingDistance').then((m) => ({ default: m.ViewingDistance })))
}
