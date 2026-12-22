import Foundation
import Testing

@testable import FediTapKit

// Ported from `src/lib/activitypub/activity.test.js`, `discovery.test.js` and `signin.test.js`.

private let author = "https://social.example/users/dana"
private let publicAudience = Fediverse.publicAudience
private let followers = "https://home.example/users/me/followers"

private func post(
    visibility: Visibility? = .public,
    author: String? = "https://social.example/users/dana",
    isActor: Bool = false
) -> Target {
    Target(
        id: isActor ? "https://social.example/users/dana" : "https://social.example/notes/1",
        author: author,
        mention: "@dana@social.example",
        isActor: isActor,
        visibility: visibility
    )
}

private func strings(_ value: JSON) -> [String] { value.list.compactMap(\.string) }

@Suite("ActivityPub reply HTML and mentions")
struct ActivityPubHTMLTests {
    @Test func escapesMarkupAndTurnsNewlinesIntoBreaksAndParagraphs() {
        #expect(Activities.replyHTML("a <b>&\nc\n\nd") == "<p>a &lt;b&gt;&amp;<br>c</p><p>d</p>")
    }

    @Test func dropsEmptyInput() {
        #expect(Activities.replyHTML(" \n\n ") == "")
    }

    @Test func readsWindowsAndOldMacLineEndings() {
        #expect(Activities.replyHTML("a\r\nb\r\n\r\nc") == "<p>a<br>b</p><p>c</p>")
        #expect(Activities.replyHTML("a\rb") == "<p>a<br>b</p>")
    }

    @Test func keepsAHandleThatAlreadyStartsWithAt() {
        #expect(ActivityStreams.mention(handle: "@dana@social.example", authorID: author) == "@dana@social.example")
    }

    @Test func buildsAMentionFromTheAuthorsAddress() {
        #expect(ActivityStreams.mention(handle: "social.example", authorID: "https://social.example/@dana") == "@dana@social.example")
    }
}

@Suite("ActivityPub activities")
struct ActivityPubActivityTests {
    let account = Fixture.activityPubAccount()
    let bare = Account(id: Fixture.actorID, backend: ActivityPubBackend.identifier, handle: "me@home.example")

    func note(_ draft: Draft, _ who: Account? = nil) throws -> JSON { try Activities.note(draft, account: who ?? account) }

    @Test func likesAPostAddressedToItsAuthor() throws {
        let like = try Activities.make(.like, target: post(), account: account)
        #expect(like["@context"].string == Fediverse.activityStreams)
        #expect(like["type"].string == "Like")
        #expect(like["object"].string == "https://social.example/notes/1")
        #expect(strings(like["to"]) == [author])
        #expect(strings(like["cc"]) == [publicAudience])
    }

    @Test func likesToThePublicWhenTheAuthorIsUnknown() throws {
        let like = try Activities.make(.like, target: post(author: nil), account: account)
        #expect(strings(like["to"]) == [publicAudience])
        #expect(strings(like["cc"]).isEmpty)
    }

    @Test func repostsToThePublicAndTheFollowers() throws {
        let announce = try Activities.make(.repost, target: post(), account: account)
        #expect(announce["type"].string == "Announce")
        #expect(strings(announce["to"]) == [publicAudience])
        #expect(strings(announce["cc"]) == [followers])
        #expect(strings(try Activities.make(.repost, target: post(), account: bare)["cc"]).isEmpty)
    }

    @Test func followsTheVerifiedAuthor() throws {
        let follow = try Activities.make(.follow, target: post(), account: account)
        #expect(follow["type"].string == "Follow")
        #expect(follow["object"].string == author)
        #expect(strings(follow["to"]) == [author])
    }

    @Test func refusesAFollowWithoutAVerifiedAuthorAndALikeOnAProfile() {
        #expect(throws: Problem.self) { try Activities.make(.follow, target: post(author: nil), account: account) }
        #expect(throws: Problem.self) { try Activities.make(.like, target: post(isActor: true), account: account) }
        #expect(throws: Problem.self) { try Activities.make(.bookmark, target: post(), account: account) }
    }

