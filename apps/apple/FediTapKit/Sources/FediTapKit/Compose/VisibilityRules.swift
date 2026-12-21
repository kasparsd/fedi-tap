/// The narrower of two visibilities, as Mastodon's own composer picks for a reply: never wider than the
/// post it answers, and never wider than the account's own setting. One that is missing doesn't count.
public func stricterVisibility(_ first: Visibility?, _ second: Visibility?) -> Visibility? {
    let rank = { (value: Visibility?) in value?.narrowness ?? -1 }
    return rank(first) >= rank(second) ? (first ?? second) : second
}

/// The visibility to use when `wanted` was chosen (now or for an earlier post) and `allowed` is what can
/// be sent: `wanted` itself, else the widest allowed one that is narrower, else `nil`, as a post is never
/// shown to more people than were chosen without asking. Nothing wanted is `fallback`.
public func usableVisibility(
    _ wanted: Visibility?,
    allowed: [Visibility],
    fallback: Visibility?
) -> Visibility? {
    guard let wanted else { return fallback }
    return Visibility.allCases.filter { $0.narrowness >= wanted.narrowness }.first { allowed.contains($0) }
}

/// What a reply can be sent as: where it starts (`fallback`, already the narrower of the post's and the
/// account's setting) and, of what the API sends, whatever is no wider than the post it answers.
public func replyChoices(post: Visibility?, fallback: Visibility, allowed: [Visibility]) -> [Visibility] {
    Visibility.allCases.filter { value in
        value == fallback
            || (post.map { value.narrowness >= $0.narrowness } == true && allowed.contains(value))
    }
}
