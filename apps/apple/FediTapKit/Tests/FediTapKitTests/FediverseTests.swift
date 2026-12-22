import Foundation
import Testing

@testable import FediTapKit

// Ported from `src/lib/discovery.test.js`.

private let home = "https://home.example"
private let fep = "https://w3id.org/fep/3b86/"
private let subscribe = "http://ostatus.org/schema/1.0/subscribe"

private func handle(_ text: String) -> ParsedHandle {
    // Tests use fixed, valid handles.
    parseHandle(text) ?? ParsedHandle(handle: text, origin: "https://invalid.example")
}

private func selfLink(_ href: String, type: String = "application/activity+json") -> JSON {
    ["rel": "self", "type": .string(type), "href": .string(href)]
}

@Suite("WebFinger")
struct WebFingerTests {
    let stub = StubHTTPClient()
    var discovery: FediverseDiscovery { FediverseDiscovery(http: stub) }

    @Test func findsTheProfileLinkAHandleNamesByWebFinger() async throws {
        await stub.route(
            "GET https://werd.example/.well-known/webfinger",
            .json([
                "links": [
                    ["rel": "http://webfinger.net/rel/profile-page", "href": "https://werd.example/"],
                    selfLink("https://werd.example/.ghost/activitypub/users/index"),
                ]
            ])
        )
        let actor = try await discovery.actorForHandle(handle("@ben@werd.example"))
        #expect(actor == "https://werd.example/.ghost/activitypub/users/index")
        let request = try #require(await stub.calls.first)
        #expect(request.query("resource") == "acct:ben@werd.example")
        #expect(request.headers["Accept"] == Fediverse.webfingerAccept)
    }

    @Test func saysSoWhenTheServerHasNoSuchAccount() async {
        let thrown = await problem { try await discovery.actorForHandle(handle("@ben@werd.example")) }
        #expect(thrown?.title == "Can’t find ben@werd.example")
    }

    @Test func saysSoWhenNoLinkNamesAnActor() async {
        await stub.route("GET https://werd.example/.well-known/webfinger", .json(["links": [["rel": "self", "type": "text/html", "href": "https://werd.example/"]]]))
        let thrown = await problem { try await discovery.actorForHandle(handle("@ben@werd.example")) }
        #expect(thrown?.title == "Can’t find ben@werd.example")
    }

    @Test func ignoresAnActorLinkThatIsNotHTTPS() async {
        await stub.route("GET https://werd.example/.well-known/webfinger", .json(["links": [selfLink("http://werd.example/users/ben")]]))
        let thrown = await problem { try await discovery.actorForHandle(handle("@ben@werd.example")) }
        #expect(thrown != nil)
    }

    @Test func acceptsTheSelfLinkWithActivityJSONOrProfiledLDJSON() {
        #expect(FediverseDiscovery.isActorLink(["rel": "self", "type": "application/activity+json"]))
        #expect(FediverseDiscovery.isActorLink(["rel": "self", "type": "application/activity+json; charset=utf-8"]))
        #expect(FediverseDiscovery.isActorLink(["rel": "self", "type": #"application/ld+json; profile="https://www.w3.org/ns/activitystreams""#]))
        #expect(FediverseDiscovery.isActorLink(["rel": "self", "type": "application/ld+json; profile=https://www.w3.org/ns/activitystreams"]))
    }

    @Test func refusesOtherLinks() {
        #expect(!FediverseDiscovery.isActorLink(["rel": "alternate", "type": "application/activity+json"]))
        #expect(!FediverseDiscovery.isActorLink(["rel": "self", "type": "text/html"]))
        #expect(!FediverseDiscovery.isActorLink(["rel": "self", "type": "application/ld+json"]))
        #expect(!FediverseDiscovery.isActorLink(["rel": "self", "type": #"application/ld+json; profile="https://example.com/other""#]))
    }
}

@Suite("findActor")
struct FindActorTests {
    let stub = StubHTTPClient()
    var discovery: FediverseDiscovery { FediverseDiscovery(http: stub) }
    let jrd: JSON = ["links": [selfLink("https://example.social/users/me")]]