    @Test func repliesPubliclyAndTagsTheAuthorWithoutChangingTheWords() throws {
        let create = try note(Draft(text: "Hello", language: "en", reply: post()))
        #expect(create["type"].string == "Create")
        #expect(strings(create["to"]) == [publicAudience])
        #expect(strings(create["cc"]) == [author])
        let object = create["object"]
        #expect(object["inReplyTo"].string == "https://social.example/notes/1")
        #expect(object["content"].string == "<p>Hello</p>")
        #expect(object["contentMap"] == ["en": "<p>Hello</p>"])
        #expect(object["tag"] == [["type": "Mention", "href": .string(author), "name": "@dana@social.example"]])
    }

    @Test func keepsAReplyNoMoreVisibleThanThePostItAnswers() throws {
        func reply(_ visibility: Visibility) throws -> JSON {
            try note(Draft(text: "Hi", reply: post(visibility: visibility)))["object"]
        }
        let open = try reply(.public)
        #expect(strings(open["to"]) == [publicAudience] && strings(open["cc"]) == [author])
        let unlisted = try reply(.unlisted)
        #expect(strings(unlisted["to"]) == [followers] && strings(unlisted["cc"]) == [publicAudience, author])
        let restricted = try reply(.private)
        #expect(strings(restricted["to"]) == [followers] && strings(restricted["cc"]) == [author])
        let direct = try reply(.direct)
        #expect(strings(direct["to"]) == [author] && strings(direct["cc"]).isEmpty)
    }

    @Test func refusesAReplyItCantAddress() {
        // The post names no audience, a direct post has no author, a followers post has no followers address.
        #expect(throws: Problem.self) { try note(Draft(text: "Hi", reply: post(visibility: nil))) }
        #expect(throws: Problem.self) { try note(Draft(text: "Hi", reply: post(visibility: .direct, author: nil))) }
        #expect(throws: Problem.self) { try note(Draft(text: "Hi", reply: post(visibility: .private)), bare) }
    }

    @Test func repliesAsNarrowlyAsItIsToldNeverWiderThanThePost() throws {
        let narrow = try note(Draft(text: "Hi", reply: post(visibility: .public), visibility: .private))["object"]
        #expect(strings(narrow["to"]) == [followers] && strings(narrow["cc"]) == [author])
        let inherited = try note(Draft(text: "Hi", reply: post(visibility: .public), visibility: nil))["object"]
        #expect(strings(inherited["to"]) == [publicAudience])
    }

    @Test func postsAnewToThePublicWithTheFollowersOnCCAndTheLanguageAsContentMap() throws {
        let create = try note(Draft(text: "Look", language: "lv"))
        #expect(create["type"].string == "Create")
        #expect(strings(create["to"]) == [publicAudience] && strings(create["cc"]) == [followers])
        let object = create["object"]
        #expect(object["type"].string == "Note")
        #expect(object["content"].string == "<p>Look</p>")
        #expect(object["contentMap"] == ["lv": "<p>Look</p>"])
        #expect(strings(object["to"]) == [publicAudience])
        #expect(object["inReplyTo"].isNull)
        #expect(object["tag"].isNull)
    }

    @Test func addressesANewPostByWhoMaySeeItAndRefusesWhatItCant() throws {
        func object(_ visibility: Visibility, _ who: Account? = nil) throws -> JSON {
            try note(Draft(text: "Hi", visibility: visibility), who)["object"]
        }
        let open = try object(.public)
        #expect(strings(open["to"]) == [publicAudience] && strings(open["cc"]) == [followers])
        let unlisted = try object(.unlisted)
        #expect(strings(unlisted["to"]) == [followers] && strings(unlisted["cc"]) == [publicAudience])
        let restricted = try object(.private)
        #expect(strings(restricted["to"]) == [followers] && strings(restricted["cc"]).isEmpty)
        let direct = #expect(throws: Problem.self) { try object(.direct) }
        #expect(direct?.message.contains("can’t address") == true)
        #expect(throws: Problem.self) { try object(.private, bare) }
        #expect(throws: Problem.self) { try object(.unlisted, bare) }
    }

