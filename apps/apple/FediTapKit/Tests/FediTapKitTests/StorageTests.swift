import Foundation
import Testing

@testable import FediTapKit

@Suite("Account store")
struct StorageTests {
    let secrets = InMemorySecretStore()
    let list = InMemoryAccountListStore()
    let outbox = InMemoryOutboxStore()
    let stub = StubHTTPClient()

    func store() -> AccountStore {
        AccountStore(list: list, secrets: secrets, outbox: outbox, registry: registry(stub, secrets: secrets))
    }

    func signedIn(_ account: Account, token: String = "a") -> SignedIn {
        SignedIn(account: account, credentials: Credentials(token: token))
    }

    @Test func addSelectRemove() async throws {
        let store = store()
        var second = Fixture.mastodonAccount()
        second.id = "https://other.example/users/me"
        try await store.add(signedIn(Fixture.mastodonAccount()))
        try await store.add(signedIn(second))
        #expect(try await store.accounts().currentID == second.id)
        try await store.select(Fixture.actorID)
        #expect(try await store.accounts().currentID == Fixture.actorID)
        try await store.remove(Fixture.actorID)
        #expect(try await store.account(Fixture.actorID) == nil)
        #expect(await secrets.credentials(for: Fixture.actorID) == nil)
    }

    @Test func signingInAgainClearsNeedsReauth() async throws {
        let store = store()
        var stale = Fixture.mastodonAccount()
        stale.needsReauth = true
        try await store.add(signedIn(stale))
        try await store.add(signedIn(Fixture.mastodonAccount(), token: "b"))
        #expect(try await store.account(Fixture.actorID)?.needsReauth == false)
        #expect(await secrets.credentials(for: Fixture.actorID)?.token == "b")
    }

    @Test func removingTheLastAccountOnAServerForgetsItsClient() async throws {
        let store = store()
        await secrets.setClient(ClientRegistration(clientID: "c", clientSecret: "s", redirectURI: "r://cb", scope: "read"), for: Fixture.home)
        try await store.add(signedIn(Fixture.mastodonAccount()))
        try await store.remove(Fixture.actorID)
        #expect(await secrets.client(for: Fixture.home) == nil)
    }

    @Test func pendingPostsAreKeptAndDiscarded() async throws {
        let store = store()
        let post = PendingPost(accountID: Fixture.actorID, draft: Draft(text: "Later"))
        try await store.keep(post)
        #expect(try await store.pendingPosts().count == 1)
        try await store.discard(post.id)
        #expect(try await store.pendingPosts().isEmpty)
    }
}