    func serve(actorStatus: Int) async {
        await stub.route("GET https://example.social/.well-known/webfinger", .json(jrd))
        await stub.route("GET https://example.social/users/me", .json([:], status: actorStatus))
    }

    @Test func readsTheActorAHandleNames() async throws {
        await stub.route("GET https://example.social/.well-known/webfinger", .json(jrd))
        await stub.route("GET https://example.social/users/me", .json(["id": "https://example.social/users/me", "type": "Person"]))
        let found = try await discovery.findActor("@me@example.social")
        #expect(found.id.absoluteString == "https://example.social/users/me")
        #expect(found.document != nil)
        #expect(found.lookup?.path == "/.well-known/webfinger")
        #expect(!found.serverOnly)
    }

    @Test func goesOnWithTheAddressWebFingerGaveWithoutTheDocumentWhenTheServerRefusesUnsignedReads() async throws {
        for status in [401, 403] {
            await serve(actorStatus: status)
            let found = try await discovery.findActor("@me@example.social")
            #expect(found.document == nil)
            #expect(found.id.absoluteString == "https://example.social/users/me")
        }
    }

    @Test func stillRefusesATypedProfileLink() async {
        await serve(actorStatus: 401)
        let thrown = await problem { try await discovery.findActor("https://example.social/users/me") }
        #expect(thrown?.detail == "HTTP 401")
    }

    @Test func stillFailsOnOtherErrors() async {
        await serve(actorStatus: 500)
        let thrown = await problem { try await discovery.findActor("@me@example.social") }
        #expect(thrown?.detail == "HTTP 500")
    }

    @Test func refusesAnActorWhoseIDIsOnAnotherServer() async {
        await stub.route("GET https://example.social/users/me", .json(["id": "https://evil.example/users/me", "type": "Person"]))
        let thrown = await problem { try await discovery.findActor("https://example.social/users/me") }
        #expect(thrown?.title == "Couldn’t read your profile")
    }

    @Test func refusesAHandleWhenOnlyAProfileLinkIsAllowed() async {
        let thrown = await problem { try await discovery.findActor("@me@example.social", profileLinkOnly: true) }
        #expect(thrown?.message == "Enter a link that starts with https://.")
        #expect(await stub.calls.isEmpty)
    }

    @Test func saysSoForAHandleWebFingerDoesntKnow() async {
        let thrown = await problem { try await discovery.findActor("@me@example.social") }
        #expect(thrown?.title == "Can’t find me@example.social")
    }

    @Test func refusesTextThatIsNeitherAHandleNorALink() async {
        let thrown = await problem { try await discovery.findActor("not an account") }
        #expect(thrown?.title == "Check the account")
    }
}

@Suite("Intents on the home server")
struct IntentsTests {
    let stub = StubHTTPClient()
    let reply = "\(home)/api/interactions?uri={inReplyTo}&intent=create"
    let follow = "\(home)/api/interactions?uri={object}&intent=follow"

    func serve(_ links: [JSON], status: Int = 200) async {
        await stub.route("GET https://home.example/.well-known/webfinger", .json(["links": .array(links)], status: status))
    }

    func find() async -> [String: Account.Intent]? {
        await Intents.find(handle: "me@home.example", origin: home, http: stub)
    }

    @Test func asksTheAccountsOwnServerAboutTheHandleAndKeepsEachAdvertisedIntent() async throws {
        await serve([
            ["rel": "\(fep)Create", "template": .string(reply)],
            ["rel": "\(fep)Follow", "template": .string(follow)],
            ["rel": "\(fep)Like", "template": "\(home)/like?uri={object}"],
            ["rel": "\(fep)Announce", "template": "\(home)/boost?uri={object}"],
            ["rel": "\(fep)Object", "template": "\(home)/open?uri={object}"],
        ])
        let found = try #require(await find())
        #expect(found.keys.sorted() == ["follow", "like", "open", "reply", "repost"])
        #expect(found["reply"] == Account.Intent(rel: "\(fep)Create", template: reply))
        let request = try #require(await stub.calls.first)
        #expect(request.query("resource") == "acct:me@home.example")
    }

