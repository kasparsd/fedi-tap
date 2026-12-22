import Foundation
import Testing

@testable import FediTapKit

// Ported from `src/lib/mastodon/signin.test.js` and `actions.test.js`, against `StubHTTPClient`.

@Suite("Mastodon scopes")
struct MastodonScopeTests {
    @Test func usesGranularScopesUnlessTheServerListsTooFew() {
        #expect(chooseScope(nil) == mastodonGranularScope)
        // Metadata that doesn't list scopes at all says nothing, as in JS (`!Array.isArray`).
        #expect(chooseScope(["issuer": "https://home.example"]) == mastodonGranularScope)
        let all = JSON.array(mastodonGranularScope.split(separator: " ").map { JSON.string(String($0)) })
        #expect(chooseScope(["scopes_supported": all]) == mastodonGranularScope)
        #expect(chooseScope(["scopes_supported": ["read", "write", "follow"]]) == mastodonBroadScope)
        #expect(chooseScope(["scopes_supported": []]) == mastodonBroadScope)
    }

    @Test func acceptsAScopeDirectlyOrThroughItsParent() {
        #expect(scopeCovers(["read:accounts"], "read:accounts"))
        #expect(scopeCovers(["read"], "read:search"))
        #expect(scopeCovers(["write"], "write:statuses"))
        #expect(scopeCovers(["follow"], "write:follows"))
        #expect(!scopeCovers(["read"], "write:statuses"))
        #expect(!scopeCovers(["read:accounts"], "read:search"))
    }
}

@Suite("Mastodon prepare")
struct MastodonPrepareTests {
    let stub = StubHTTPClient()
    let secrets = InMemorySecretStore()
    var backend: MastodonBackend {
        MastodonBackend(http: stub, configuration: .placeholder, clients: secrets, pause: { _ in })
    }
    let found = ServerFound(
        id: url("https://home.example/users/me"),
        lookup: url("https://home.example/.well-known/webfinger?resource=acct:me@home.example")
    )
    let home = "https://home.example"
    let registered: JSON = ["client_id": "cid", "client_secret": "secret"]

    func metadata(_ extra: [String: JSON] = [:]) -> JSON {
        var members: [String: JSON] = [
            "issuer": "https://home.example",
            "authorization_endpoint": "https://home.example/oauth/authorize",
            "token_endpoint": "https://home.example/oauth/token",
            "registration_endpoint": "https://home.example/api/v1/apps",
        ]
        members.merge(extra) { _, new in new }
        return .object(members)
    }

    func saveApp(scope: String = mastodonGranularScope) async {
        await secrets.setClient(
            ClientRegistration(clientID: "cid", clientSecret: "secret", redirectURI: SignInConfiguration.placeholder.redirectURI, scope: scope),
            for: home
        )
    }

    @Test func registersOneAppPerServerAndReusesIt() async throws {
        await stub.route("GET https://home.example/.well-known/oauth-authorization-server", .json(metadata()))
        await stub.route("POST https://home.example/api/v1/apps", .json(registered))
        let first = try await backend.prepare(found)
        let second = try await backend.prepare(found)
        // The second prepare asks the server whether it still knows the app (404 here: it keeps it).
        #expect(await stub.calls(to: "/api/v1/apps").count == 1)
        #expect(first.client.clientID == "cid")
        #expect(first.client.scope == mastodonGranularScope)
        #expect(second.client == first.client)
        #expect(first.endpoints.authorize.absoluteString == "https://home.example/oauth/authorize")
        #expect(first.endpoints.extras["client_id"] == "cid")
        #expect(first.endpoints.extras["lookup"] == found.lookup?.absoluteString)
        // The secret is kept in the secret store, never in what the sign-in remembers.
        #expect(!String(describing: first).contains("secret"))
        #expect(await secrets.client(for: home)?.clientSecret == "secret")
        let body = await stub.calls(to: "/api/v1/apps").first
        #expect(body?.formValue("redirect_uris") == SignInConfiguration.placeholder.redirectURI)
        #expect(body?.formValue("scopes") == mastodonGranularScope)
    }

