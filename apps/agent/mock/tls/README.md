# Throwaway TLS cert

`cert.pem` and `key.pem` are a self-signed certificate for `127.0.0.1`, used only by the mock LCU (`mock/server.ts`) so tests and local runs need no openssl.

The private key is committed on purpose and protects nothing: the mock only listens on loopback, and the agent skips certificate verification for loopback anyway. Never reuse this key for anything real.
