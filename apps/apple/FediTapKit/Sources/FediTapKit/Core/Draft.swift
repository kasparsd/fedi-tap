import Foundation

/// An image attached to a draft.
public struct DraftImage: Sendable, Codable, Hashable {
    public var data: Data
    public var filename: String
    /// The media type: `image/png`.
    public var mimeType: String
    /// The image description (alt text). Asked for, never required.
    public var altText: String

    public init(data: Data, filename: String = "", mimeType: String, altText: String = "") {
        self.data = data
        self.filename = filename
        self.mimeType = mimeType
        self.altText = altText
    }
}

/// What the composer sends: a new post or a reply.
public struct Draft: Sendable, Codable, Hashable {
    public var text: String
    /// An ISO 639-1 code, or empty.
    public var language: String
    public var images: [DraftImage]
    /// The post being answered, or `nil` for a new post.
    public var reply: Target?
    /// Who can see it. For a reply, never wider than the post it answers.
    public var visibility: Visibility?
    /// A profile to mention explicitly in a new post.
    public var profile: Target?
    /// Sent with the post so that sending the same draft twice can't post it twice.
    public var idempotencyKey: String?

    public init(
        text: String = "",
        language: String = "",
        images: [DraftImage] = [],
        reply: Target? = nil,
        visibility: Visibility? = nil,
        profile: Target? = nil,
        idempotencyKey: String? = nil
    ) {
        self.text = text
        self.language = language
        self.images = images
        self.reply = reply
        self.visibility = visibility
        self.profile = profile
        self.idempotencyKey = idempotencyKey
    }
}

/// A post that has been sent for sending but not finished: kept so the next launch can finish it and
/// list it in Recent. (Not to be confused with `Backend.outbox`, an author's own posts.)
public struct PendingPost: Sendable, Codable, Hashable, Identifiable {
    public enum State: String, Sendable, Codable, Hashable {
        case waiting
        case sending
        case failed
    }

    public var id: UUID
    /// The account it goes from (`Account.id`).
    public var accountID: String
    public var draft: Draft
    public var created: Date
    public var state: State
    /// The last failure, as the notice's status ("Couldn't Send Reply"), when `state` is `.failed`.
    public var failure: String?

    public init(
        id: UUID = UUID(),
        accountID: String,
        draft: Draft,
        created: Date = Date(),
        state: State = .waiting,
        failure: String? = nil
    ) {
        self.id = id
        self.accountID = accountID
        self.draft = draft
        self.created = created
        self.state = state
        self.failure = failure
    }
}