    @Test func onlyAddressesAProfilePostToTheActorIfTheDraftMentionsThem() throws {
        let profile = post(isActor: true)
        let tagged = try note(Draft(text: "\(profile.mention) Hello", profile: profile))
        #expect(strings(tagged["cc"]) == [followers, author])
        #expect(tagged["object"]["content"].string == "<p>\(profile.mention) Hello</p>")
        #expect(strings(tagged["object"]["cc"]) == [followers, author])
        #expect(tagged["object"]["tag"] == [["type": "Mention", "href": .string(author), "name": .string(profile.mention)]])
        #expect(tagged["object"]["inReplyTo"].isNull)
        let untagged = try note(Draft(text: "Hello", profile: profile))
        #expect(strings(untagged["cc"]) == [followers])
        #expect(untagged["object"]["tag"].isNull)
    }

    @Test func setsNoLanguageAndNoTagsWhenThereAreNone() throws {
        let object = try note(Draft(text: "Hi"))["object"]
        #expect(object["contentMap"].isNull)
        #expect(object["tag"].isNull)
    }

    @Test func refusesAnEmptyReply() {
        let thrown = #expect(throws: Problem.self) { try note(Draft(text: " ", reply: post())) }
        #expect(thrown?.message == Problem.nothingToSend().message)
    }
}

@Suite("ActivityPub audience")
struct ActivityPubAudienceTests {
    let followersID = "https://social.example/users/dana/followers"

    @Test func readsTheAudienceFromToAndCC() {
        func audience(_ object: JSON, _ followers: String? = "https://social.example/users/dana/followers") -> Visibility? {
            ActivityStreams.audience(of: object, followers: followers)
        }
        #expect(audience(["to": [.string(publicAudience)], "cc": [.string(followersID)]]) == .public)
        #expect(audience(["to": "as:Public"]) == .public)
        #expect(audience(["to": [.string(followersID)], "cc": [.string(publicAudience)]]) == .unlisted)
        #expect(audience(["to": [.string(followersID)]]) == .private)
        #expect(audience(["to": [.string(author)], "cc": []]) == .direct)
        #expect(audience(["to": [.string(followersID)]], nil) == .direct)
    }

    @Test func isUnknownWhenThePostNamesNoRecipients() {
        #expect(ActivityStreams.audience(of: [:], followers: followersID) == nil)
        #expect(ActivityStreams.audience(of: ["to": [], "cc": []], followers: followersID) == nil)
    }
}

@Suite("ActivityPub sendActivity")
struct ActivityPubSendTests {
    let stub = StubHTTPClient()
    let account = Fixture.activityPubAccount()
    var backend: ActivityPubBackend { ActivityPubBackend(http: stub, configuration: .placeholder) }
    let id = "https://home.example/activities/1"
    let outbox = "POST https://home.example/outbox"

    func like() async throws -> ActionResult {
        try await backend.act(.like, on: post(), session: session(account))
    }

    @Test func namesTheAccountAsTheActorOfTheActivityAndOfItsUndo() async throws {
        await stub.route(outbox, .json([:], status: 201, headers: ["Location": id]))
        let sent = try await like()
        try await backend.undo(sent, session: session(account))
        let bodies = await stub.calls(to: "/outbox").compactMap { $0.body.flatMap(JSON.parse) }
        #expect(bodies.map { $0["type"].string } == ["Like", "Undo"])
        #expect(bodies.map { $0["actor"].string } == [Fixture.actorID, Fixture.actorID])
        #expect(bodies[1]["object"].string == id)
        #expect(bodies[1]["to"] == bodies[0]["to"])
        let request = await stub.calls(to: "/outbox")[0]
        #expect(request.headers["Authorization"] == "Bearer t1")
        #expect(request.headers["Content-Type"] == Fediverse.activityType)
    }

    @Test func takesTheIDFromLocation() async throws {
        await stub.route(outbox, .json([:], status: 201, headers: ["Location": id]))
        let sent = try await like()
        #expect(sent.details["id"].string == id)
        #expect(sent.undoable)
    }

    @Test func takesTheIDFromTheStoredActivityWhenThereIsNoLocation() async throws {
        await stub.route(outbox, .json(["id": .string(id), "type": "Like"], status: 201))
        let sent = try await like()
        #expect(sent.details["id"].string == id)
        #expect(sent.undoable)
    }

