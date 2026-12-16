import type { IncomingMessage, ServerResponse } from 'node:http'
import { BILLING_API_PATH } from '../shared/constants.ts'
import { BillingStore } from './store.ts'

interface WebRoute {
  kind: 'exact'
  path: string
  auth: 'required'
  handler: (request: IncomingMessage, response: ServerResponse) => void
}

interface HostContext {
  webServer: {
    register(route: WebRoute): () => void
  }
  effect(setup: () => () => void, label?: string): unknown
}

export const inject = ['webServer']

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  headOnly: boolean,
): void {
  const text = JSON.stringify(body)
  response.statusCode = status
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  response.setHeader('x-content-type-options', 'nosniff')
  if (headOnly) {
    response.setHeader('content-length', Buffer.byteLength(text))
    response.end()
    return
  }
  response.end(text)
}

export function apply(ctx: HostContext): void {
  const store = new BillingStore()
  const route: WebRoute = {
    kind: 'exact',
    path: BILLING_API_PATH,
    auth: 'required',
    handler: (request, response) => {
      const method = request.method ?? 'GET'
      const headOnly = method === 'HEAD'
      if (method !== 'GET' && method !== 'HEAD') {
        response.setHeader('allow', 'GET, HEAD')
        sendJson(response, 405, { error: 'method not allowed' }, false)
        return
      }
      try {
        const url = new URL(request.url ?? BILLING_API_PATH, 'http://localhost')
        const manual = url.searchParams.get('refresh') === '1'
        store.requestRefresh(
          manual
            ? { force: true, manual: true }
            : {},
        )
        sendJson(response, 200, store.getDto(), headOnly)
      } catch (error) {
        sendJson(
          response,
          500,
          { error: error instanceof Error ? error.message : 'pricing unavailable' },
          headOnly,
        )
      }
    },
  }

  ctx.effect(() => {
    const disposeRoute = ctx.webServer.register(route)
    return () => {
      store.dispose()
      disposeRoute()
    }
  }, 'deepseek-billing: pricing route')
}
