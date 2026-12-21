import Foundation
import Testing

@testable import FediTapKit

// Ported from `src/lib/refresh.test.js` and the locking in `store.js`, against the in-memory stores.

/// A secret store that waits before it answers, so that two callers are in the store at the same time.
private actor SlowSecrets: SecretStore {
    private let inner = InMemorySecretStore()
    func credentials(for accountID: String) async throws -> Credentials? {
        try await Task.sleep(for: .milliseconds(20))
        return await inner.credentials(for: accountID)
    }
    func setCredentials(_ credentials: Credentials, for accountID: String) async { await inner.setCredentials(credentials, for: accountID) }
    func removeCredentials(for accountID: String) async { await inner.removeCredentials(for: accountID) }
    func client(for origin: String) async throws -> ClientRegistration? {
        try await Task.sleep(for: .milliseconds(20))
        return await inner.client(for: origin)
    }
    func setClient(_ client: ClientRegistration, for origin: String) async { await inner.setClient(client, for: origin) }
    func removeClient(for origin: String) async { await inner.removeClient(for: origin) }
}

private let now = Date(timeIntervalSince1970: 1_800_000_000)
private let photo = "https://home.example/photo.png"

private func renewable(_ token: String = "old", expiring: Bool = true) -> Credentials {
    Credentials(token: token, refreshToken: "ref1", expires: now.addingTimeInterval(expiring ? -10 : 3600))
}

@Suite("Token renewal")
struct TokenRenewalTests {
    let stub = StubHTTPClient()
    let list = InMemoryAccountListStore()
    let outbox = InMemoryOutboxStore()
    let renewals = Counter()

    func store(secrets: any SecretStore) -> AccountStore {
        AccountStore(list: list, secrets: secrets, outbox: outbox, registry: registry(stub, secrets: secrets), clock: { now })
    }

    func serveRenewals() async {
        let renewals = renewals
        await stub.route("POST https://home.example/token") { _ in
            await renewals.bump()
            // Long enough for the other caller to arrive while this one is still running.
            try await Task.sleep(for: .milliseconds(50))
            return .json(["access_token": "new", "refresh_token": "ref2", "expires_in": 4_000_000_000])
        }
    }

    func signIn(_ store: AccountStore, secrets: any SecretStore, credentials: Credentials) async throws {
        try await store.add(SignedIn(account: Fixture.activityPubAccount(), credentials: credentials))
        _ = secrets
    }

    @Test func twoConcurrentCallsWithAnExpiredTokenCauseOneRenewal() async throws {
        let secrets = SlowSecrets()
        let store = store(secrets: secrets)
        await serveRenewals()
        try await signIn(store, secrets: secrets, credentials: renewable())
        async let first = store.withAccount(Fixture.actorID) { session in await session.token }
        async let second = store.withAccount(Fixture.actorID) { session in await session.token }
        let tokens = try await [first, second]
        #expect(tokens == ["new", "new"])
        #expect(await renewals.value == 1)
        #expect(try await secrets.credentials(for: Fixture.actorID)?.refreshToken == "ref2")
    }

    @Test func twoSessionsRenewingAfterA401CauseOneRenewal() async throws {
        let secrets = InMemorySecretStore()
        let store = store(secrets: secrets)
        await serveRenewals()
        try await signIn(store, secrets: secrets, credentials: renewable(expiring: false))
        let tokens: [String] = try await store.withAccount(Fixture.actorID) { session in
            async let a: String = { try await session.renew(); return await session.token }()
            async let b: String = { try await session.renew(); return await session.token }()
            return try await [a, b]
        }
        #expect(tokens == ["new", "new"])
        #expect(await renewals.value == 1)
    }

    @Test func renewsAgainOnALaterCall() async throws {
        let secrets = InMemorySecretStore()
        let store = store(secrets: secrets)
        await serveRenewals()
        try await signIn(store, secrets: secrets, credentials: renewable(expiring: false))
        for _ in 0..<2 {
            try await store.withAccount(Fixture.actorID) { session in try await session.renew() }
        }
        #expect(await renewals.value == 2)
    }

