# FediTapKit

The Swift package behind FediTap's native iOS, iPadOS and macOS apps. It is the Swift port of `src/lib`: models, the pure logic, one `Backend` per network, and the stores. It has no third-party dependencies and no UI. The plan is in [`docs/plans/native-apple-apps.md`](../../../docs/plans/native-apple-apps.md).

## Run the tests

You need Swift 6.2 or later (Linux or macOS 26).

```sh
cd apps/apple/FediTapKit
swift build -Xswiftc -warnings-as-errors
swift test
```

Tests use Swift Testing and a canned-response `StubHTTPClient`. Nothing touches the network. CI runs the same commands in the `swift:6.2-noble` container (`.github/workflows/swift.yml`).

## Layout

| Folder | What is in it |
| --- | --- |
| `Core/` | Neutral models: `Account`, `Target`, `Capabilities`, `Action`, `ActionResult`, `Draft`, `PendingPost`, and the tolerant `JSON` value |
| `Backend/` | The `Backend` protocol, `AccountSession` (a token that renews) and `BackendRegistry` (ordered detection) |
| `Backends/` | One folder per network. **Nothing outside `Backends/` names a protocol**, except `Backends.standard`, which registers them in order |
| `Backends/ActivityPub/`, `Backends/Mastodon/` | The two Fediverse backends |
| `Backends/Fediverse/` | WebFinger, OAuth metadata and intents shared by those two |
| `Backends/ATProto/` | A skeleton: links, text, page discovery and capabilities. The network calls throw "Not Available Yet" (`TODO(atproto)`, see `docs/plans/atproto.md`) |
| `Networking/` | `HTTPClient`, the `URLSession` implementation and the stub used in tests |
| `Auth/` | PKCE (CryptoKit's SHA-256 on Apple platforms, a hand-written one where there is none, as on Linux), the authorization URL, callback parsing, code exchange and the presenter protocol (no implementation: that is `ASWebAuthenticationSession`, in the app) |
| `Links/`, `Text/`, `Compose/`, `Discovery/`, `Instances/`, `Accounts/` | Pure logic |
| `Problems/` | `Problem` and the `Notice` it becomes on screen |
| `Storage/` | `SecretStore`, `AccountListStore`, `OutboxStore` with in-memory versions, and `AccountStore` |

Secrets (tokens, registered clients) go in a `SecretStore` and never sync. The account list is non-secret and may sync. `PendingPost` is a post waiting to be sent; `Backend.outbox` is an author's own posts.

## JavaScript to Swift

| `src/lib` | Swift |
| --- | --- |
| `url.js` | `Links/URLs.swift` |
| `text.js` | `Text/` (`CleanText`, `PlainText`, `CountCharacters`) |
| `compose.js` | `Compose/` |
| `problem.js` | `Problems/Problem.swift`, `Problems/Notice.swift` |
| `instances.js` | `Instances/` |
| `accounts.js` | `Accounts/AccountList.swift`, `Storage/AccountStore.swift` |
| `refresh.js` | `Accounts/Profile.swift`, `AccountStore.refreshProfile` |
| `store.js` | `Storage/` (locking, `localStorage` and `StoreError` are not ported) |
| `token.js`, `signin.js` | `Auth/` |
| `http.js` | `Networking/` |
| `open.js` | `Backend/BackendRegistry.swift` (`openLink`) |
| `backend.js` | `Backend/` |
| `discovery.js` | `Backends/Fediverse/`, `Discovery/HeadTags.swift` |
| `activitypub/*` | `Backends/ActivityPub/` |
| `mastodon/*` | `Backends/Mastodon/` |
| `constants.js` | `Backends/Fediverse/FediverseConstants.swift` |

Not ported on purpose: `frame.js`, `resize.js`, `support.js` (browser concerns), `signal.js` (Swift tasks cancel), and the header colour logic (native uses monograms).
