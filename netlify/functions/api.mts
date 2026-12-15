import { IncomingMessage, ServerResponse } from 'node:http';
import { PassThrough } from 'node:stream';
import { createApiApp } from '../../server/createApiApp.ts';

const app = createApiApp();

export const config = {
  path: '/api/*',
};

function buildResponseHeaders(serverRes: ServerResponse): Headers {
  const headers = new Headers();
  const rawHeaders = serverRes.getHeaders();
  for (const [key, value] of Object.entries(rawHeaders)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, String(item));
      }
    } else {
      headers.set(key, String(value));
    }
  }
  return headers;
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);

  let bodyBuffer = Buffer.alloc(0);
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== null) {
    const arrBuf = await req.arrayBuffer();
    bodyBuffer = Buffer.from(arrBuf);
  }

  const fakeSocket = new PassThrough() as PassThrough & {
    remoteAddress?: string;
    encrypted?: boolean;
    writableFinished?: boolean;
  };
  fakeSocket.remoteAddress =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1';
  fakeSocket.encrypted = url.protocol === 'https:';

  const incoming = new IncomingMessage(fakeSocket as never);
  incoming.method = req.method;
  incoming.url = url.pathname + url.search;

  const incomingHeaders: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    incomingHeaders[key.toLowerCase()] = value;
  });
  if (bodyBuffer.length > 0) {
    incomingHeaders['content-length'] = String(bodyBuffer.length);
  }
  incoming.headers = incomingHeaders;
  incoming.rawHeaders = Object.entries(incomingHeaders).flat();

  if (bodyBuffer.length > 0) {
    incoming.push(bodyBuffer);
  }
  incoming.push(null);

  return new Promise<Response>((resolve, reject) => {
    const serverRes = new ServerResponse(incoming);
    let settled = false;
    let streamController: ReadableStreamDefaultController<Uint8Array> | null =
      null;
    const bufferedChunks: Uint8Array[] = [];
    let ended = false;

    const toBytes = (
      chunk: unknown,
      encoding?: BufferEncoding
    ): Uint8Array | null => {
      if (chunk === undefined || chunk === null) return null;
      if (chunk instanceof Uint8Array) return chunk;
      if (typeof chunk === 'string') {
        return Buffer.from(chunk, encoding || 'utf8');
      }
      return Buffer.from(String(chunk));
    };

    const resolveWithStream = () => {
      if (settled) return;
      settled = true;

      const status = serverRes.statusCode || 200;
      const headers = buildResponseHeaders(serverRes);

      if (ended && bufferedChunks.length <= 1) {
        const singleBody =
          bufferedChunks.length === 1
            ? new Uint8Array(bufferedChunks[0])
            : null;
        resolve(
          new Response(singleBody, {
            status,
            headers,
          })
        );
        return;
      }

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          streamController = controller;
          for (const chunk of bufferedChunks) {
            controller.enqueue(chunk);
          }
          bufferedChunks.length = 0;
          if (ended) {
            controller.close();
          }
        },
      });

      resolve(
        new Response(stream, {
          status,
          headers,
        })
      );
    };

    serverRes.writeHead = ((
      statusCode: number,
      reasonOrHeaders?: string | Record<string, unknown>,
      maybeHeaders?: Record<string, unknown>
    ) => {
      serverRes.statusCode = statusCode;
      const headersObj =
        typeof reasonOrHeaders === 'object' && reasonOrHeaders !== null
          ? reasonOrHeaders
          : maybeHeaders;
      if (headersObj) {
        for (const [k, v] of Object.entries(headersObj)) {
          if (v !== undefined) {
            serverRes.setHeader(k, v as string | string[]);
          }
        }
      }
      return serverRes;
    }) as ServerResponse['writeHead'];

    serverRes.flushHeaders = () => {
      resolveWithStream();
    };

    serverRes.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      const encoding =
        typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const callback =
        typeof encodingOrCb === 'function' ? encodingOrCb : cb;

      const bytes = toBytes(chunk, encoding);
      if (bytes && bytes.length > 0) {
        if (streamController) {
          streamController.enqueue(bytes);
        } else {
          bufferedChunks.push(bytes);
        }
      }
      if (!settled) {
        resolveWithStream();
      }
      callback?.();
      return true;
    }) as ServerResponse['write'];

    serverRes.end = ((
      chunkOrCb?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      const hasChunk =
        chunkOrCb !== undefined && typeof chunkOrCb !== 'function';
      const encoding =
        typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const callback =
        typeof chunkOrCb === 'function'
          ? (chunkOrCb as () => void)
          : typeof encodingOrCb === 'function'
            ? encodingOrCb
            : cb;

      if (hasChunk) {
        const bytes = toBytes(chunkOrCb, encoding);
        if (bytes && bytes.length > 0) {
          if (streamController) {
            streamController.enqueue(bytes);
          } else {
            bufferedChunks.push(bytes);
          }
        }
      }

      ended = true;
      if (!settled) {
        resolveWithStream();
      } else if (streamController) {
        try {
          streamController.close();
        } catch {
          // stream already closed
        }
      }

      serverRes.emit('finish');
      callback?.();
      return serverRes;
    }) as ServerResponse['end'];

    serverRes.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      } else if (streamController) {
        streamController.error(err);
      }
    });

    const expressHandler = app as unknown as (
      req: IncomingMessage,
      res: ServerResponse,
      next: (err?: unknown) => void
    ) => void;

    expressHandler(incoming, serverRes, (err?: unknown) => {
      if (err && !settled) {
        settled = true;
        reject(err);
      } else if (!settled && !ended) {
        serverRes.statusCode = 404;
        serverRes.setHeader('Content-Type', 'application/json');
        serverRes.end(JSON.stringify({ error: 'API endpoint not found.' }));
      }
    });
  });
}