    @Test func asksTheServerAboutASavedAppAndRegistersAgainIfItWasForgotten() async throws {
        await saveApp()
        await stub.route("POST https://home.example/oauth/token", .json(["error": "invalid_client"], status: 401))
        await stub.route("POST https://home.example/api/v1/apps", .json(["client_id": "new", "client_secret": "newer"]))
        let prepared = try await backend.prepare(found)
        #expect(prepared.client.clientID == "new")
        #expect(await secrets.client(for: home)?.clientSecret == "newer")
        let check = await stub.calls(to: "/oauth/token").first
        #expect(check?.formValue("grant_type") == "client_credentials")
        #expect(check?.formValue("client_id") == "cid")
        #expect(check?.formValue("client_secret") == "secret")
        #expect(check?.formValue("scope") == "read:accounts")
    }

    @Test(arguments: [
        StubReply.json(["access_token": "app-token"]),
        StubReply.json(["error": "unsupported_grant_type"], status: 400),
        StubReply.json([:], status: 503),
        StubReply.failing(.offline),
    ])
    func keepsASavedAppWhenTheServerDoesntSayItForgotIt(answer: StubReply) async throws {
        await saveApp()
        await stub.route("POST https://home.example/oauth/token", answer)
        let prepared = try await backend.prepare(found)
        #expect(prepared.client.clientID == "cid")
        #expect(await stub.calls(to: "/api/v1/apps").isEmpty)
    }

    @Test func registersAgainWhenTheSavedAppHasAnotherScope() async throws {
        await saveApp(scope: mastodonBroadScope)
        await stub.route("POST https://home.example/api/v1/apps", .json(["client_id": "fresh", "client_secret": "s"]))
        let prepared = try await backend.prepare(found)
        #expect(prepared.client.clientID == "fresh")
        #expect(prepared.client.scope == mastodonGranularScope)
    }

    @Test func fallsBackToTheStandardAddressesWithoutMetadata() async throws {
        await stub.route("POST https://home.example/api/v1/apps", .json(registered))
        let prepared = try await backend.prepare(found)
        #expect(prepared.endpoints.authorize.absoluteString == "https://home.example/oauth/authorize")
        #expect(prepared.endpoints.token.absoluteString == "https://home.example/oauth/token")
    }

    @Test func fallsBackToBroadScopesWhenRegistrationRejectsTheGranularOnes() async throws {
        await stub.route("POST https://home.example/api/v1/apps") { request in
            request.formValue("scopes") == mastodonBroadScope ? .json(registered) : .json(["error": "scopes"], status: 422)
        }
        let prepared = try await backend.prepare(found)
        #expect(prepared.client.scope == mastodonBroadScope)
        #expect(await stub.calls(to: "/api/v1/apps").compactMap { $0.formValue("scopes") } == [mastodonGranularScope, mastodonBroadScope])
        #expect(await secrets.client(for: home)?.scope == mastodonBroadScope)
    }

    @Test func doesNotFallBackWhenRegistrationFailsOnTheServer() async {
        await stub.route("POST https://home.example/api/v1/apps", .status(500))
        let thrown = await problem { try await backend.prepare(found) }
        #expect(thrown?.message == "Your server didn’t accept FediTap.")
        #expect(thrown?.detail == "HTTP 500")
        #expect(await stub.calls(to: "/api/v1/apps").count == 1)
    }

    @Test func failsWhenBothRegistrationsAreRejected() async {
        await stub.route("POST https://home.example/api/v1/apps", .status(422))
        let thrown = await problem { try await backend.prepare(found) }
        #expect(thrown?.kind == .signIn)
        #expect(await stub.calls(to: "/api/v1/apps").count == 2)
    }

