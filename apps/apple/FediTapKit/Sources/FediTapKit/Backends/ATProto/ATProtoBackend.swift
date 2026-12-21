import Foundation

/// The atproto backend (Bluesky and other servers speaking atproto): a skeleton.
///
/// What is here is the shape: identity by DID, `at://` parsing, capabilities, and claims and discovery
/// from the head tags of a web page. Every call that needs an atproto server is a stub that says so;
/// `docs/plans/atproto.md` has the plan for them (public AppView reads, OAuth with PKCE, PAR and DPoP, and
/// records written to the account's own server).
public struct ATProtoBackend: Backend {
    /// The `Account.backend` value of its accounts. An atproto account's `id` is its DID.
    public static let identifier = "atproto"

    public var type: String { Self.identifier }

    let http: any HTTPClient

    public init(http: any HTTPClient) {
        self.http = http
    }

    /// Everything on Bluesky is public, a post is 300 graphemes, and there are no bookmarks until the
    /// lexicon is stable.
    public func capabilities(for account: Account) -> Capabilities {
        Capabilities(
            actions: [.like, .repost, .reply, .follow],
            visibilities: [.public],
            // TODO(atproto): images go up as blobs; see docs/plans/atproto.md for the limits to confirm.
            maxImages: 4,
            characterLimit: atprotoMaxGraphemes,
            counting: .graphemes,
            languages: composerLanguages
        )
    }

    /// An account is sound when it is named by its DID: its server and tokens belong to the OAuth client.
    ///
    /// JS differs: `valid(account, origin)` in `src/lib` is handed `httpsUrl(actorId).origin` and checks the
    /// account's addresses against it. A DID is not an HTTPS address and has no origin, and an atproto
    /// account's server (its PDS) can change while the DID stays. So there is no origin check here: the
    /// form of the DID is the whole test, and `Backend.valid` takes the account alone.
    public func valid(_ account: Account) -> Bool {
        account.id.hasPrefix("did:") && atIdentifier(account.id) != nil
    }

    // MARK: Without an account

    /// The profile and post links of a web client, and `at://` addresses.
    public func claims(_ link: URL) -> Bool { parseAtLink(link.absoluteString) != nil }

    public func preview(_ link: URL) async throws -> Target {
        // TODO(atproto): read the profile and post from the public AppView. See docs/plans/atproto.md,
        // "Read before sign-in comes first".
        throw Self.notBuilt("Reading a Bluesky link")
    }

    /// Reads a web page that names its Bluesky post, when no backend claimed it by address: the post
    /// `<meta name="at:alternate">` names, or for a front page that names only its publication, the account
    /// that publishes it. `nil` when the page names nothing or can't be read.
    ///
    /// The target is built from the address alone (its DID and record), so the text, handle and `cid` stay
    /// empty until the AppView read exists. TODO(atproto): fill them in (docs/plans/atproto.md).
    public func discover(_ link: URL) async throws -> Target? {
        guard let read = await readPage(link, http: http) else { return nil }
        let records = pageRecords(read.tags)
        if let post = AtURI(records.alternate), post.collection == atPostCollection {
            return Target(
                id: post.uri,
                link: read.page,
                outbox: post.did,
                author: post.did,
                visibility: .public,
                extras: ["needsLookup": "true"]
            )
        }
        if records.document != nil {
            // TODO(atproto): follow the document's `bskyPostRef` to its companion Bluesky post.
            throw Problem(
                title: "No Bluesky post to act on",
                message: "This page is published to atproto, but not shared as a Bluesky post."
            )
        }
        if let publication = AtURI(records.publication) {
            return Target(
                id: publication.did,
                link: read.page,
                outbox: publication.did,
                author: publication.did,
                isActor: true,
                extras: ["needsLookup": "true"]
            )
        }
        return nil
    }

    // MARK: With an account (stubs)

    public func resolve(_ link: URL, session: AccountSession) async throws -> Target {
        throw Self.notBuilt("Opening a Bluesky link")
    }

    public func act(_ action: Action, on target: Target, session: AccountSession) async throws -> ActionResult {
        // TODO(atproto): like, repost and follow create records on the account's own server (`cid` of the
        // target is needed); see docs/plans/atproto.md.
        throw Self.notBuilt("\(action.idle) on Bluesky")
    }

    public func undo(_ result: ActionResult, session: AccountSession) async throws {
        // TODO(atproto): undoing deletes the record by its key, which `act` keeps in `details`.
        throw Self.notBuilt("Undoing on Bluesky")
    }

    public func compose(_ draft: Draft, session: AccountSession) async throws -> ActionResult {
        // TODO(atproto): new post and reply (`root` and `parent`), facets (`richTextFacets`), images and language.
        throw Self.notBuilt("Posting to Bluesky")
    }

    public func renew(account: Account, credentials: Credentials, client: ClientRegistration?) async throws -> Credentials {
        // TODO(atproto): refresh tokens rotate and are single-use; DPoP proofs are signed with a key in the Secure Enclave.
        throw Self.notBuilt("Renewing a Bluesky session")
    }

    // MARK: Sign-in (stubs)

    public func prepare(_ found: ServerFound) async throws -> PreparedSignIn {
        // TODO(atproto): OAuth with PKCE, PAR and DPoP from a handle or DID; see docs/plans/atproto.md.
        throw Self.notBuilt("Signing in to Bluesky")
    }

    public func complete(_ completion: SignInCompletion) async throws -> SignedIn {
        throw Self.notBuilt("Signing in to Bluesky")
    }

    static func notBuilt(_ what: String) -> Problem {
        Problem(
            .other,
            title: "Not Available Yet",
            message: "\(what) isn’t built yet.",
            detail: "TODO(atproto): see docs/plans/atproto.md"
        )
    }
}
