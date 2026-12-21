import Foundation

/// Building the activities and notes the ActivityPub client API takes.
enum Activities {
    /// Blank lines separate paragraphs, single newlines become line breaks, and every character is escaped.
    static func replyHTML(_ text: String) -> String {
        paragraphs(text).map { paragraph in
            let escaped = paragraph
                .replacingOccurrences(of: "&", with: "&amp;")
                .replacingOccurrences(of: "<", with: "&lt;")
                .replacingOccurrences(of: ">", with: "&gt;")
            return "<p>\(escaped.replacingOccurrences(of: "\n", with: "<br>"))</p>"
        }.joined()
    }

    private static func paragraphs(_ text: String) -> [String] {
        let normalised = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        return normalised.split(separator: #/\n\s*\n/#).map { String($0).trimmed }.filter { !$0.isEmpty }
    }

    struct Addressing {
        var to: [String]
        var cc: [String]
        var json: [String: JSON] { ["to": .array(to.map(JSON.string)), "cc": .array(cc.map(JSON.string))] }
    }

    /// A reply reaches the people the post reached, never more: public to the public, unlisted to the
    /// followers with the public only on cc, followers-only to the followers, direct to the author alone.
    /// Whatever can't be addressed that way is refused rather than widened.
    static func replyAddressing(_ visibility: Visibility?, author: String?, followers: String?) throws -> Addressing {
        let mentioned = author.map { [$0] } ?? []
        let publicAudience = Fediverse.publicAudience
        switch visibility {
        case .public?: return Addressing(to: [publicAudience], cc: mentioned)
        case .unlisted? where followers != nil:
            return Addressing(to: [followers ?? ""], cc: [publicAudience] + mentioned)
        case .private? where followers != nil:
            return Addressing(to: [followers ?? ""], cc: mentioned)
        case .direct? where author != nil:
            return Addressing(to: [author ?? ""], cc: [])
        default:
            throw Problem(
                title: "Can’t Reply",
                message: "FediTap can’t tell who may see this post, so it won’t reply to it."
            )
        }
    }

    /// Who a new post goes to: public to the public with the followers on cc; unlisted to the followers
    /// with the public on cc; followers only to the followers. "Mentioned people only" needs recipients a
    /// new post doesn't have, and a post to followers needs the followers' address, so they are refused.
    static func postAddressing(_ visibility: Visibility, followers: String?) throws -> Addressing {
        let publicAudience = Fediverse.publicAudience
        switch visibility {
        case .public: return Addressing(to: [publicAudience], cc: followers.map { [$0] } ?? [])
        case .unlisted where followers != nil: return Addressing(to: [followers ?? ""], cc: [publicAudience])
        case .private where followers != nil: return Addressing(to: [followers ?? ""], cc: [])
        default:
            throw Problem(title: "Can’t Post", message: "FediTap can’t address a post that way on this server.")
        }
    }

    /// The activity for like, repost or follow.
    static func make(_ action: Action, target: Target, account: Account) throws -> JSON {
        let context = ("@context", JSON.string(Fediverse.activityStreams))
        func object(_ members: [String: JSON]) -> JSON {
            var all = members
            all[context.0] = context.1
            return .object(all)
        }
        func list(_ values: [String]) -> JSON { .array(values.map(JSON.string)) }
        if action == .follow {
            guard let author = target.author else {
                throw Problem(title: "Can’t Follow", message: "The author couldn’t be verified, so there is no one to follow.")
            }
            return object(["type": "Follow", "object": .string(author), "to": list([author])])
        }
        if target.isActor {
            throw Problem(title: "Can’t Do That", message: "Only Follow is available for a profile.")
        }
        let audience = Fediverse.publicAudience
        switch action {
        case .like:
            let to = target.author.map { [$0] } ?? [audience]
            let cc = target.author == nil ? [] : [audience]
            return object(["type": "Like", "object": .string(target.id), "to": list(to), "cc": list(cc)])
        case .repost:
            return object([
                "type": "Announce", "object": .string(target.id), "to": list([audience]),
                "cc": list(account.details["followers"].map { [$0] } ?? []),
            ])
        default:
            throw Problem(title: "Can’t Do That", message: "This action isn’t available on this server.")
        }
    }

    /// A reply names its author separately from the text. A post written from a profile can explicitly
    /// mention that profile without being a reply. The language, when set, is the key of `contentMap`.
    static func note(_ draft: Draft, account: Account) throws -> JSON {
        guard !draft.text.trimmed.isEmpty else { throw Problem.nothingToSend() }
        let followers = account.details["followers"]
        let reply = draft.reply
        let profile = draft.profile.flatMap { $0.isActor && hasMention(draft.text, handle: $0.mention) ? $0 : nil }
        let recipient = reply ?? profile
        let author = recipient?.author
        var addressing = if let reply {
            try replyAddressing(draft.visibility ?? reply.visibility, author: author, followers: followers)
        } else {
            try postAddressing(draft.visibility ?? .public, followers: followers)
        }
        if reply == nil, let author, !addressing.cc.contains(author) { addressing.cc.append(author) }
        let content = JSON.string(replyHTML(draft.text))
        var note: [String: JSON] = ["type": "Note", "content": content]
        note.merge(addressing.json) { _, new in new }
        if let reply { note["inReplyTo"] = .string(reply.id) }
        if !draft.language.isEmpty { note["contentMap"] = .object([draft.language: content]) }
        if let author, let recipient {
            note["tag"] = [["type": "Mention", "href": .string(author), "name": .string(recipient.mention)]]
        }
        var create: [String: JSON] = [
            "@context": .string(Fediverse.activityStreams), "type": "Create", "object": .object(note),
        ]
        create.merge(addressing.json) { _, new in new }
        return .object(create)
    }
}
