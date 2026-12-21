/// Something a person can do to a post or a profile, or write.
public enum Action: String, Sendable, Codable, Hashable, CaseIterable {
    case like
    case repost
    case bookmark
    case reply
    case follow
    /// Writing a new post (never offered on a card; the composer sends it).
    case post

    /// The button label while it is not done: "Like".
    public var idle: String {
        switch self {
        case .like: "Like"
        case .repost: "Repost"
        case .bookmark: "Bookmark"
        case .reply: "Reply"
        case .follow: "Follow"
        case .post: "New Post"
        }
    }

    /// The label of a button that is on, which is pressed again to undo it. `nil` for what can't be undone.
    public var done: String? {
        switch self {
        case .like: "Liked"
        case .repost: "Reposted"
        case .bookmark: "Bookmarked"
        case .follow: "Follow Requested"
        case .reply, .post: nil
        }
    }

    /// The label while it is being sent.
    public var doing: String {
        switch self {
        case .like: "Liking…"
        case .repost: "Reposting…"
        case .bookmark: "Saving…"
        case .follow: "Sending…"
        case .reply, .post: "Posting…"
        }
    }

    /// What happened, for VoiceOver and the results list ("Liked", "Reply Sent").
    public var sent: String {
        switch self {
        case .like: "Liked"
        case .repost: "Reposted"
        case .bookmark: "Bookmarked"
        case .reply: "Reply Sent"
        case .follow: "Follow Requested"
        case .post: "Posted"
        }
    }

    /// What happened when it was undone.
    public var undone: String? {
        switch self {
        case .like: "Like Undone"
        case .repost: "Repost Undone"
        case .bookmark: "Bookmark Removed"
        case .follow: "Follow Undone"
        case .reply, .post: nil
        }
    }

    /// The status of a failed attempt, as a Title Case fragment: "Couldn't Like".
    public var failed: String {
        switch self {
        case .like: "Couldn’t Like"
        case .repost: "Couldn’t Repost"
        case .bookmark: "Couldn’t Bookmark"
        case .reply: "Couldn’t Send Reply"
        case .follow: "Couldn’t Follow"
        case .post: "Couldn’t Post"
        }
    }

    /// True for the four actions that are toggles (the others are written, not toggled).
    public var isToggle: Bool { done != nil }
}
