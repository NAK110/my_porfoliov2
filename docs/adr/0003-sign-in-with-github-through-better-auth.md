# Sign in with GitHub through Better Auth, without auth tables

The Owner signs in with GitHub, and only the Owner's GitHub account ID is accepted. Better Auth runs in stateless mode, so sessions live in signed cookies and the database has no auth tables. `openid-client` with `jose` was rejected because it means writing the sign-in, session and cookie code by hand. As a result, one session cannot be revoked on its own.
