import Foundation

/// The granular scopes FediTap asks for.
let mastodonGranularScope =
    "read:accounts read:search write:favourites write:statuses write:follows write:bookmarks write:media"
/// The broad scopes an older or stricter server takes instead.
let mastodonBroadScope = "read write follow"

/// True when the granted scopes include `wanted`, directly or through its parent (`read`, `write`).
func scopeCovers(_ granted: [String], _ wanted: String) -> Bool {
    func has(_ scope: String) -> Bool { granted.contains(scope) }
    return has(wanted) || has(String(wanted.split(separator: ":").first ?? ""))
        || (wanted == "write:follows" && has("follow")) || (wanted == "follow" && has("follow"))
}

/// Granular scopes when the server lists them all (or lists nothing), else the broad ones.
func chooseScope(_ metadata: JSON?) -> String {
    guard let supported = metadata?["scopes_supported"].array else { return mastodonGranularScope }
    let names = supported.compactMap(\.string)
    return mastodonGranularScope.split(separator: " ").allSatisfy { names.contains(String($0)) }
        ? mastodonGranularScope : mastodonBroadScope
}

extension MastodonBackend {
    private func register(endpoint: URL, scope: String) async throws -> ClientRegistration {
        let tokens = TokenClient(http: http)
        func attempt(_ scopes: String) async throws -> (response: HTTPResponse, result: JSON?) {
            try await tokens.request(
                endpoint,
                [
                    ("client_name", configuration.clientName),
                    ("redirect_uris", configuration.redirectURI),
                    ("scopes", scopes),
                    ("website", configuration.website),
                ]
            )
        }
        var used = scope
        var (response, result) = try await attempt(used)
        // An older or stricter server may not know the granular scopes.
        if !response.isOK, used == mastodonGranularScope, (400..<500).contains(response.status) {
            used = mastodonBroadScope
            (response, result) = try await attempt(used)
        }
        guard response.isOK, let clientID = result?["client_id"].string,
            let secret = result?["client_secret"].string
        else {
            throw Problem(
                .signIn,
                title: "Couldn’t register with your server",
                message: "Your server didn’t accept FediTap.",
                steps: "Try again in a moment. If it keeps happening, ask the server administrator.",
                detail: "HTTP \(response.status)"
            )
        }
        return ClientRegistration(
            clientID: clientID,
            clientSecret: secret,
            redirectURI: configuration.redirectURI,
            scope: used
        )
    }

    /// Whether the server says it no longer knows a saved app, asked by requesting a token for the app alone.
    /// A server that forgot it would otherwise refuse the sign-in on its own page every time. Only that exact
    /// answer counts: a server that is offline, slow or says anything else keeps the registration.
    private func forgotten(_ token: URL, _ client: ClientRegistration) async -> Bool {
        let fields = [
            ("grant_type", "client_credentials"), ("client_id", client.clientID),
            ("client_secret", client.clientSecret), ("redirect_uri", client.redirectURI),
            // One of the registered scopes, the least that has to be asked for.
            ("scope", client.scope.split(separator: " ").first.map(String.init) ?? ""),
        ]
        guard let (_, result) = try? await TokenClient(http: http).request(token, fields) else { return false }
        return result?["error"].string == "invalid_client"
    }

    /// The app registered on this server: reused when it fits and the server still knows it, else registered anew.
    private func app(origin: String, registration: URL, token: URL, scope: String) async throws -> ClientRegistration {
        let known = try await clients.client(for: origin)
        if let known, known.redirectURI == configuration.redirectURI, known.scope == scope,
            !(await forgotten(token, known))
        {
            return known
        }
        let client = try await register(endpoint: registration, scope: scope)
        try await clients.setClient(client, for: origin)
        return client
    }

    /// What the authorization request needs from this server: its addresses and a registered app.
    public func prepare(_ found: ServerFound) async throws -> PreparedSignIn {
        let origin = found.id.origin
        let (endpoints, metadata) = try await discovery.oauthEndpoints(
            origin: origin,
            fallback: ("\(origin)/oauth/authorize", "\(origin)/oauth/token"),
            apiOff: { Problem.unsupportedServer($0) }
        )
        let registration = homeEndpoint(metadata?["registration_endpoint"].string, origin: origin)
            ?? URL(string: "\(origin)/api/v1/apps")
        guard let registration else { throw Problem.unsupportedServer("No registration address.") }
        let client = try await app(
            origin: origin,
            registration: registration,
            token: endpoints.token,
            scope: chooseScope(metadata)
        )
        var extras = ["client_id": client.clientID, "scope": client.scope]
        if let lookup = found.lookup { extras["lookup"] = lookup.absoluteString }
        return PreparedSignIn(
            endpoints: SignInEndpoints(
                authorize: endpoints.authorize,
                token: endpoints.token,
                issuer: endpoints.issuer,
                requireIssuer: endpoints.requireIssuer,
                profile: found.profile,
                subject: found.id,
                serverOnly: found.serverOnly,
                extras: extras
            ),
            client: AuthorizationClient(clientID: client.clientID, redirectURI: configuration.redirectURI, scope: client.scope)
        )
    }