    @Test func usesTheSubscribeLinkToOpenAnAddressWhenThereIsNoObjectLink() async throws {
        await serve([["rel": .string(subscribe), "template": "\(home)/interactions?uri={uri}"]])
        let found = try #require(await find())
        #expect(found.keys.sorted() == ["open"])
        let account = Account(id: "\(home)/users/me", backend: "activitypub", handle: "me@home.example", intents: found)
        #expect(Intents.link(account: account, intent: "open", address: "https://remote.example/1") == "\(home)/interactions?uri=https%3A%2F%2Fremote.example%2F1")
    }

    @Test func prefersTheObjectLinkOverTheSubscribeLink() async throws {
        await serve([
            ["rel": .string(subscribe), "template": "\(home)/old?uri={uri}"],
            ["rel": "\(fep)Object", "template": "\(home)/new?uri={object}"],
        ])
        #expect(try #require(await find())["open"]?.template == "\(home)/new?uri={object}")
    }

    @Test func findsNothingWhenTheServerHasNoUsableTemplate() async {
        await serve([["rel": "\(fep)Create", "template": "\(home)/share?text={content}"]])
        #expect(await find() == [:])
        await serve([["rel": "\(fep)Follow", "template": .string(reply)]])
        #expect(await find() == [:])
    }

    @Test func saysWhenTheServerCouldntBeAsked() async {
        await serve([], status: 404)
        #expect(await find() == nil)
        await stub.route("GET https://home.example/.well-known/webfinger", .failing(.offline))
        #expect(await find() == nil)
    }

    @Test(arguments: [
        "https://other.example/reply?uri={inReplyTo}",
        "http://home.example/reply?uri={inReplyTo}",
        "https://home.example/reply?uri={inReplyTo}&text={content}",
        "https://home.example/reply?a={inReplyTo}&b={inReplyTo}",
        "https://home.example/reply#{inReplyTo}",
    ])
    func refusesTemplatesOnAnotherSiteOrWithExtraPlaceholders(template: String) async {
        await serve([["rel": "\(fep)Create", "template": .string(template)]])
        #expect(await find() == [:])
    }

    @Test func buildsTheLinkWithTheAddressEncoded() {
        let account = Account(
            id: "\(home)/users/me", backend: "activitypub", handle: "me@home.example",
            intents: ["reply": Account.Intent(rel: "\(fep)Create", template: reply)]
        )
        #expect(
            Intents.link(account: account, intent: "reply", address: "https://remote.example/@them/1?a=b&c=d")
                == "\(home)/api/interactions?uri=https%3A%2F%2Fremote.example%2F%40them%2F1%3Fa%3Db%26c%3Dd&intent=create"
        )
    }

    @Test func buildsNoLinkWithoutASoundTemplateOrAddress() {
        let id = "\(home)/users/me"
        func account(_ intents: [String: Account.Intent]?) -> Account {
            Account(id: id, backend: "activitypub", handle: "me@home.example", intents: intents)
        }
        let good = ["reply": Account.Intent(rel: "\(fep)Create", template: reply)]
        let other = ["reply": Account.Intent(rel: "\(fep)Create", template: "https://other.example/?u={inReplyTo}")]
        #expect(Intents.link(account: account(nil), intent: "reply", address: "https://remote.example/1") == nil)
        #expect(Intents.link(account: account(other), intent: "reply", address: "https://remote.example/1") == nil)
        #expect(Intents.link(account: account(good), intent: "reply", address: "javascript:alert(1)") == nil)
        #expect(Intents.link(account: account(good), intent: "like", address: "https://remote.example/1") == nil)
    }

    @Test func encodesLikeEncodeURIComponent() {
        #expect(Intents.encode("a b/c?d=é&!'()*~") == "a%20b%2Fc%3Fd%3D%C3%A9%26!'()*~")
    }
}

