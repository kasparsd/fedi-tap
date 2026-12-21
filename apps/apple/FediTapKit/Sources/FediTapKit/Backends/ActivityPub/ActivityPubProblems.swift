import Foundation

private let fediverseLinks =
    "FediTap opens posts and profiles from Mastodon, WordPress and other ActivityPub servers. Check the link, or open it in your browser to see what it is."

private let wordPressSetting =
    "On WordPress, turn on Settings › ActivityPub › Advanced › ActivityPub API."

extension Problem {
    /// The server has no ActivityPub client API.
    static func apiOff(
        _ detail: String,
        steps: String = "Ask the site administrator to turn it on. \(wordPressSetting)"
    ) -> Problem {
        Problem(
            .unsupportedServer,
            title: "Server not supported",
            message: "It has no ActivityPub API.",
            steps: steps,
            help: URL(string: "https://activitypub.blog/2026/04/22/8-1-0-by-the-numbers/")
                .map { HelpLink(url: $0, text: "WordPress setup instructions") },
            detail: detail
        )
    }

    /// The link answered, but not with ActivityPub data: most likely an ordinary web page.
    static func notFediverse(_ target: String, detail: String? = nil) -> Problem {
        Problem(
            .notFound,
            title: "Not a Fediverse post or profile",
            message: "The link answered, but not with ActivityPub data. It may be an ordinary web page.",
            steps: fediverseLinks,
            detail: detail,
            postLink: URL(string: target),
            viewLink: URL(string: target)
        )
    }

    /// It is Fediverse data, but of a kind FediTap can't act on (a collection, an activity …).
    static func otherKind(_ target: String, kind: String?) -> Problem {
        Problem(
            .notFound,
            title: "This isn’t a post or profile",
            message: "It is a Fediverse \(kind.map { "“\($0)”" } ?? "item"), not a post or a profile.",
            steps: fediverseLinks,
            detail: kind.map { "Type: \($0)" },
            viewLink: URL(string: target)
        )
    }

    /// An empty draft.
    static func nothingToSend() -> Problem {
        Problem(title: "Nothing to Post", message: "Write something first.")
    }
}