    @Test func doesNotRenewATokenThatIsStillGood() async throws {
        let secrets = InMemorySecretStore()
        let store = store(secrets: secrets)
        await serveRenewals()
        try await signIn(store, secrets: secrets, credentials: renewable("fine", expiring: false))
        let token = try await store.withAccount(Fixture.actorID) { session in await session.token }
        #expect(token == "fine")
        #expect(await renewals.value == 0)
    }

    @Test func renewsAnExpiredTokenBeforeRunningTheTask() async throws {
        let secrets = InMemorySecretStore()
        let store = store(secrets: secrets)
        await serveRenewals()
        try await signIn(store, secrets: secrets, credentials: renewable())
        #expect(try await store.withAccount(Fixture.actorID) { await $0.token } == "new")
        let sent = try #require(await stub.calls(to: "/token").first)
        #expect(sent.formValue("grant_type") == "refresh_token")
        #expect(sent.formValue("refresh_token") == "ref1")
    }
}

@Suite("needsReauth")
struct NeedsReauthTests {
    let stub = StubHTTPClient()
    let secrets = InMemorySecretStore()
    let list = InMemoryAccountListStore()
    let outbox = InMemoryOutboxStore()

    var store: AccountStore {
        AccountStore(list: list, secrets: secrets, outbox: outbox, registry: registry(stub, secrets: secrets), clock: { now })
    }

    @Test func refusesAnAccountThatNeedsSignInWithoutTouchingTheNetwork() async throws {
        var account = Fixture.mastodonAccount()
        account.needsReauth = true
        await list.save(AccountList(accounts: [account], selectedID: account.id))
        await secrets.setCredentials(Credentials(token: "t"), for: account.id)
        let thrown = await problem { try await store.withAccount(account.id) { _ in 1 } }
        #expect(thrown?.sessionEnded == true)
        #expect(await stub.calls.isEmpty)
    }

    @Test func marksTheAccountAndDropsItsTokenWhenTheServerEndsTheSession() async throws {
        let account = Fixture.activityPubAccount()
        let store = store
        try await store.add(SignedIn(account: account, credentials: renewable()))
        await stub.route("POST https://home.example/token", .json(["error": "invalid_grant"], status: 400))
        let thrown = await problem { try await store.withAccount(account.id) { _ in 1 } }
        #expect(thrown?.sessionEnded == true)
        #expect(try await store.account(account.id)?.needsReauth == true)
        #expect(await secrets.credentials(for: account.id) == nil)
        // The next call fails at once.
        let calls = await stub.calls.count
        let again = await problem { try await store.withAccount(account.id) { _ in 1 } }
        #expect(again?.sessionEnded == true)
        #expect(await stub.calls.count == calls)
    }

    @Test func marksTheAccountWhenItsTokenIsGone() async throws {
        let account = Fixture.mastodonAccount()
        await list.save(AccountList(accounts: [account], selectedID: account.id))
        let thrown = await problem { try await store.withAccount(account.id) { _ in 1 } }
        #expect(thrown?.sessionEnded == true)
        #expect(try await store.account(account.id)?.needsReauth == true)
    }

    @Test func marksTheAccountWhenItsAddressesArentItsOwn() async throws {
        var account = Fixture.mastodonAccount()
        account.home = url("https://evil.example")
        let store = store
        try await store.add(SignedIn(account: account, credentials: Credentials(token: "t")))
        let thrown = await problem { try await store.withAccount(account.id) { _ in 1 } }
        #expect(thrown?.sessionEnded == true)
        #expect(try await store.account(account.id)?.needsReauth == true)
    }

    @Test func aTokenWithoutARefreshTokenCanOnlyBeReplacedBySigningIn() async throws {
        let account = Fixture.mastodonAccount()
        let store = store
        try await store.add(SignedIn(account: account, credentials: Credentials(token: "t")))
        let thrown = await problem { try await store.withAccount(account.id) { try await $0.renew() } }
        #expect(thrown?.sessionEnded == true)
        #expect(try await store.account(account.id)?.needsReauth == true)
    }

