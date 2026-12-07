// Stream fürs Heimnetz gegen einen echten HTTP-Server auf 127.0.0.1: wer den Strom bekommt.
import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// remoteHttp loggt über log.ts -> zieht `electron` (app.getPath) herein
vi.mock('electron', () => ({ app: { getPath: () => '/tmp', isPackaged: false } }))

const { streamHandler } = await import('./streamHttp')

let server: Server
let port = 0
let empfaenger = 0

beforeAll(async () => {
  server = createServer(
    streamHandler('[test]', (_req, res) => {
      empfaenger++
      res.end('ts')
    })
  )
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  port = (server.address() as AddressInfo).port
})
afterAll(() => new Promise<void>((r) => server.close(() => r())))

function hole(headers: Record<string, string> = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: '/live.ts', headers }, (res) => {
      res.resume()
      res.on('end', () => resolve(res.statusCode ?? 0))
    })
    req.on('error', reject)
    req.end()
  })
}

describe('streamHandler', () => {
  it('VLC (ohne Origin und Sec-Fetch-Site) bekommt den Strom', async () => {
    const vorher = empfaenger
    expect(await hole()).toBe(200)
    expect(empfaenger).toBe(vorher + 1)
  })

  it('weist eine fremde Website per Origin ab', async () => {
    const vorher = empfaenger
    expect(await hole({ Origin: 'http://boese.example' })).toBe(403)
    expect(empfaenger).toBe(vorher)
  })

  it('weist Sec-Fetch-Site: cross-site ab (eingebettetes <video> ohne Origin)', async () => {
    const vorher = empfaenger
    expect(await hole({ 'Sec-Fetch-Site': 'cross-site' })).toBe(403)
    expect(empfaenger).toBe(vorher)
  })

  it('schickt kein Access-Control-Allow-Origin mehr', async () => {
    const kopf = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path: '/live.ts', method: 'HEAD' }, (res) => {
        res.resume()
        resolve(res.headers)
      })
      req.on('error', reject)
      req.end()
    })
    expect(kopf['access-control-allow-origin']).toBeUndefined()
    expect(kopf['content-type']).toBe('video/mp2t')
  })
})
