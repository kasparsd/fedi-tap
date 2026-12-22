import Foundation

/// The backends in the order they are asked.
///
/// Order matters twice: a link is claimed by the first backend that claims it (a catch-all goes last of
/// those that claim), and a server is detected by the first that detects it (a site with two APIs answers
/// both, and the one listed first wins). `Backends.standard` is the one place that lists them.
public struct BackendRegistry: Sendable {
    /// The backends, in order.
    public let backends: [any Backend]

    public init(_ backends: [any Backend]) {
        self.backends = backends
    }

    /// The backend an account signed in with, or `nil` when the saved account has no known type.
    public func backend(for account: Account?) -> (any Backend)? {
        guard let account else { return nil }
        return backend(type: account.backend)
    }

    /// The backend with this `type`.
    public func backend(type: String) -> (any Backend)? {
        backends.first { $0.type == type }
    }

    /// What the account can do, or `nil` when its backend is unknown.
    public func capabilities(for account: Account) -> Capabilities? {
        backend(for: account)?.capabilities(for: account)
    }

    /// True when the account's server offers `action` (bookmarks, say).
    public func can(_ account: Account?, _ action: Action) -> Bool {
        guard let account, let backend = backend(for: account) else { return false }
        return backend.capabilities(for: account).can(action)
    }

    /// Which backend holds a server a person named: the first whose `detects` says yes.
    public func detect(_ found: ServerFound) async throws -> any Backend {
        for backend in backends where await backend.detects(found) {
            return backend
        }
        throw Problem.unsupportedServer("No supported API answered.")
    }

    /// Reads a shared link with no account, through the backend that claims it. A link that backend can't
    /// read may still be a web page that names its record on another network (a blog post published to
    /// two), so each other backend's `discover` is asked; the claimant's own failure is reported if none knows.
    public func previewLink(_ link: URL) async throws -> Target {
        guard let reader = backends.first(where: { $0.claims(link) }) else {
            throw Problem.linkNotFound(link.absoluteString, detail: "No integration reads this kind of link.")
        }
        do {
            return try await reader.preview(link)
        } catch {
            for backend in backends where backend.type != reader.type {
                if let found = try? await backend.discover(link) { return found }
            }
            throw error
        }
    }

    /// Opens a link through the account's server, and when the server can't, asks the link itself what it
    /// is. Some sites answer only to a special `Accept` and name the post by another address (`manton.org`
    /// for `www.manton.org`), and the server may find that address where it couldn't find the one shared.
    /// The first failure is the one reported when that doesn't help either.
    public func openLink(_ link: URL, session: AccountSession) async throws -> Target {
        guard let backend = backend(for: session.account) else {
            throw Problem(title: "Account not supported", message: "This account’s kind isn’t known to this version.")
        }
        return try await FediTapKit.openLink(
            link,
            resolve: { try await backend.resolve($0, session: session) },
            canonicalOf: { link in
                for backend in backends {
                    if let canonical = await backend.canonicalLink(of: link) { return canonical }
                }
                return nil
            }
        )
    }
}

/// Opens a link with `resolve`, and when that fails with a link the server couldn't find, retries with
/// the address the link names itself by (`canonicalOf`). A session that ended, a cancelled lookup or a
/// timeout is not a link the server couldn't find.
public func openLink(
    _ link: URL,
    resolve: @Sendable (URL) async throws -> Target,
    canonicalOf: @Sendable (URL) async -> URL?
) async throws -> Target {
    do {
        return try await resolve(link)
    } catch let failure {
        guard let problem = failure as? Problem, !problem.sessionEnded else { throw failure }
        guard let canonical = await canonicalOf(link), canonical != link else { throw failure }
        do {
            return try await resolve(canonical)
        } catch {
            throw failure
        }
    }
}