    @Test func keepsTheAccountSignedInWhenRenewalFailsForAnotherReason() async throws {
        let account = Fixture.activityPubAccount()
        let store = store
        try await store.add(SignedIn(account: account, credentials: renewable()))
        await stub.route("POST https://home.example/token", .status(503))
        let thrown = await problem { try await store.withAccount(account.id) { _ in 1 } }
        #expect(thrown?.sessionEnded == false)
        #expect(try await store.account(account.id)?.needsReauth == false)
        #expect(await secrets.credentials(for: account.id) != nil)
    }

    @Test func signingInAgainRestoresTheAccount() async throws {
        let account = Fixture.mastodonAccount()
        let store = store
        await list.save(AccountList(accounts: [account], selectedID: account.id))
        _ = await problem { try await store.withAccount(account.id) { _ in 1 } }
        try await store.add(SignedIn(account: account, credentials: Credentials(token: "fresh")))
        #expect(try await store.withAccount(account.id) { await $0.token } == "fresh")
    }

    @Test func reportsARemovedAccount() async {
        let thrown = await problem { try await store.withAccount("https://nobody.example/users/x") { _ in 1 } }
        #expect(thrown?.title == "Account Removed")
    }
}

@Suite("refreshProfile")
struct RefreshProfileTests {
    let stub = StubHTTPClient()
    let secrets = InMemorySecretStore()
    let list = InMemoryAccountListStore()
    let outbox = InMemoryOutboxStore()
    let verify = "GET https://home.example/api/v1/accounts/verify_credentials"
    let webfinger = "GET https://home.example/.well-known/webfinger"
    let links: JSON = ["links": [["rel": .string(subscribe), "template": "https://home.example/open?uri={uri}"]]]

    func store(clock: @escaping @Sendable () -> Date = { now }) -> AccountStore {
        AccountStore(list: list, secrets: secrets, outbox: outbox, registry: registry(stub, secrets: secrets), clock: clock)
    }

    func signIn(_ account: Account = Fixture.mastodonAccount(), store: AccountStore) async throws {
        try await store.add(SignedIn(account: account, credentials: Credentials(token: "test-token")))
    }

    func saved(_ id: String = Fixture.actorID) async throws -> Account {
        try #require(await list.load().account(id))
    }

    func serveProfile(_ extra: [String: JSON] = [:]) async {
        var members: [String: JSON] = ["uri": .string(Fixture.actorID), "avatar_static": .string(photo)]
        members.merge(extra) { _, new in new }
        await stub.route(verify, .json(.object(members)))
        await stub.route(webfinger, .json(links))
    }

    @Test func fillsInThePhotoLinksAndPreferencesKeepingTheRest() async throws {
        let store = store()
        try await signIn(store: store)
        await serveProfile(["source": ["privacy": "private"]])
        await stub.route("GET https://home.example/api/v2/instance", .json(["configuration": ["statuses": ["max_characters": 300, "max_media_attachments": 2]]]))
        #expect(try await store.refreshProfile(Fixture.actorID))
        let account = try await saved()
        #expect(account.avatar?.absoluteString == photo)
        #expect(account.intents?["open"]?.rel == subscribe)
        #expect(account.visibility == .private)
        #expect(account.limits == Account.Limits(characters: 300, images: 2))
        #expect(account.clientID == "client-1")
        #expect(account.refreshed == refreshStamp(now: now))
        #expect(!isStale(account, now: now))
        let sent = try #require(await stub.calls(to: "/api/v1/accounts/verify_credentials").first)
        #expect(sent.headers["Authorization"] == "Bearer test-token")
    }