    @Test func choosesBroadScopesFromTheMetadataBeforeRegistering() async throws {
        await stub.route(
            "GET https://home.example/.well-known/oauth-authorization-server",
            .json(metadata(["scopes_supported": ["read", "write", "follow"]]))
        )
        await stub.route("POST https://home.example/api/v1/apps", .json(registered))
        let prepared = try await backend.prepare(found)
        #expect(prepared.client.scope == mastodonBroadScope)
        #expect(await stub.calls(to: "/api/v1/apps").count == 1)
    }

    @Test func refusesAnIssuerOrEndpointsFromAnotherSite() async {
        await stub.route(
            "GET https://home.example/.well-known/oauth-authorization-server",
            .json(metadata(["issuer": "https://evil.example"]))
        )
        let issuer = await problem { try await backend.prepare(found) }
        #expect(issuer?.message == "The OAuth issuer isn’t your account’s address.")
        await stub.route(
            "GET https://home.example/.well-known/oauth-authorization-server",
            .json(metadata(["token_endpoint": "https://evil.example/token"]))
        )
        let endpoint = await problem { try await backend.prepare(found) }
        #expect(endpoint?.message == "The addresses for connecting are on a different site.")
    }
}

@Suite("Mastodon complete")
struct MastodonCompleteTests {
    let stub = StubHTTPClient()
    let secrets = InMemorySecretStore()
    var backend: MastodonBackend {
        MastodonBackend(http: stub, configuration: .placeholder, clients: secrets, pause: { _ in })
    }
    let home = "https://home.example"
    let actor = "https://home.example/users/me"
    let lookup = "https://home.example/.well-known/webfinger?resource=acct:me@home.example"

    func register() async {
        await secrets.setClient(
            ClientRegistration(clientID: "cid", clientSecret: "secret", redirectURI: SignInConfiguration.placeholder.redirectURI, scope: mastodonGranularScope),
            for: home
        )
    }

    func completion(scope: String = mastodonGranularScope, expected: String? = nil, typed: String? = nil) -> SignInCompletion {
        let subject = url(typed ?? actor)
        return SignInCompletion(
            endpoints: SignInEndpoints(
                authorize: url("\(home)/oauth/authorize"),
                token: url("\(home)/oauth/token"),
                issuer: home,
                profile: subject,
                subject: subject,
                extras: ["client_id": "cid", "scope": scope, "lookup": lookup]
            ),
            origin: home,
            profile: subject,
            tokenEndpoint: url("\(home)/oauth/token"),
            code: "code1",
            codeVerifier: "verifier",
            expectedAccount: expected
        )
    }

    func signedIn(_ token: JSON, as who: JSON = ["uri": "https://home.example/users/me", "username": "me"]) async {
        await stub.route("POST https://home.example/oauth/token", .json(token))
        await stub.route("GET https://home.example/api/v1/accounts/verify_credentials", .json(who))
    }

    @Test func exchangesTheCodeWithTheAppsSecretAndReturnsANeverExpiringAccount() async throws {
        await register()
        await signedIn(.object(["access_token": "tok", "token_type": "Bearer", "scope": .string(mastodonGranularScope)]))
        let result = try await backend.complete(completion())
        #expect(result.account.id == actor)
        #expect(result.account.backend == "mastodon")
        #expect(result.account.handle == "me@home.example")
        #expect(result.account.home?.absoluteString == home)
        #expect(result.account.tokenEndpoint?.absoluteString == "\(home)/oauth/token")
        #expect(result.account.clientID == "cid")
        #expect(result.credentials == Credentials(token: "tok"))
        let exchange = try #require(await stub.calls(to: "/oauth/token").first)
        #expect(exchange.formValue("grant_type") == "authorization_code")
        #expect(exchange.formValue("client_id") == "cid")
        #expect(exchange.formValue("client_secret") == "secret")
        #expect(exchange.formValue("code") == "code1")
        #expect(exchange.formValue("code_verifier") == "verifier")
        #expect(exchange.formValue("redirect_uri") == SignInConfiguration.placeholder.redirectURI)
        let verify = try #require(await stub.calls(to: "/api/v1/accounts/verify_credentials").first)
        #expect(verify.headers["Authorization"] == "Bearer tok")
    }