    @Test(arguments: [
        ("nothing", StubReply.text("", status: 201)),
        ("a page", StubReply.text("<p>Created</p>", status: 201)),
        ("another type", StubReply.json(["id": "https://home.example/activities/1", "type": "Note"], status: 201)),
        ("an ID on another site", StubReply.json(["id": "https://other.example/1", "type": "Like"], status: 201)),
        ("a Location on another site", StubReply.json([:], status: 201, headers: ["Location": "https://other.example/1"])),
        (
            "too much",
            StubReply.json(["id": "https://home.example/activities/1", "type": "Like", "content": .string(String(repeating: "x", count: maxResponseBytes))], status: 201)
        ),
    ])
    func stillSucceedsWithoutUndoWhenTheAnswerIs(_ what: String, reply: StubReply) async throws {
        await stub.route(outbox, reply)
        let sent = try await like()
        #expect(!sent.undoable, "\(what)")
        #expect(sent.details["id"].isNull, "\(what)")
    }

    @Test func renewsTheTokenOnceOnA401() async throws {
        let renewals = Counter()
        await stub.route(outbox) { request in
            request.headers["Authorization"] == "Bearer t2" ? .json([:], status: 201, headers: ["Location": "https://home.example/activities/1"]) : .status(401)
        }
        let renewing = session(account) {
            await renewals.bump()
            return Credentials(token: "t2")
        }
        _ = try await backend.act(.like, on: post(), session: renewing)
        #expect(await renewals.value == 1)
    }

    @Test func saysTheSessionIsRefusedAfterASecond401() async {
        await stub.route(outbox, .status(401))
        let thrown = await problem { try await like() }
        #expect(thrown?.kind == Problem.refused().kind)
    }

    @Test func reportsAServerErrorAsUncertainBecauseItMayHaveBeenStored() async {
        await stub.route(outbox, .status(502))
        let thrown = await problem { try await like() }
        #expect(thrown?.ambiguous == true)
        #expect(thrown?.detail == "HTTP 502")
    }

    @Test func reportsADroppedConnectionAsUncertain() async {
        await stub.route(outbox, .failing(.timedOut))
        let thrown = await problem { try await like() }
        #expect(thrown?.ambiguous == true)
    }

    @Test func reportsARejectionWithItsStatus() async {
        await stub.route(outbox, .status(403))
        let thrown = await problem { try await like() }
        #expect(thrown?.kind == .rejected)
        #expect(thrown?.detail == "HTTP 403")
    }

    @Test func refusesAnAccountWithNoOutbox() async {
        var broken = account
        broken.details["outbox"] = nil
        let thrown = await problem { try await backend.act(.like, on: post(), session: session(broken)) }
        #expect(thrown != nil)
        #expect(await stub.calls.isEmpty)
    }

    @Test func cantUndoWhatHadNoID() async {
        let thrown = await problem { try await backend.undo(ActionResult(action: .like, undoable: false), session: session(account)) }
        #expect(thrown?.title == "Can’t Undo")
    }
}

@Suite("ActivityPub previewLinked")
struct ActivityPubPreviewTests {
    let stub = StubHTTPClient()
    var backend: ActivityPubBackend { ActivityPubBackend(http: stub, configuration: .placeholder) }

    let note: JSON = [
        "id": "https://social.example/notes/1",
        "type": "Note",
        "url": "https://social.example/@dana/1",
        "published": "2026-12-15T16:40:00+00:00",
        "attributedTo": "https://social.example/users/dana",
        "content": "<p>Here’s how I think about it.</p>",
        "to": ["https://www.w3.org/ns/activitystreams#Public"],
    ]
    let person: JSON = [
        "id": "https://social.example/users/dana",
        "type": "Person",
        "preferredUsername": "dana",
        "name": "Dana",
        "outbox": "https://social.example/users/dana/outbox",
    ]

    func serveObjects() async {
        await stub.route("GET https://social.example/notes/1", .json(note))
        await stub.route("GET https://social.example/users/dana", .json(person))
    }

    func html(_ head: String) -> StubReply { .text("<html><head>\(head)</head><body>Hi</body></html>") }

    @Test func opensALinkTheServerAnswersAsActivityPub() async throws {
        await stub.route("GET https://social.example/@dana/1", .json(note))
        await serveObjects()
        await stub.route("GET https://social.example/@dana/1", .json(note))
        let target = try await backend.preview(url("https://social.example/@dana/1"))
        #expect(target.id == "https://social.example/notes/1")
        #expect(target.author == "https://social.example/users/dana")
        #expect(target.name == "Dana")
        #expect(target.excerpt == "Here’s how I think about it.")
        #expect(target.visibility == .public)
        let first = try #require(await stub.calls.first)
        #expect(first.headers["Accept"] == Fediverse.publicAccept)
        // Only the post and its author were asked for: no page was read.
        #expect(await stub.calls.count == 2)
    }