    @Test func reportsNoChangeWhenNothingShownDiffers() async throws {
        let store = store()
        try await signIn(store: store)
        await serveProfile()
        #expect(try await store.refreshProfile(Fixture.actorID))
        let later = self.store(clock: { now.addingTimeInterval(3600) })
        #expect(try await later.refreshProfile(Fixture.actorID) == false)
        // The stamp is still renewed, so the account isn't due again.
        #expect(try await saved().refreshed?.at == now.addingTimeInterval(3600))
    }

    @Test func clearsThePhotoWhenTheServerNoLongerHasOneAndTheIntentsWhenItHasNone() async throws {
        var account = Fixture.mastodonAccount()
        account.avatar = url(photo)
        account.intents = ["open": Account.Intent(rel: subscribe, template: "https://home.example/open?uri={uri}")]
        let store = store()
        try await signIn(account, store: store)
        await stub.route(verify, .json(["uri": .string(Fixture.actorID)]))
        await stub.route(webfinger, .json(["links": []]))
        #expect(try await store.refreshProfile(Fixture.actorID))
        let refreshed = try await saved()
        #expect(refreshed.avatar == nil)
        #expect(refreshed.intents == nil)
    }

    @Test func treatsMastodonsMissingPlaceholderAsNoPhoto() async throws {
        var account = Fixture.mastodonAccount()
        account.avatar = url(photo)
        let store = store()
        try await signIn(account, store: store)
        await serveProfile(["avatar_static": "https://home.example/avatars/original/missing.png"])
        _ = try await store.refreshProfile(Fixture.actorID)
        #expect(try await saved().avatar == nil)
    }

    @Test func clearsTheDefaultVisibilityWhenTheServerStatesNone() async throws {
        var account = Fixture.mastodonAccount()
        account.visibility = .private
        let store = store()
        try await signIn(account, store: store)
        await serveProfile()
        _ = try await store.refreshProfile(Fixture.actorID)
        #expect(try await saved().visibility == nil)
    }

    @Test func keepsTheDefaultVisibilityWhenThePreferencesCantBeRead() async throws {
        var account = Fixture.mastodonAccount()
        account.visibility = .private
        let store = store()
        try await signIn(account, store: store)
        await stub.route(verify, .status(500))
        await stub.route(webfinger, .json(links))
        // Only the intents were read, so the account stays due.
        #expect(try await store.refreshProfile(Fixture.actorID))
        let refreshed = try await saved()
        #expect(refreshed.visibility == .private)
        #expect(refreshed.avatar == nil)
        #expect(refreshed.refreshed == nil)
        #expect(isStale(refreshed, now: now))
    }

    @Test func keepsTheSavedLimitsWhenTheServerStatesNone() async throws {
        let store = store()
        try await signIn(store: store)
        await serveProfile()
        await stub.route("GET https://home.example/api/v2/instance", .json(["configuration": ["statuses": ["max_characters": 300]]]))
        _ = try await store.refreshProfile(Fixture.actorID)
        #expect(try await saved().limits == Account.Limits(characters: 300))
        await stub.route("GET https://home.example/api/v2/instance", .status(500))
        await serveProfile(["avatar_static": "https://home.example/other.png"])
        // Later, so the stamp of the first refresh doesn't read as a sign-in during this one.
        let later = self.store(clock: { now.addingTimeInterval(3600) })
        #expect(try await later.refreshProfile(Fixture.actorID))
        let refreshed = try await saved()
        #expect(refreshed.limits == Account.Limits(characters: 300))
        #expect(refreshed.avatar?.absoluteString == "https://home.example/other.png")
    }

    @Test func keepsSavedValuesWhenEveryReadFailsAndStaysDue() async throws {
        var account = Fixture.mastodonAccount()
        account.avatar = url(photo)
        account.intents = ["open": Account.Intent(rel: subscribe, template: "https://home.example/open?uri={uri}")]
        let store = store()
        try await signIn(account, store: store)
        await stub.route(verify, .status(500))
        await stub.route(webfinger, .status(500))
        #expect(try await store.refreshProfile(Fixture.actorID) == false)
        let kept = try await saved()
        #expect(kept.avatar == account.avatar)
        #expect(kept.intents == account.intents)
        #expect(isStale(kept, now: now))
    }