    @Test func savesTheAccountsPrivacyAndTheServersLimits() async throws {
        await register()
        await signedIn(
            ["access_token": "tok"],
            as: ["uri": "https://home.example/users/me", "username": "me", "source": ["privacy": "unlisted"]]
        )
        await stub.route(
            "GET https://home.example/api/v2/instance",
            .json(["configuration": ["statuses": ["max_characters": 300]]])
        )
        let result = try await backend.complete(completion())
        #expect(result.account.visibility == .unlisted)
        #expect(result.account.limits?.characters == 300)
    }

    @Test func keepsARefreshTokenAndExpiryWhenTheServerSendsThem() async throws {
        await register()
        await signedIn(["access_token": "tok", "refresh_token": "ref", "expires_in": 3600, "scope": "read write follow"])
        let result = try await backend.complete(completion(scope: mastodonBroadScope))
        #expect(result.credentials.refreshToken == "ref")
        let expires = try #require(result.credentials.expires)
        #expect(expires > Date())
    }

    @Test func acceptsABroadGrantForGranularScopes() async throws {
        await register()
        await signedIn(["access_token": "tok", "scope": "read write follow"])
        #expect(try await backend.complete(completion()).credentials.token == "tok")
    }

    @Test func acceptsAGrantThatNamesNoScope() async throws {
        await register()
        await signedIn(["access_token": "tok"])
        #expect(try await backend.complete(completion()).credentials.token == "tok")
    }

    @Test func refusesANarrowerGrantThanWasAskedFor() async {
        await register()
        await signedIn(["access_token": "tok", "scope": "read:accounts read:search"])
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown?.message == "Your server allowed less than FediTap asked.")
        #expect(thrown?.detail?.contains("write:statuses") == true)
        #expect(await stub.calls(to: "/api/v1/accounts/verify_credentials").isEmpty)
    }

    @Test func savesAnotherAccountOfTheSameServerWhenAddingOne() async throws {
        await register()
        await signedIn(["access_token": "tok"], as: ["uri": "https://home.example/users/other", "username": "other"])
        let result = try await backend.complete(completion())
        #expect(result.account.id == "https://home.example/users/other")
        #expect(result.account.handle == "other@home.example")
    }

    @Test func usesTheTypedHandleOnlyWhenTheTypedAccountSignedIn() async throws {
        await register()
        await signedIn(["access_token": "tok"], as: ["uri": .string(actor), "username": "someone-else"])
        // The WebFinger lookup that found the account named "me@home.example"; the profile says another username.
        #expect(try await backend.complete(completion()).account.handle == "me@home.example")
        await signedIn(["access_token": "tok"], as: ["uri": "https://home.example/users/other", "username": "other"])
        #expect(try await backend.complete(completion()).account.handle == "other@home.example")
    }

    @Test func refusesAnotherAccountOnADifferentServer() async {
        await register()
        await signedIn(["access_token": "tok"], as: ["uri": "https://evil.example/users/me", "username": "me"])
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown?.message == "Your server signed you in as a different account.")
    }

    @Test func refusesADifferentAccountWhenReconnectingOne() async {
        await register()
        await signedIn(["access_token": "tok"], as: ["uri": "https://home.example/users/other", "username": "other"])
        let thrown = await problem { try await backend.complete(completion(expected: actor)) }
        #expect(thrown?.title == "Wrong account")
    }

    @Test func reconnectsTheSameAccount() async throws {
        await register()
        await signedIn(["access_token": "tok"])
        #expect(try await backend.complete(completion(expected: actor)).account.id == actor)
    }

    @Test func refusesWhenTheAppIsntRegisteredHere() async {
        await signedIn(["access_token": "tok"])
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown?.message.contains("FediTap isn’t registered") == true)
        #expect(await stub.calls(to: "/oauth/token").isEmpty)
    }

    @Test func refusesWhenTheRegisteredAppIsAnotherOne() async {
        await secrets.setClient(
            ClientRegistration(clientID: "other", clientSecret: "secret", redirectURI: "r://cb", scope: "read"),
            for: home
        )
        await signedIn(["access_token": "tok"])
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown?.kind == .signIn)
    }

    @Test func refusesAResponseWithNoToken() async {
        await register()
        await signedIn(["token_type": "Bearer"])
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown?.message.contains("sent no access token") == true)
    }

    @Test func reportsAnOAuthErrorFromTheTokenEndpoint() async {
        await register()
        await stub.route("POST https://home.example/oauth/token", .json(["error": "invalid_grant"], status: 400))
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown != nil)
        #expect(await stub.calls(to: "/api/v1/accounts/verify_credentials").isEmpty)
    }

    @Test func refusesWhenTheServerWontSayWhoSignedIn() async {
        await register()
        await stub.route("POST https://home.example/oauth/token", .json(["access_token": "tok"]))
        await stub.route("GET https://home.example/api/v1/accounts/verify_credentials", .status(500))
        let thrown = await problem { try await backend.complete(completion()) }
        #expect(thrown?.message.contains("didn’t say who signed in") == true)
    }
}

