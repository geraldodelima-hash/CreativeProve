// Test stub for std/http `serve`: captures the handler instead of opening a port.
export function serve(handler: (req: Request) => Response | Promise<Response>) {
  (globalThis as any).__handler = handler;
}