    private static func accountURI(_ profile: JSON?) -> String? {
        httpsURL(profile?["uri"].string ?? profile?["url"].string)?.absoluteString
    }

    private static let visibilities = Set(Visibility.allCases.map(\.rawValue))

    /// The account's own default for new posts, or `nil` when the server doesn't say.
    private static func privacy(_ profile: JSON?) -> Visibility? {
        profile?["source"]["privacy"].string.flatMap(Visibility.init(rawValue:))
    }

    /// The signed-in account as its server describes it, or `nil`.
    private func ownProfile(_ session: AccountSession) async throws -> JSON? {
        let response = try await api.call(session, "/api/v1/accounts/verify_credentials")
        return response.isOK ? response.json(limit: 20_000) : nil
    }

    /// Reads the photo and settings the server may change, with the saved token. It never renews it.
    public func refresh(session: AccountSession) async -> ProfileRefresh {
        let account = session.account
        let intents: [String: Account.Intent]?
        if let origin = httpsURL(account.id)?.origin {
            intents = await Intents.find(handle: account.handle, origin: origin, http: http)
        } else {
            intents = nil
        }
        guard let profile = try? await ownProfile(session), Self.accountURI(profile) == account.id else {
            return ProfileRefresh(intents: intents)
        }
        let limits = await readLimits(origin: account.home?.origin ?? "")
        return ProfileRefresh(
            avatar: .some(photoURL(profile["avatar_static"])),
            intents: intents,
            preferences: .init(visibility: Self.privacy(profile), limits: limits),
            complete: intents != nil
        )
    }

    /// Exchanges the code, checks who signed in and returns the account to save.
    public func complete(_ completion: SignInCompletion) async throws -> SignedIn {
        let endpoints = completion.endpoints
        let origin = completion.origin
        // The secret stays in the secret store, never in the pending sign-in.
        guard let client = try await clients.client(for: origin), !client.clientSecret.isEmpty,
            client.clientID == endpoints.extras["client_id"]
        else { throw Problem.signIn("FediTap isn’t registered on your server.") }
        let result = try await TokenClient(http: http).exchange(
            completion.tokenEndpoint,
            [
                ("client_id", client.clientID), ("client_secret", client.clientSecret),
                ("redirect_uri", client.redirectURI), ("code", completion.code),
                ("code_verifier", completion.codeVerifier),
            ]
        )
        let wanted = (endpoints.extras["scope"] ?? "").split(separator: " ").map(String.init)
        if let granted = result["scope"].string?.split(separator: " ").map(String.init) {
            let missing = wanted.filter { !scopeCovers(granted, $0) }
            if !missing.isEmpty {
                throw Problem(
                    .signIn,
                    title: "Sign-in needs more access",
                    message: "Your server allowed less than FediTap asked.",
                    steps: "Try again and approve every permission.",
                    detail: String("Missing: \(missing.joined(separator: " "))".prefix(300))
                )
            }
        }
        guard let credentials = accessCredentials(result) else {
            throw Problem.signIn("Your server sent no access token.")
        }
        guard let home = URL(string: origin) else { throw Problem.signIn("Your server’s address isn’t usable.") }
        let probe = AccountSession(account: Account(id: "", backend: Self.identifier, handle: "", home: home), credentials: credentials)
        let profile = try await ownProfile(probe)
        guard let uri = Self.accountURI(profile) else { throw Problem.signIn("Your server didn’t say who signed in.") }
        // Whoever the server signed in is saved, if it lives on this server; a reconnect needs the same one.
        if uri != (completion.expectedAccount ?? uri) || URL(string: uri)?.origin != origin {
            throw Problem(
                title: "Wrong account",
                message: "Your server signed you in as a different account.",
                detail: "Authorized: \(String(uri.prefix(200)))"
            )
        }
        let typed = uri == endpoints.subject.absoluteString
        let lookedUp = endpoints.extras["lookup"].flatMap(URL.init(string:)).flatMap {
            URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "resource" }?.value
        }
        let host = URL(string: uri)?.host ?? ""
        let handle = (typed ? parseHandle(lookedUp)?.handle : nil)
            ?? parseHandle("\(profile?["username"].string ?? "")@\(host)")?.handle
        guard let handle else { throw Problem.signIn("Your profile has no handle. Check it on your server.") }
        let account = Account(
            id: uri,
            backend: Self.identifier,
            handle: handle,
            avatar: photoURL(profile?["avatar_static"] ?? .null),
            home: home,
            tokenEndpoint: completion.tokenEndpoint,
            clientID: client.clientID,
            visibility: Self.privacy(profile),
            limits: await readLimits(origin: origin)
        )
        return SignedIn(account: account, credentials: credentials, client: client)
    }
}