@Suite("Mastodon media upload")
struct MastodonMediaTests {
    let stub = StubHTTPClient()
    let polls = Counter()
    let account = Fixture.mastodonAccount()
    var backend: MastodonBackend {
        MastodonBackend(http: stub, configuration: .placeholder, clients: InMemorySecretStore(), pause: { _ in })
    }
    let png = DraftImage(data: Data([0x89, 0x50, 0x4e, 0x47]), filename: "cat.png", mimeType: "image/png", altText: " A cat ")

    func serveStatuses() async {
        await stub.route(
            "POST https://home.example/api/v1/statuses",
            .json(["id": "7", "uri": "https://home.example/users/me/statuses/7"])
        )
    }

    @Test func uploadsEachImageWithItsDescriptionThenAttachesThem() async throws {
        var plain = png
        plain.altText = ""
        plain.filename = ""
        await stub.route("POST https://home.example/api/v2/media", .json(["id": "m1"], status: 200))
        await serveStatuses()
        _ = try await backend.compose(Draft(text: "Look", images: [png, plain]), session: session(account))
        let paths = await stub.calls.map(\.url.path)
        #expect(paths == ["/api/v2/media", "/api/v2/media", "/api/v1/statuses"])
        let uploads = await stub.calls(to: "/api/v2/media")
        let first = String(decoding: uploads[0].body ?? Data(), as: UTF8.self)
        #expect(first.contains("name=\"description\"\r\n\r\nA cat\r\n"))
        #expect(first.contains("filename=\"cat.png\""))
        #expect(uploads[0].header("Content-Type")?.hasPrefix("multipart/form-data; boundary=") == true)
        let second = String(decoding: uploads[1].body ?? Data(), as: UTF8.self)
        #expect(!second.contains("name=\"description\""))
        #expect(second.contains("filename=\"image\""))
        let post = try #require(await stub.calls(to: "/api/v1/statuses").first)
        #expect(post.form.filter { $0.name == "media_ids[]" }.map(\.value) == ["m1", "m1"])
    }

    @Test func waitsForAnImageTheServerIsStillProcessing() async throws {
        await stub.route("POST https://home.example/api/v2/media", .json(["id": "m9"], status: 202))
        let polls = polls
        await stub.route("GET https://home.example/api/v1/media/m9") { _ in
            await polls.bump()
            return await polls.value == 1 ? .json(["id": "m9"], status: 206) : .json(["id": "m9"], status: 200)
        }
        await serveStatuses()
        _ = try await backend.compose(Draft(text: "x", images: [png]), session: session(account))
        #expect(await polls.value == 2)
        let paths = await stub.calls.map(\.url.path)
        #expect(paths.last == "/api/v1/statuses")
        let post = await stub.calls(to: "/api/v1/statuses").first
        #expect(post?.form.first { $0.name == "media_ids[]" }?.value == "m9")
    }

