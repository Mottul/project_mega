import { lazy } from 'react'
import { Spline } from 'lucide-react'
import type { ToolModule } from '../types'

export const curvingCalcTool: ToolModule = {
  id: 'curving-calc',
  name: 'Curving-Rechner',
  description: 'LED-Bogen und Vollkreis fürs uS2+',
  icon: Spline,
  category: 'visual',
  keywords: [
    'curving',
    'curve',
    'kurve',
    'bogen',
    'kreissegment',
    'segment',
    'vollkreis',
    'kreis',
    'radius',
    'sehne',
    'stichhöhe',
    'stichhoehe',
    'bogenlänge',
    'bogenlaenge',
    'winkel',
    'led',
    'ledwall',
    'wand',
    'us2',
    'draufsicht'
  ],
  component: lazy(() => import('./CurvingCalc').then((m) => ({ default: m.CurvingCalc })))
}
