/// ActivityStreams names and media types shared by the Fediverse backends.
enum Fediverse {
    static let activityStreams = "https://www.w3.org/ns/activitystreams"
    static let publicAudience = "\(activityStreams)#Public"
    static let activityType = "application/ld+json; profile=\"\(activityStreams)\""
    static let actorTypes: Set<String> = ["Person", "Service", "Group", "Organization", "Application"]
    static let actorAccept = "application/activity+json, application/ld+json; profile=\"\(activityStreams)\""
    /// For reading a server with no account: the plain media type.
    static let publicAccept = "application/activity+json"
    static let webfingerAccept = "application/jrd+json, application/json"
    /// The OAuth scope the ActivityPub API is asked for.
    static let scope = "read write"
}
