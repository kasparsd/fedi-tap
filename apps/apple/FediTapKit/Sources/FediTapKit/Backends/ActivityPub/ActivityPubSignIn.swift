import Foundation

extension ActivityPubBackend {
    /// What the authorization request needs from this server, found from the profile. A server named
    /// without an account has no actor: its addresses come from its OAuth metadata alone and the account is
    /// whoever the token response names.
    public func prepare(_ found: ServerFound) async throws -> PreparedSignIn {
        let origin = found.id.origin
        if !found.serverOnly, let document = found.document { _ = try actorSettings(document, origin: origin) }
        let named = found.serverOnly
            ? (authorize: String?.none, token: String?.none)
            : (
                authorize: found.document?["endpoints"]["oauthAuthorizationEndpoint"].string,
                token: found.document?["endpoints"]["oauthTokenEndpoint"].string
            )
        let (endpoints, _) = try await discovery.oauthEndpoints(
            origin: origin,
            named: named,
            apiOff: { Problem.apiOff($0) }
        )
        var extras: [String: String] = [:]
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
            client: AuthorizationClient(
                clientID: configuration.clientID,
                redirectURI: configuration.redirectURI,
                scope: Fediverse.scope
            )
        )
    }

    /// The address of the account's photo now, from its public profile.
    func profilePhoto(of account: Account) async throws -> URL? {
        guard let url = URL(string: account.id) else { throw Problem(title: "Not an account", message: "No profile address.") }
        let (actor, id) = try await discovery.fetchActor(url)
        guard id.absoluteString == account.id, let actor else {
            throw Problem(title: "Not this account", message: "The profile is another account’s.")
        }
        return photoURL(actor["icon"])
    }

    /// Exchanges the code and returns the account to save: whichever account of this server signed in.
    public func complete(_ completion: SignInCompletion) async throws -> SignedIn {
        let endpoints = completion.endpoints
        let typed = endpoints.serverOnly ? nil : try await discovery.fetchActor(completion.profile)
        if let typed, typed.id != endpoints.subject {
            throw Problem.signIn("The profile changed during sign-in.")
        }
        let result = try await TokenClient(http: http).exchange(
            completion.tokenEndpoint,
            [
                ("client_id", configuration.clientID),
                ("redirect_uri", configuration.redirectURI),
                ("code", completion.code),
                ("code_verifier", completion.codeVerifier),
            ],
            missing: Problem.apiOff("The token endpoint answered HTTP 404.")
        )
        let named = result["activitypub_actor_id"].string ?? result["me"].string
        let signedAs = named == nil ? typed?.id : httpsURL(named)
        guard let signedAs else { throw Problem.signIn("Your server didn’t say who signed in.") }
        // A reconnect needs the same account; adding one takes any account on this server.
        if signedAs.origin != completion.origin
            || (completion.expectedAccount != nil && signedAs.absoluteString != completion.expectedAccount)
        {
            throw Problem(
                title: "Wrong account",
                message: "Your server signed you in as a different account.",
                detail: "Authorized: \(String((named ?? "").prefix(200)))"
            )
        }
        let same = signedAs == typed?.id
        let (document, id) = if same, let typed { typed } else { try await discovery.fetchActor(signedAs) }
        guard id == signedAs, let document else { throw Problem.signIn("The profile changed during sign-in.") }
        let fields = try actorSettings(document, origin: completion.origin)
        let lookedUp = endpoints.extras["lookup"].flatMap(URL.init(string:)).flatMap {
            URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "resource" }?.value
        }
        let handle = parseHandle(document["webfinger"].string)?.handle
            ?? (same ? parseHandle(lookedUp)?.handle : nil)
            ?? parseHandle("\(document["preferredUsername"].string ?? "")@\(id.host ?? "")")?.handle
        guard let handle else { throw Problem.signIn("Your profile has no handle. Check it on your server.") }
        guard let credentials = renewableCredentials(result) else {
            throw Problem.signIn(
                "Your server sent no renewable token.",
                detail: "Update your ActivityPub plugin or server."
            )
        }
        let account = Account(
            id: id.absoluteString,
            backend: Self.identifier,
            handle: handle,
            avatar: photoURL(document["icon"]),
            home: URL(string: completion.origin),
            tokenEndpoint: completion.tokenEndpoint,
            clientID: configuration.clientID,
            details: ["outbox": fields.outbox, "proxy": fields.proxy, "followers": fields.followers]
        )
        return SignedIn(account: account, credentials: credentials)
    }
}