    @Test func staysDueWhenOnlyThePhotoWasRead() async throws {
        let store = store()
        try await signIn(store: store)
        await stub.route(verify, .json(["uri": .string(Fixture.actorID), "avatar_static": .string(photo)]))
        await stub.route(webfinger, .status(500))
        #expect(try await store.refreshProfile(Fixture.actorID))
        let account = try await saved()
        #expect(account.avatar?.absoluteString == photo)
        #expect(account.refreshed == nil)
    }

    @Test func refusesAnotherAccountsProfile() async throws {
        let store = store()
        try await signIn(store: store)
        await stub.route(verify, .json(["uri": "https://home.example/users/other", "avatar_static": .string(photo)]))
        await stub.route(webfinger, .json(["links": []]))
        _ = try await store.refreshProfile(Fixture.actorID)
        #expect(try await saved().avatar == nil)
    }

    @Test func keepsTheSignInWhenTheServerRefusesTheToken() async throws {
        let store = store()
        try await signIn(store: store)
        await stub.route(verify, .status(401))
        await stub.route(webfinger, .json(["links": []]))
        _ = try await store.refreshProfile(Fixture.actorID)
        let account = try await saved()
        #expect(!account.needsReauth)
        #expect(await secrets.credentials(for: Fixture.actorID)?.token == "test-token")
        // A refresh never asks the token endpoint for anything.
        #expect(await stub.calls(to: "/oauth/token").isEmpty)
    }

    @Test func readsAnActivityPubPhotoFromTheActor() async throws {
        let store = store()
        try await signIn(Fixture.activityPubAccount(), store: store)
        await stub.route("GET https://home.example/users/me", .json(["id": .string(Fixture.actorID), "type": "Person", "icon": ["url": .string(photo)]]))
        await stub.route(webfinger, .json(links))
        #expect(try await store.refreshProfile(Fixture.actorID))
        let account = try await saved()
        #expect(account.avatar?.absoluteString == photo)
        #expect(account.refreshed != nil)
        // An ActivityPub account has no preferences to read, so they are left alone.
        #expect(account.visibility == nil)
    }

    @Test func doesNothingForAnUnknownAccountOrOneWithoutAToken() async throws {
        let store = store()
        #expect(try await store.refreshProfile("https://nobody.example/users/x") == false)
        await list.save(AccountList(accounts: [Fixture.mastodonAccount()]))
        #expect(try await store.refreshProfile(Fixture.actorID) == false)
        #expect(await stub.calls.isEmpty)
    }

    @Test func doesntBringBackAnAccountRemovedMeanwhile() async throws {
        let store = store()
        try await signIn(store: store)
        let list = list
        await stub.route(verify) { _ in
            await list.save(AccountList())
            return .json(["uri": .string(Fixture.actorID), "avatar_static": .string(photo)])
        }
        await stub.route(webfinger, .json(links))
        #expect(try await store.refreshProfile(Fixture.actorID) == false)
        #expect(await list.load().accounts.isEmpty)
    }

    @Test func dropsItsAnswerWhenTheAccountSignedInAgainMeanwhile() async throws {
        let store = store()
        try await signIn(store: store)
        let list = list
        let stamp = RefreshStamp(at: now.addingTimeInterval(5), version: refreshVersion)
        await stub.route(verify) { _ in
            var current = await list.load()
            current.accounts[0].refreshed = stamp
            await list.save(current)
            return .json(["uri": .string(Fixture.actorID), "avatar_static": .string(photo)])
        }
        await stub.route(webfinger, .json(links))
        // The store's clock says it started at `now`; signing in again stamped it after that.
        #expect(try await store.refreshProfile(Fixture.actorID) == false)
        let account = try await saved()
        #expect(account.avatar == nil)
        #expect(account.refreshed == stamp)
    }
}

private let subscribe = Intents.subscribe
