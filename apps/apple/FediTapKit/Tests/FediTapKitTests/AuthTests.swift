import Foundation
import Testing

@testable import FediTapKit

@Suite("renewableCredentials")
struct RenewableCredentialsTests {
    private let good: JSON = ["access_token": "a", "refresh_token": "r", "expires_in": 3600]
    private let now = Date(timeIntervalSince1970: 1_700_000_000)

    private func with(_ key: String, _ value: JSON) -> JSON {
        var members = good.object ?? [:]
        members[key] = value
        return .object(members)
    }

    @Test func returnsTheCredentialsWithAnAbsoluteExpiry() {
        let credentials = renewableCredentials(good, now: now)
        #expect(credentials?.token == "a" && credentials?.refreshToken == "r")
        #expect(credentials?.expires == now.addingTimeInterval(3600))
    }

    @Test func fallsBackToThePreviousRefreshToken() {
        #expect(renewableCredentials(with("refresh_token", .null), previousRefreshToken: "old")?.refreshToken == "old")
    }

    @Test func refusesResponsesThatCantBeRenewed() {
        #expect(renewableCredentials(with("refresh_token", .null)) == nil)
        #expect(renewableCredentials(with("expires_in", 0)) == nil)
        #expect(renewableCredentials(with("expires_in", "soon")) == nil)
        #expect(renewableCredentials(with("access_token", "")) == nil)
        #expect(renewableCredentials(nil) == nil)
    }

    @Test func takesAnExpiryWrittenAsText() {
        #expect(renewableCredentials(with("expires_in", "60"), now: now)?.expires == now.addingTimeInterval(60))
    }

    @Test func accessCredentialsKeepATokenThatNeverExpires() {
        let credentials = accessCredentials(["access_token": "a"])
        #expect(credentials == Credentials(token: "a"))
        #expect(accessCredentials(good, now: now)?.refreshToken == "r")
        #expect(accessCredentials(["access_token": ""]) == nil)
    }
}

@Suite("PKCE")
struct PKCETests {
    @Test func base64URLIsURLSafeAndUnpadded() {
        #expect(base64URL([251, 255, 254]) == "-__-")
        #expect(base64URL([1]) == "AQ")
    }

    /// Runs against whichever implementation is compiled: CryptoKit on Apple platforms, the portable one elsewhere.
    @Test func sha256MatchesTheKnownVectors() {
        func hex(_ text: String) -> String {
            sha256(Array(text.utf8)).map { String(format: "%02x", $0) }.joined()
        }
        #expect(hex("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
        #expect(hex("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        #expect(
            hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")
                == "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
        )
        #expect(hex(String(repeating: "a", count: 1000)) == "41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3")
    }

    @Test(arguments: [
        (55, "9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318"),
        (56, "b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a"),
        (63, "7d3e74a05d7db15bce4ad9ec0658ea98e3f06eeecf16b4c6fff2da457ddc2f34"),
        (64, "ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb"),
        (65, "635361c48bb9eab14198e76ea8ab7f1a41685d6ad62aa9146d301d4f17eb0ae0"),
    ])
    func sha256AtTheBlockBoundaries(length: Int, expected: String) {
        // Padding changes shape at 55, 56 and 64 bytes: the length no longer fits, or fills a block.
        let digest = sha256(Array(repeating: UInt8(ascii: "a"), count: length))
        #expect(digest.map { String(format: "%02x", $0) }.joined() == expected)
    }

    @Test func theChallengeForTheSpecExampleVerifier() {
        // RFC 7636, appendix B.
        #expect(
            codeChallenge(for: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
                == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
        )
    }

    @Test func randomStringsAreLongUnpaddedAndDifferent() {
        let a = randomString()
        let b = randomString()
        #expect(a != b)
        #expect(a.count == 43)
        #expect(!a.contains("=") && !a.contains("+") && !a.contains("/"))
    }
}

@Suite("Authorization request and callback")
struct AuthorizationTests {
    private let home = "https://home.example"

    private func endpoints(issuer: String? = nil, requireIssuer: Bool = false) -> SignInEndpoints {
        SignInEndpoints(
            authorize: url("\(home)/oauth/authorize"),
            token: url("\(home)/oauth/token"),
            issuer: issuer ?? home,
            requireIssuer: requireIssuer,
            profile: url("\(home)/users/me"),
            subject: url("\(home)/users/me")
        )
    }

    private let client = AuthorizationClient(clientID: "client 1", redirectURI: "app.feditap:/callback", scope: "read write")

