import Foundation
import Testing

@testable import FediTapKit

/// An account of each kind, as the tests share them.
enum Fixture {
    static let home = "https://home.example"
    static let actorID = "https://home.example/users/me"

    static func activityPubAccount(token: String = "test-token") -> Account {
        Account(
            id: actorID,
            backend: ActivityPubBackend.identifier,
            handle: "me@home.example",
            home: URL(string: home),
            tokenEndpoint: URL(string: "\(home)/token"),
            clientID: "https://feditap.example/native-client.json",
            details: [
                "proxy": "\(home)/proxy", "outbox": "\(home)/outbox",
                "followers": "\(home)/users/me/followers",
            ]
        )
    }

    static func mastodonAccount() -> Account {
        Account(
            id: actorID,
            backend: MastodonBackend.identifier,
            handle: "me@home.example",
            home: URL(string: home),
            tokenEndpoint: URL(string: "\(home)/oauth/token"),
            clientID: "client-1"
        )
    }
}

func session(
    _ account: Account,
    token: String = "t1",
    renewal: @escaping @Sendable () async throws -> Credentials = { Credentials(token: "t2") }
) -> AccountSession {
    AccountSession(account: account, credentials: Credentials(token: token), renewal: renewal)
}

func url(_ text: String) -> URL {
    // Tests use fixed, valid addresses.
    URL(string: text) ?? URL(fileURLWithPath: "/invalid")
}

/// A registry with the standard backends on a stub network.
func registry(_ stub: StubHTTPClient, secrets: any SecretStore = InMemorySecretStore()) -> BackendRegistry {
    Backends.standard(http: stub, secrets: secrets)
}

/// Runs `body` and returns the `Problem` it throws, failing the test when it throws nothing else.
func problem(_ body: () async throws -> some Any, sourceLocation: SourceLocation = #_sourceLocation) async -> Problem? {
    do {
        _ = try await body()
        Issue.record("Expected a Problem, but nothing was thrown.", sourceLocation: sourceLocation)
    } catch let problem as Problem {
        return problem
    } catch {
        Issue.record("Expected a Problem, got \(error).", sourceLocation: sourceLocation)
    }
    return nil
}
