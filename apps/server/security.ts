import helmet from "helmet";
import type { Express } from "express";
import mongoose from "mongoose";

// Validate the same normalized options the driver will use, including SRV defaults.
export function databaseUri(uri: string, production: boolean) {
  if (!production) return uri;
  try {
    const opts = new mongoose.mongo.MongoClient(uri).options;
    const local = !opts.srvHost && opts.hosts.length > 0 &&
      opts.hosts.every(({host}) => host === "127.0.0.1" || host === "::1");
    if (!opts.credentials?.username || !opts.credentials.password ||
        (!local && !opts.tls) || opts.tlsInsecure || opts.tlsAllowInvalidCertificates ||
        opts.checkServerIdentity || opts.rejectUnauthorized === false)
      throw Error();
    return uri;
  } catch {
    throw Error("Production MongoDB requires authentication and verified TLS for remote connections.");
  }
}

export function securityHeaders(app: Express, apiOrigin?: string) {
  const directives = {
    "base-uri": ["'none'"],
    "object-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "media-src": ["'self'", "https:"],
    "connect-src": ["'self'", ...(apiOrigin ? [apiOrigin, apiOrigin.replace(/^http/, "ws")] : [])],
  };
  app.use(helmet({
    frameguard: { action: "deny" },
    contentSecurityPolicy: { directives },
  }));
  // Only the invitation scanner needs WebAssembly. Retain the API connection policy.
  app.get(/^\/classes\/?$/, helmet.contentSecurityPolicy({
    directives: { ...directives, "script-src": ["'self'", "'wasm-unsafe-eval'"] },
  }));
}