    @Test func buildsTheAuthorizeURLWithPKCE() throws {
        let request = try #require(AuthorizationRequest.make(
            endpoints: endpoints(), client: client, state: "state-1",
            codeVerifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
        ))
        let items = URLComponents(url: request.url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String? { items.first { $0.name == name }?.value }
        #expect(request.url.absoluteString.hasPrefix("\(home)/oauth/authorize?"))
        #expect(value("response_type") == "code")
        #expect(value("client_id") == "client 1")
        #expect(value("redirect_uri") == "app.feditap:/callback")
        #expect(value("scope") == "read write")
        #expect(value("state") == "state-1")
        #expect(value("code_challenge") == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
        #expect(value("code_challenge_method") == "S256")
    }

    @Test func keepsTheQueryOfTheAuthorizePageAndReplacesDuplicates() throws {
        var found = endpoints()
        found.authorize = url("\(home)/oauth/authorize?tenant=a&state=old")
        let request = try #require(AuthorizationRequest.make(endpoints: found, client: client, state: "new"))
        let items = URLComponents(url: request.url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        #expect(items.filter { $0.name == "state" }.map(\.value) == ["new"])
        #expect(items.first { $0.name == "tenant" }?.value == "a")
    }

    private func pending(_ found: SignInEndpoints? = nil, reconnect: String? = nil) -> PendingSignIn {
        PendingSignIn(backend: "test", state: "s1", codeVerifier: "v1", endpoints: found ?? endpoints(), reconnect: reconnect)
    }

    @Test func readsTheCallback() throws {
        let completion = try pending(reconnect: "https://home.example/users/me")
            .completion(from: url("app.feditap:/callback?code=c1&state=s1"))
        #expect(completion.code == "c1" && completion.codeVerifier == "v1")
        #expect(completion.origin == home)
        #expect(completion.tokenEndpoint.absoluteString == "\(home)/oauth/token")
        #expect(completion.expectedAccount == "https://home.example/users/me")
    }

    @Test func refusesAStateThatIsNotTheOneSentOrThatRepeats() async {
        for callback in ["app.feditap:/callback?code=c&state=other", "app.feditap:/callback?code=c", "app.feditap:/callback?code=c&state=s1&state=s1"] {
            let failure = await problem { try pending().completion(from: url(callback)) }
            #expect(failure?.message == "This isn’t the sign-in you started.")
        }
    }

    @Test func reportsAnErrorFromTheServer() async {
        let failure = await problem { try pending().completion(from: url("app.feditap:/callback?error=access_denied&state=s1")) }
        #expect(failure?.title == "Connection cancelled")
        let other = await problem { try pending().completion(from: url("app.feditap:/callback?error=server_error&state=s1")) }
        #expect(other?.title == "Connection failed")
    }

    @Test func refusesAMissingOrRepeatedCode() async {
        for callback in ["app.feditap:/callback?state=s1", "app.feditap:/callback?code=&state=s1", "app.feditap:/callback?code=a&code=b&state=s1"] {
            let failure = await problem { try pending().completion(from: url(callback)) }
            #expect(failure?.message == "Your server returned an incomplete sign-in.")
        }
    }

    @Test func refusesEndpointsOnAnotherSite() async {
        var found = endpoints()
        found.token = url("https://evil.example/token")
        let failure = await problem { try pending(found).completion(from: url("app.feditap:/callback?code=c&state=s1")) }
        #expect(failure?.message == "Your server returned an incomplete sign-in.")
    }

    @Test func checksTheIssuerWhenOneIsNamedOrRequired() async throws {
        let ok = try pending().completion(from: url("app.feditap:/callback?code=c&state=s1&iss=https%3A%2F%2Fhome.example"))
        #expect(ok.code == "c")
        let wrong = await problem { try pending().completion(from: url("app.feditap:/callback?code=c&state=s1&iss=https%3A%2F%2Fevil.example")) }
        #expect(wrong?.message == "The response didn’t come from your server’s OAuth issuer.")
        let missing = await problem { try pending(endpoints(requireIssuer: true)).completion(from: url("app.feditap:/callback?code=c&state=s1")) }
        #expect(missing?.message == "The response didn’t come from your server’s OAuth issuer.")
        // A server that doesn't require an issuer and sends none is fine.
        _ = try pending().completion(from: url("app.feditap:/callback?code=c&state=s1"))
    }
}

@Suite("TokenClient")
struct TokenClientTests {
    private let token = "https://home.example/oauth/token"

