# Release preparation review

## Privacy and accessibility

Client signals are opt-in and limited to version, kind, timestamp, detail code
and optional page identifier. Applications must avoid sensitive values and
set retention and access policies. The library installs no UI, keyboard hooks,
or browser controls. CLI diagnostics use text and exit codes without relying
on color. Host applications remain responsible for accessible integration.

## Failure behavior

Invalid configuration and unsupported syntax fail explicitly. Translation
never executes generated source. The receiver rejects malformed requests and
fails closed on authentication or limiter errors. Store timeouts, persistence,
CSRF protection and deployment-specific security reviews belong to the host.

## Dependencies and verification

The package has no runtime npm dependencies. The optional Redis adapter takes
an application-supplied evaluator; the host supplies its Redis client.
CI tests use a Redis service and native compilers. Run npm test with
NEUTRON_PATH and REDIS_TEST_PORT configured for full integration coverage.
Release approval still requires a green CI run and review of the deployment.