@Suite("Reposting")
struct RepostingTests {
    let account = Account(
        id: "\(home)/users/me", backend: "activitypub", handle: "me@home.example",
        intents: [
            "like": Account.Intent(rel: "\(fep)Like", template: "\(home)/like?uri={object}"),
            "repost": Account.Intent(rel: "\(fep)Announce", template: "\(home)/boost?uri={object}"),
        ]
    )

    func post(_ visibility: Visibility?) -> Target { Target(id: "https://remote.example/1", visibility: visibility) }

    @Test func isAllowedOnlyForAPostEveryoneCanSee() {
        #expect(Intents.repostable(post(.public)))
        #expect(Intents.repostable(post(.unlisted)))
        #expect(!Intents.repostable(post(.private)))
        #expect(!Intents.repostable(post(.direct)))
        #expect(!Intents.repostable(post(nil)))
        #expect(!Intents.repostable(Target(id: "https://remote.example/users/a", isActor: true)))
        #expect(!Intents.repostable(nil))
    }

    @Test func leavesTheServersRepostLinkOutForAPostThatCantBeReposted() {
        func intents(_ visibility: Visibility?) -> [String] {
            Intents.actions(account: account, target: post(visibility)).map(\.intent)
        }
        #expect(intents(.public) == ["like", "repost"])
        #expect(intents(.private) == ["like"])
        #expect(intents(.direct) == ["like"])
    }

    @Test func offersAProfileOnlyFollowAndOpen() {
        var withAll = account
        withAll.intents?["follow"] = Account.Intent(rel: "\(fep)Follow", template: "\(home)/follow?uri={object}")
        withAll.intents?["open"] = Account.Intent(rel: "\(fep)Object", template: "\(home)/open?uri={object}")
        let profile = Target(id: "https://remote.example/users/a", isActor: true)
        #expect(Intents.actions(account: withAll, target: profile).map(\.intent) == ["follow", "open"])
        #expect(Intents.advertised(withAll) == ["like", "repost", "follow", "open"])
    }

    @Test func sendsFollowToTheVerifiedAuthorOfAPost() {
        var withFollow = account
        withFollow.intents?["follow"] = Account.Intent(rel: "\(fep)Follow", template: "\(home)/follow?uri={object}")
        let verified = Target(id: "https://remote.example/1", author: "https://remote.example/users/a", visibility: .public)
        let follow = Intents.actions(account: withFollow, target: verified).first { $0.intent == "follow" }
        #expect(follow?.href == "\(home)/follow?uri=https%3A%2F%2Fremote.example%2Fusers%2Fa")
        let unverified = Target(id: "https://remote.example/1", visibility: .public)
        #expect(!Intents.actions(account: withFollow, target: unverified).contains { $0.intent == "follow" })
    }
}

@Suite("oauthEndpoints")
struct OAuthEndpointsTests {
    let stub = StubHTTPClient()
    var discovery: FediverseDiscovery { FediverseDiscovery(http: stub) }
    let named = (authorize: Optional("\(home)/ap/authorize"), token: Optional("\(home)/ap/token"))
    let matching: JSON = [
        "issuer": "https://home.example/ap",
        "authorization_endpoint": "https://home.example/ap/authorize",
        "token_endpoint": "https://home.example/ap/token",
        "authorization_response_iss_parameter_supported": true,
    ]
    let foreign: JSON = [
        "issuer": "https://other.example",
        "authorization_endpoint": "https://home.example/mcp/authorize",
        "token_endpoint": "https://home.example/mcp/token",
        "authorization_response_iss_parameter_supported": true,
    ]
    let route = "GET https://home.example/.well-known/oauth-authorization-server"

    @Test func takesTheIssuerFromMetadataThatDescribesTheActorsEndpoints() async throws {
        await stub.route(route, .json(matching))
        let (endpoints, metadata) = try await discovery.oauthEndpoints(origin: home, named: named) { Problem.apiOff($0) }
        #expect(endpoints == OAuthEndpoints(authorize: url("\(home)/ap/authorize"), token: url("\(home)/ap/token"), issuer: "https://home.example/ap", requireIssuer: true))
        #expect(metadata == matching)
    }

