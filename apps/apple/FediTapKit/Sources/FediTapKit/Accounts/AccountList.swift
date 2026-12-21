import Foundation

/// The saved accounts and which one is current, in the order the interface shows them.
///
/// This is what syncs between devices. Ported from `accounts.js`: the current account, the order of the
/// others, and what happens to the order when one is chosen.
public struct AccountList: Sendable, Codable, Hashable {
    /// The accounts in the order they were added.
    public var accounts: [Account]
    /// The account in use (`Account.id`).
    public var selectedID: String?
    /// The order of the other accounts, as saved. Accounts it doesn't know yet follow.
    public var others: [String]

    public init(accounts: [Account] = [], selectedID: String? = nil, others: [String] = []) {
        self.accounts = accounts
        self.selectedID = selectedID
        self.others = others
    }

    /// The account with this ID.
    public func account(_ id: String) -> Account? { accounts.first { $0.id == id } }

    /// The account in use: the selected one, else the first saved.
    public var currentID: String? {
        if let selectedID, accounts.contains(where: { $0.id == selectedID }) { return selectedID }
        return accounts.first?.id
    }

    /// The other accounts in order: as saved, then any the saved order doesn't know yet.
    public var otherIDs: [String] {
        let current = currentID
        var seen = Set<String>()
        let known = (others + accounts.map(\.id)).filter { seen.insert($0).inserted }
        return known.filter { id in id != current && accounts.contains { $0.id == id } }
    }

    /// At most this many of the others are circles in a compact header; beyond it, two circles and "+N".
    public static let mostCircles = 3

    /// Which of the others are circles, and which wait behind "+N".
    public static func headerSplit(_ others: [String]) -> (shown: [String], hidden: [String]) {
        let count = others.count > mostCircles ? mostCircles - 1 : others.count
        return (Array(others.prefix(count)), Array(others.dropFirst(count)))
    }

    /// Makes an account current. The previous one takes its place among the others, so switching back is
    /// the same spot. When the chosen one was behind "+N", the previous one takes the first circle and
    /// that circle's account goes behind "+N".
    public mutating func select(_ id: String) {
        let previous = currentID
        var others = otherIDs
        if let previous, previous != id, let from = others.firstIndex(of: id) {
            if from < Self.headerSplit(others).shown.count {
                others[from] = previous
            } else {
                let first = others[0]
                others[0] = previous
                others[from] = first
            }
        }
        self.others = others
        selectedID = id
    }
}