    @Test func exchangesACodeWithAFormBody() async throws {
        let stub = StubHTTPClient(["POST \(token)": .json(["access_token": "tok"])])
        let result = try await TokenClient(http: stub).exchange(url(token), [("code", "a b+c"), ("client_id", "c")])
        #expect(result["access_token"].string == "tok")
        let call = await stub.calls[0]
        #expect(call.formValue("grant_type") == "authorization_code")
        #expect(call.formValue("code") == "a b+c")
        #expect(call.followsRedirects == false)
        #expect(call.header("content-type")?.hasPrefix("application/x-www-form-urlencoded") == true)
    }

    @Test func reportsAnOAuthErrorTheMissingEndpointAndAnyOtherFailure() async {
        let denied = StubHTTPClient(["POST \(token)": .json(["error": "access_denied"], status: 400)])
        #expect(await problem { try await TokenClient(http: denied).exchange(url(token), []) }?.title == "Connection cancelled")
        let missing = StubHTTPClient()
        let gone = Problem(title: "Gone", message: "m")
        #expect(await problem { try await TokenClient(http: missing).exchange(url(token), [], missing: gone) } == gone)
        let broken = StubHTTPClient(["POST \(token)": .json([:], status: 500)])
        #expect(await problem { try await TokenClient(http: broken).exchange(url(token), []) }?.detail == "HTTP 500")
    }

    @Test func refusesATokenAddressThatRedirects() async {
        let stub = StubHTTPClient(["POST \(token)": .failing(.redirected)])
        #expect(await problem { try await TokenClient(http: stub).exchange(url(token), []) }?.title == "Connection was redirected")
    }

    private func account(refresh: Bool = true) -> (Account, Credentials) {
        var account = Fixture.mastodonAccount()
        account.tokenEndpoint = url(token)
        return (account, Credentials(token: "old", refreshToken: refresh ? "r1" : nil, expires: Date(timeIntervalSince1970: 100)))
    }

    @Test func renewsWithTheRefreshTokenAndTheClientSecret() async throws {
        let stub = StubHTTPClient(["POST \(token)": .json(["access_token": "new", "refresh_token": "r2", "expires_in": 3600])])
        let (account, credentials) = account()
        let client = ClientRegistration(clientID: "client-1", clientSecret: "secret", redirectURI: "x:/", scope: "read")
        let now = Date(timeIntervalSince1970: 1_000_000)
        let fresh = try await TokenClient(http: stub).renew(account: account, credentials: credentials, client: client, now: now)
        #expect(fresh == Credentials(token: "new", refreshToken: "r2", expires: now.addingTimeInterval(3600)))
        let call = await stub.calls[0]
        #expect(call.formValue("grant_type") == "refresh_token")
        #expect(call.formValue("refresh_token") == "r1")
        #expect(call.formValue("client_id") == "client-1")
        #expect(call.formValue("client_secret") == "secret")
    }

    @Test func endsTheSessionWhenOnlySigningInAgainCanHelp() async {
        let (account, credentials) = account()
        for reply in [StubReply.json(["error": "invalid_grant"], status: 400), .json([:], status: 401), .json(["access_token": "x"])] {
            let stub = StubHTTPClient(["POST \(token)": reply])
            let failure = await problem { try await TokenClient(http: stub).renew(account: account, credentials: credentials, client: nil) }
            #expect(failure?.sessionEnded == true)
        }
        let (noRefresh, plain) = self.account(refresh: false)
        let failure = await problem { try await TokenClient(http: StubHTTPClient()).renew(account: noRefresh, credentials: plain, client: nil) }
        #expect(failure?.sessionEnded == true)
    }

    @Test func aServerErrorIsNotTheEndOfTheSession() async {
        let (account, credentials) = account()
        let stub = StubHTTPClient(["POST \(token)": .json([:], status: 503)])
        let failure = await problem { try await TokenClient(http: stub).renew(account: account, credentials: credentials, client: nil) }
        #expect(failure?.sessionEnded == false)
        #expect(failure?.detail == "HTTP 503")
    }
}

@Suite("Form encoding")
struct FormTests {
    @Test func encodesSpacesAsPlusAndEscapesTheRest() {
        #expect(String(decoding: formEncode([("a b", "c&d=e+f"), ("é", "~-._")]), as: UTF8.self) == "a+b=c%26d%3De%2Bf&%C3%A9=~-._")
    }

    @Test func requestsDecodeTheirOwnForms() {
        let request = HTTPRequest.form(url("https://a.example/x"), fields: [("k", "v w"), ("q", "1+1")])
        #expect(request.formValue("k") == "v w")
        #expect(request.formValue("q") == "1+1")
        #expect(request.method == "POST")
    }
}