    @Test func ignoresMetadataOfAnotherAuthorizationServerIssuerAndAll() async throws {
        var mixed = matching.object ?? [:]
        mixed["token_endpoint"] = foreign["token_endpoint"]
        for document in [foreign, JSON.object(mixed)] {
            await stub.route(route, .json(document))
            let (endpoints, metadata) = try await discovery.oauthEndpoints(origin: home, named: named) { Problem.apiOff($0) }
            #expect(endpoints == OAuthEndpoints(authorize: url("\(home)/ap/authorize"), token: url("\(home)/ap/token"), issuer: home, requireIssuer: false))
            #expect(metadata == nil)
        }
    }

    @Test func usesTheActorsEndpointsWithoutMetadata() async throws {
        let (endpoints, _) = try await discovery.oauthEndpoints(origin: home, named: named) { Problem.apiOff($0) }
        #expect(endpoints.authorize.absoluteString == named.authorize)
        #expect(endpoints.token.absoluteString == named.token)
        #expect(endpoints.issuer == home)
    }

    @Test func usesMetadataWhenTheActorDoesntNameBothElseTheFallback() async throws {
        await stub.route(route, .json(foreign))
        // Metadata that names another issuer is refused when nothing else says which server this is.
        let refused = await problem { try await discovery.oauthEndpoints(origin: home) { Problem.apiOff($0) } }
        #expect(refused?.message == "The OAuth issuer isn’t your account’s address.")
        var own = foreign.object ?? [:]
        own["issuer"] = .string(home)
        await stub.route(route, .json(.object(own)))
        let (endpoints, _) = try await discovery.oauthEndpoints(origin: home, fallback: named) { Problem.apiOff($0) }
        #expect(endpoints.token.absoluteString == "\(home)/mcp/token")
        await stub.route(route, .status(404))
        let (fallback, _) = try await discovery.oauthEndpoints(origin: home, fallback: named) { Problem.apiOff($0) }
        #expect(fallback.token.absoluteString == named.token)
    }

    @Test func saysTheAPIIsOffWhenNothingNamesEndpoints() async {
        let thrown = await problem { try await discovery.oauthEndpoints(origin: home) { Problem.apiOff($0) } }
        #expect(thrown?.kind == Problem.apiOff("").kind)
    }

    @Test func refusesAnIssuerWithAQuery() async {
        var members = matching.object ?? [:]
        members["issuer"] = "https://home.example/ap?x=1"
        await stub.route(route, .json(.object(members)))
        let thrown = await problem { try await discovery.oauthEndpoints(origin: home, named: (nil, nil)) { Problem.apiOff($0) } }
        #expect(thrown?.message == "The OAuth issuer isn’t your account’s address.")
    }
}

@Suite("advertisesClientMetadata")
struct AdvertisesClientMetadataTests {
    let stub = StubHTTPClient()
    var discovery: FediverseDiscovery { FediverseDiscovery(http: stub) }
    let route = "GET https://home.example/.well-known/oauth-authorization-server"

    @Test func isTrueWhenTheMetadataTakesClientMetadataDocuments() async {
        await stub.route(route, .json(["client_id_metadata_document_supported": true]))
        #expect(await discovery.advertisesClientMetadata(origin: home))
    }

    @Test func isFalseForMetadataWithoutItAMissingDocumentOrAFailedRequest() async {
        await stub.route(route, .json(["issuer": "https://home.example"]))
        #expect(!(await discovery.advertisesClientMetadata(origin: home)))
        await stub.route(route, .json(["client_id_metadata_document_supported": "yes"]))
        #expect(!(await discovery.advertisesClientMetadata(origin: home)))
        await stub.route(route, .status(404))
        #expect(!(await discovery.advertisesClientMetadata(origin: home)))
        await stub.route(route, .failing(.failed("network")))
        #expect(!(await discovery.advertisesClientMetadata(origin: home)))
    }
}