    @Test func readsAPostThatASiteNamesByAnotherHostThanTheOneShared() async throws {
        await stub.route(
            "GET https://www.social.example/2026/12/15/post.html",
            .json(note.with("url", ["https://www.social.example/2026/12/15/post.html"]))
        )
        await serveObjects()
        let target = try await backend.preview(url("https://www.social.example/2026/12/15/post.html"))
        #expect(target.id == "https://social.example/notes/1")
        #expect(target.link?.absoluteString == "https://www.social.example/2026/12/15/post.html")
    }

    @Test func refusesAnObjectThatDoesNotNameTheAddressThatWasOpened() async {
        await stub.route("GET https://www.social.example/post", .json(note.with("url", "https://elsewhere.example/x")))
        await serveObjects()
        let thrown = await problem { try await backend.preview(url("https://www.social.example/post")) }
        #expect(thrown?.title == "This link doesn’t match")
    }

    @Test func goesOnToTheObjectThePageNamesWithRelAlternate() async throws {
        await stub.route(
            "GET https://social.example/@dana/1",
            html(#"<link rel="alternate" type="application/activity+json" href="/notes/1">"#)
        )
        await serveObjects()
        let target = try await backend.preview(url("https://social.example/@dana/1"))
        #expect(target.id == "https://social.example/notes/1")
        // First as ActivityPub, then as a page, then the object it names.
        #expect(await stub.calls.map(\.url.path).prefix(3) == ["/@dana/1", "/@dana/1", "/notes/1"])
        #expect(await stub.calls[1].headers["Accept"] == "text/html")
    }

    @Test func triesTheAlternateBeforeTheCreator() async throws {
        await stub.route(
            "GET https://social.example/@dana/1",
            html(#"<link rel="alternate" type="application/activity+json" href="/notes/1"><meta name="fediverse:creator" content="@dana@social.example">"#)
        )
        await serveObjects()
        _ = try await backend.preview(url("https://social.example/@dana/1"))
        #expect(await stub.calls(to: "/.well-known/webfinger").isEmpty)
    }

    @Test func fallsBackToTheAuthorThePageCreditsWithFediverseCreator() async throws {
        await stub.route("GET https://blog.example/2026/post", html(#"<meta name="fediverse:creator" content="@dana@social.example">"#))
        await stub.route(
            "GET https://social.example/.well-known/webfinger",
            .json(["links": [["rel": "self", "type": "application/activity+json", "href": "https://social.example/users/dana"]]])
        )
        await serveObjects()
        let page = url("https://blog.example/2026/post")
        let target = try await backend.preview(page)
        #expect(target.isActor)
        #expect(target.id == "https://social.example/users/dana")
        // The profile is shown for the page it was found on.
        #expect(target.link == page)
        let lookup = try #require(await stub.calls(to: "/.well-known/webfinger").first)
        #expect(lookup.query("resource") == "acct:dana@social.example")
    }

    @Test func triesEachCreatorUntilOneOpens() async throws {
        await stub.route(
            "GET https://blog.example/post",
            html(#"<meta name="fediverse:creator" content="@gone@gone.example"><meta name="fediverse:creator" content="@dana@social.example">"#)
        )
        await stub.route(
            "GET https://social.example/.well-known/webfinger",
            .json(["links": [["rel": "self", "type": "application/activity+json", "href": "https://social.example/users/dana"]]])
        )
        await serveObjects()
        let target = try await backend.preview(url("https://blog.example/post"))
        #expect(target.id == "https://social.example/users/dana")
    }

    @Test func reportsTheFirstFailureWhenNothingWorks() async {
        await stub.route("GET https://blog.example/post", html(#"<meta name="fediverse:creator" content="@gone@gone.example">"#))
        let direct = await problem { try await backend.previewTarget(url("https://blog.example/post")) }
        let linked = await problem { try await backend.previewLinked(url("https://blog.example/post")) }
        // The creator's WebFinger answered 404, which is not what is reported: the page itself was the first failure.
        #expect(direct != nil && direct == linked)
        #expect(await stub.calls(to: "/.well-known/webfinger").count == 1)
    }

    @Test func reportsTheDirectFailureForAPageWithNothingToOffer() async {
        await stub.route("GET https://blog.example/post", html("<title>Nothing</title>"))
        let direct = await problem { try await backend.previewTarget(url("https://blog.example/post")) }
        let linked = await problem { try await backend.previewLinked(url("https://blog.example/post")) }
        #expect(direct != nil && direct == linked)
    }

    @Test func reportsAnUnreadableAddressAsNotFound() async {
        // No route: the server answers 404 to everything, and the page can't be read either.
        let thrown = await problem { try await backend.preview(url("https://social.example/@nobody")) }
        #expect(thrown?.kind == .notFound)
    }

    @Test func canonicalLinkIsTheObjectsOwnAddress() async {
        await stub.route("GET https://social.example/@dana/1", .json(note))
        await serveObjects()
        #expect(await backend.canonicalLink(of: url("https://social.example/@dana/1"))?.absoluteString == "https://social.example/notes/1")
        #expect(await backend.canonicalLink(of: url("https://social.example/@nobody")) == nil)
    }
}

extension JSON {
    /// A copy of an object with one member set.
    fileprivate func with(_ key: String, _ value: JSON) -> JSON {
        var members = object ?? [:]
        members[key] = value
        return .object(members)
    }
}

@Suite("ActivityPub actor settings")
struct ActivityPubSettingsTests {
    let origin = "https://home.example"
    var actor: JSON {
        ["outbox": "https://home.example/outbox", "followers": "https://home.example/followers", "endpoints": ["proxyUrl": "https://home.example/proxy"]]
    }

    @Test func returnsTheEndpoints() throws {
        let settings = try actorSettings(actor, origin: origin)
        #expect(settings == ActorSettings(outbox: "\(origin)/outbox", proxy: "\(origin)/proxy", followers: "\(origin)/followers"))
    }

    @Test func saysTheAPIIsOffWhenAnEndpointIsMissing() {
        var without = actor.object ?? [:]
        without["outbox"] = nil
        let thrown = #expect(throws: Problem.self) { try actorSettings(.object(without), origin: origin) }
        #expect(thrown?.kind == Problem.apiOff("").kind)
        #expect(thrown?.detail?.contains("outbox") == true)
    }

    @Test func refusesEndpointsOnAnotherSite() {
        var members = actor.object ?? [:]
        members["endpoints"] = ["proxyUrl": "https://evil.example/proxy"]
        let thrown = #expect(throws: Problem.self) { try actorSettings(.object(members), origin: origin) }
        #expect(thrown?.message == "The outbox and proxy addresses are on a different site.")
    }

    @Test func hasClientAPIWhenAnyEndpointIsAdvertised() {
        #expect(hasClientApi(actor))
        #expect(hasClientApi(["endpoints": ["oauthTokenEndpoint": "https://home.example/token"]]))
        #expect(!hasClientApi(["outbox": "https://home.example/outbox"]))
        #expect(!hasClientApi(["endpoints": ["proxyUrl": ""]]))
        #expect(!hasClientApi(nil))
    }
}

@Suite("ActivityPub sign-in")
struct ActivityPubSignInTests {
    let stub = StubHTTPClient()
    var backend: ActivityPubBackend { ActivityPubBackend(http: stub, configuration: .placeholder) }
    let home = "https://home.example"
    let actor = "https://home.example/users/me"

    func actorDocument(_ name: String) -> JSON {
        let id = "https://home.example/users/\(name)"
        return [
            "id": .string(id), "type": "Person", "preferredUsername": .string(name),
            "outbox": .string("\(id)/outbox"), "followers": .string("\(id)/followers"),
            "endpoints": ["proxyUrl": "https://home.example/proxy"],
        ]
    }

    func token(_ extra: [String: JSON] = [:]) -> JSON {
        var members: [String: JSON] = ["access_token": "tok", "refresh_token": "ref", "expires_in": 3600]
        members.merge(extra) { _, new in new }
        return .object(members)
    }

    func serve(_ result: JSON, status: Int = 200, actors: [String] = ["me", "other"]) async {
        await stub.route("POST https://home.example/oauth/token", .json(result, status: status))
        for name in actors { await stub.route("GET https://home.example/users/\(name)", .json(actorDocument(name))) }
    }

    func pending(expected: String? = nil, serverOnly: Bool = false) -> SignInCompletion {
        let subject = url(serverOnly ? home : actor)
        return SignInCompletion(
            endpoints: SignInEndpoints(
                authorize: url("\(home)/oauth/authorize"),
                token: url("\(home)/oauth/token"),
                issuer: home,
                profile: subject,
                subject: subject,
                serverOnly: serverOnly,
                extras: serverOnly ? [:] : ["lookup": "https://home.example/.well-known/webfinger?resource=acct:me@home.example"]
            ),
            origin: home,
            profile: subject,
            tokenEndpoint: url("\(home)/oauth/token"),
            code: "code1",
            codeVerifier: "verifier",
            expectedAccount: expected
        )
    }

    @Test func savesTheTypedAccountWhenTheServerNamesIt() async throws {
        await serve(token(["activitypub_actor_id": "https://home.example/users/me"]))
        let signedIn = try await backend.complete(pending())
        #expect(signedIn.account.id == actor)
        #expect(signedIn.account.backend == "activitypub")
        #expect(signedIn.account.handle == "me@home.example")
        #expect(signedIn.account.details["outbox"] == "\(actor)/outbox")
        #expect(signedIn.account.details["proxy"] == "\(home)/proxy")
        #expect(signedIn.account.details["followers"] == "\(actor)/followers")
        #expect(signedIn.account.clientID == SignInConfiguration.placeholder.clientID)
        #expect(signedIn.credentials.refreshToken == "ref")
        #expect(signedIn.credentials.expires != nil)
        let exchange = try #require(await stub.calls(to: "/oauth/token").first)
        #expect(exchange.formValue("client_id") == SignInConfiguration.placeholder.clientID)
        #expect(exchange.formValue("code_verifier") == "verifier")
        #expect(exchange.formValue("grant_type") == "authorization_code")
    }

    @Test func savesWhicheverAccountOfTheServerSignedInWhenAddingOne() async throws {
        await serve(token(["activitypub_actor_id": "https://home.example/users/other"]))
        let signedIn = try await backend.complete(pending())
        #expect(signedIn.account.id == "https://home.example/users/other")
        #expect(signedIn.account.handle == "other@home.example")
    }

    @Test func refusesAnotherServersAccountAndWhenReconnectingAnotherAccount() async {
        await serve(token(["activitypub_actor_id": "https://evil.example/users/me"]))
        let foreign = await problem { try await backend.complete(pending()) }
        #expect(foreign?.message == "Your server signed you in as a different account.")
        await serve(token(["activitypub_actor_id": "https://home.example/users/other"]))
        let other = await problem { try await backend.complete(pending(expected: actor)) }
        #expect(other?.message == "Your server signed you in as a different account.")
    }

    @Test func reconnectsTheSameAccount() async throws {
        await serve(token(["activitypub_actor_id": "https://home.example/users/me"]))
        #expect(try await backend.complete(pending(expected: actor)).account.id == actor)
    }

    @Test func finishesASignInThatStartedFromTheServerAloneFromTheAccountTheTokenNames() async throws {
        await serve(token(["me": "https://home.example/users/other"]))
        let signedIn = try await backend.complete(pending(serverOnly: true))
        #expect(signedIn.account.id == "https://home.example/users/other")
        #expect(signedIn.account.handle == "other@home.example")
    }

    @Test func needsTheTokenToNameTheAccountWhenNoAccountWasTyped() async {
        await serve(token())
        let thrown = await problem { try await backend.complete(pending(serverOnly: true)) }
        #expect(thrown?.message.contains("didn’t say who signed in") == true)
    }

    @Test func fallsBackToTheTypedAccountWhenTheTokenNamesNone() async throws {
        await serve(token())
        #expect(try await backend.complete(pending()).account.id == actor)
    }

    @Test func refusesATokenThatCantBeRenewed() async {
        await serve(["access_token": "tok", "activitypub_actor_id": "https://home.example/users/me"])
        let thrown = await problem { try await backend.complete(pending()) }
        #expect(thrown?.message.contains("no renewable token") == true)
    }

    @Test func refusesWhenTheProfileChangedDuringSignIn() async {
        await serve(token(["activitypub_actor_id": "https://home.example/users/me"]))
        await stub.route("GET https://home.example/users/me", .json(actorDocument("other")))
        let thrown = await problem { try await backend.complete(pending()) }
        #expect(thrown?.message.contains("profile changed") == true)
    }

    @Test func saysTheAPIIsOffWhenTheTokenEndpointIs404() async {
        await serve([:], status: 404)
        let thrown = await problem { try await backend.complete(pending()) }
        #expect(thrown?.kind == Problem.apiOff("").kind)
    }

    // MARK: prepare

    func metadata(_ extra: [String: JSON] = [:]) -> JSON {
        var members: [String: JSON] = [
            "issuer": "https://home.example/ap",
            "authorization_endpoint": "https://home.example/ap/authorize",
            "token_endpoint": "https://home.example/ap/token",
            "authorization_response_iss_parameter_supported": true,
        ]
        members.merge(extra) { _, new in new }
        return .object(members)
    }

    func actorNamingEndpoints() -> JSON {
        var members = actorDocument("me").object ?? [:]
        members["endpoints"] = [
            "proxyUrl": "https://home.example/proxy",
            "oauthAuthorizationEndpoint": "https://home.example/ap/authorize",
            "oauthTokenEndpoint": "https://home.example/ap/token",
        ]
        return .object(members)
    }

    @Test func preparesFromTheEndpointsTheActorNames() async throws {
        let found = ServerFound(
            document: actorNamingEndpoints(),
            id: url(actor),
            lookup: url("https://home.example/.well-known/webfinger?resource=acct:me@home.example")
        )
        await stub.route("GET https://home.example/.well-known/oauth-authorization-server", .json(metadata()))
        let prepared = try await backend.prepare(found)
        #expect(prepared.endpoints.authorize.absoluteString == "https://home.example/ap/authorize")
        #expect(prepared.endpoints.token.absoluteString == "https://home.example/ap/token")
        #expect(prepared.endpoints.issuer == "https://home.example/ap")
        #expect(prepared.endpoints.requireIssuer)
        #expect(prepared.endpoints.subject.absoluteString == actor)
        #expect(prepared.endpoints.extras["lookup"] == found.lookup?.absoluteString)
        #expect(prepared.client == AuthorizationClient(clientID: SignInConfiguration.placeholder.clientID, redirectURI: SignInConfiguration.placeholder.redirectURI, scope: "read write"))
    }

    @Test func ignoresMetadataOfAnotherAuthorizationServerOnTheSameSite() async throws {
        let found = ServerFound(document: actorNamingEndpoints(), id: url(actor))
        await stub.route(
            "GET https://home.example/.well-known/oauth-authorization-server",
            .json(metadata(["issuer": "https://other.example", "authorization_endpoint": "https://home.example/mcp/authorize", "token_endpoint": "https://home.example/mcp/token"]))
        )
        let prepared = try await backend.prepare(found)
        #expect(prepared.endpoints.token.absoluteString == "https://home.example/ap/token")
        #expect(prepared.endpoints.issuer == home)
        #expect(!prepared.endpoints.requireIssuer)
    }

    @Test func preparesAServerNamedAloneFromItsMetadata() async throws {
        await stub.route("GET https://home.example/.well-known/oauth-authorization-server", .json(metadata()))
        let found = try #require(FediverseDiscovery.findInstance(origin: home))
        let prepared = try await backend.prepare(found)
        #expect(prepared.endpoints.serverOnly)
        #expect(prepared.endpoints.token.absoluteString == "https://home.example/ap/token")
    }

    @Test func saysTheAPIIsOffForAServerNamedAloneWithNoMetadata() async throws {
        let found = try #require(FediverseDiscovery.findInstance(origin: home))
        let thrown = await problem { try await backend.prepare(found) }
        #expect(thrown?.kind == Problem.apiOff("").kind)
    }

    @Test func refusesAnActorWithoutTheClientAPIAddresses() async {
        var members = actorNamingEndpoints().object ?? [:]
        members["outbox"] = nil
        let found = ServerFound(document: .object(members), id: url(actor))
        let thrown = await problem { try await backend.prepare(found) }
        #expect(thrown?.kind == Problem.apiOff("").kind)
        #expect(await stub.calls.isEmpty)
    }
}
