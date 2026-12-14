import type { Context } from '@deepseek-ai/cordis'

/** Run the same owner, guest and origin checks against both generations of Connection. */
export function createHostConnection(sdk: NodeRequire, ctx: Context, isAuthenticated: () => boolean) {
  const { ConnectionAuthentication, HostConnectionService } = sdk('@deepseek-ai/dsh-client-connection')
  if (!ConnectionAuthentication) {
    return new HostConnectionService(ctx, [], { isAuthenticated, authenticateApi: () => undefined })
  }
  // Since Harness 0.3 Connection reads the authentication registry on construction.
  const authentication = new ConnectionAuthentication(ctx)
  const connection = new HostConnectionService(ctx, [])
  authentication.register({ authenticate: () => isAuthenticated() ? connection.browserPeer : undefined })
  return connection
}