    @Test func doesNotPollWhenTheServerAnswers200() async throws {
        await stub.route("POST https://home.example/api/v2/media", .json(["id": "m1"], status: 200))
        await serveStatuses()
        _ = try await backend.compose(Draft(text: "x", images: [png]), session: session(account))
        #expect(await stub.calls(to: "/api/v1/media/m1").isEmpty)
    }

    @Test func givesUpAfterTwentyPollsAndPostsNothing() async {
        await stub.route("POST https://home.example/api/v2/media", .json(["id": "m9"], status: 202))
        await stub.route("GET https://home.example/api/v1/media/m9", .json([:], status: 206))
        await serveStatuses()
        let thrown = await problem { try await backend.compose(Draft(text: "x", images: [png]), session: session(account)) }
        #expect(thrown?.message.contains("Image 1 (cat.png) wasn’t accepted.") == true)
        #expect(thrown?.title == "Image still processing")
        #expect(await stub.calls(to: "/api/v1/media/m9").count == 20)
        #expect(await stub.calls(to: "/api/v1/statuses").isEmpty)
    }

    @Test func reportsAServerThatFailsWhileProcessing() async {
        await stub.route("POST https://home.example/api/v2/media", .json(["id": "m9"], status: 202))
        await stub.route("GET https://home.example/api/v1/media/m9", .json(["error": "Processing failed"], status: 422))
        let thrown = await problem { try await backend.compose(Draft(text: "x", images: [png]), session: session(account)) }
        #expect(thrown?.detail == "HTTP 422: Processing failed")
        #expect(await stub.calls(to: "/api/v1/statuses").isEmpty)
    }

    @Test func showsWhyAnImageWasRefusedAndPostsNothing() async {
        await stub.route(
            "POST https://home.example/api/v2/media",
            .json(["error": "Validation failed: File is too large"], status: 422)
        )
        let thrown = await problem { try await backend.compose(Draft(text: "x", images: [png]), session: session(account)) }
        #expect(thrown?.detail == "HTTP 422: Validation failed: File is too large")
        #expect(await stub.calls.count == 1)
    }

    @Test func saysWhichImageTheServerRefused() async {
        let uploads = Counter()
        await stub.route("POST https://home.example/api/v2/media") { _ in
            await uploads.bump()
            return await uploads.value == 1 ? .json(["id": "m1"]) : .json(["error": "Too large"], status: 422)
        }
        var second = png
        second.filename = "dog.png"
        let thrown = await problem { try await backend.compose(Draft(text: "x", images: [png, second]), session: session(account)) }
        #expect(thrown?.message.contains("Image 2 (dog.png) wasn’t accepted.") == true)
        #expect(await stub.calls(to: "/api/v1/statuses").isEmpty)
    }

    @Test func refusesAnUploadAnswerWithNoID() async {
        await stub.route("POST https://home.example/api/v2/media", .json([:]))
        let thrown = await problem { try await backend.compose(Draft(text: "x", images: [png]), session: session(account)) }
        #expect(thrown?.title == "Image not accepted")
    }

    @Test func allowsAnImageWithoutTextAndRefusesAnEmptyPost() async throws {
        await stub.route("POST https://home.example/api/v2/media", .json(["id": "m1"]))
        await serveStatuses()
        let empty = await problem { try await backend.compose(Draft(text: "  "), session: session(account)) }
        #expect(empty?.message == Problem.nothingToSend().message)
        _ = try await backend.compose(Draft(text: "", images: [png]), session: session(account))
        #expect(await stub.calls(to: "/api/v1/statuses").count == 1)
    }
}
