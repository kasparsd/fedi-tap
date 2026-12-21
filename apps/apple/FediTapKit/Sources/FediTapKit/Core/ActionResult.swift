/// What a finished action says about itself: enough to undo it.
public struct ActionResult: Sendable, Codable, Hashable {
    /// What was done.
    public var action: Action
    /// True when pressing again can undo it (a sent reply or post can't be).
    public var undoable: Bool
    /// What undoing needs, which only the backend that made it reads (an activity ID, a record key).
    public var details: JSON

    public init(action: Action, undoable: Bool, details: JSON = .null) {
        self.action = action
        self.undoable = undoable
        self.details = details
    }
}

/// One post in an author's own list, as plain text.
public struct OutboxItem: Sendable, Codable, Hashable, Identifiable {
    public var id: String
    public var name: String
    public var excerpt: String
    public var date: String

    public init(id: String, name: String = "", excerpt: String, date: String = "") {
        self.id = id
        self.name = name
        self.excerpt = excerpt
        self.date = date
    }
}

/// A page of an author's posts. `next` is the cursor for the page after, or `nil` at the end.
public struct OutboxPage: Sendable, Codable, Hashable {
    public var items: [OutboxItem]
    public var next: String?

    public init(items: [OutboxItem], next: String? = nil) {
        self.items = items
        self.next = next
    }
}

/// What identifies a finished action: account, target and kind. Following goes to the author, so it is
/// keyed by the author, not the post.
///
/// JS differs for a follow with no verified author: `backend.js` writes the template with `undefined`
/// (`"me undefined follow"`). Swift uses an empty string (`"me  follow"`), because it has no `undefined`.
/// A follow with no author can't be done (the backends refuse it), so the key is never used for a real one.
/// Every other key is the same as in JS.
public func activityKey(accountID: String, target: Target, action: Action) -> String {
    "\(accountID) \(action == .follow ? (target.author ?? "") : target.id) \(action.rawValue)"
}
