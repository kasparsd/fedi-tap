import Foundation
import Testing

@testable import FediTapKit

private func list(_ ids: [String], selected: String? = nil, others: [String] = []) -> AccountList {
    AccountList(
        accounts: ids.map { Account(id: $0, backend: "test", handle: "\($0)@x.example") },
        selectedID: selected ?? ids.first,
        others: others
    )
}

@Suite("Current account and order")
struct AccountOrderTests {
    @Test func fallsBackToTheFirstAccount() {
        #expect(list(["a", "b"], selected: "gone").currentID == "a")
        #expect(list([]).currentID == nil)
    }

    @Test func keepsTheSavedOrderDropsRemovedAccountsAndAppendsNewOnes() {
        #expect(list(["a", "b", "c", "d"], others: ["c", "gone", "b"]).otherIDs == ["c", "b", "d"])
    }

    @Test func showsThreeOthersOrTwoWhenThereAreMore() {
        let three = AccountList.headerSplit(["b", "c", "d"])
        #expect(three.shown == ["b", "c", "d"] && three.hidden.isEmpty)
        let four = AccountList.headerSplit(["b", "c", "d", "e"])
        #expect(four.shown == ["b", "c"] && four.hidden == ["d", "e"])
    }

    @Test func putsThePreviousAccountWhereTheChosenCircleWas() {
        var accounts = list(["a", "b", "c", "d"])
        accounts.select("c")
        #expect(accounts.selectedID == "c")
        #expect(accounts.otherIDs == ["b", "a", "d"])
        accounts.select("a")
        #expect(accounts.otherIDs == ["b", "c", "d"])
    }

    @Test func bringsThePreviousAccountForwardWhenTheChosenOneWasHidden() {
        var accounts = list(["a", "b", "c", "d", "e"])
        accounts.select("e")
        #expect(accounts.otherIDs == ["a", "c", "d", "b"])
    }

    @Test func changesNothingWhenTheCurrentAccountIsChosenAgain() {
        var accounts = list(["a", "b"])
        accounts.select("a")
        #expect(accounts.otherIDs == ["b"])
    }
}

@Suite("initials")
struct InitialsTests {
    @Test func isOneLetterWhenThatTellsAccountsApart() {
        #expect(initials(["anna@social.example", "blog@anna.example"]) == ["A", "B"])
    }

    @Test func addsAHostLetterThenMoreOfTheHostOrNameWhenAccountsWouldLookAlike() {
        #expect(initials(["anna@social.example", "anna@mastodon.example"]) == ["AS", "AM"])
        let same = initials(["anna@social.example", "anna@sample.example", "alex@social.example"])
        #expect(Set(same).count == 3)
    }

    @Test func takesWholeCharactersSkipsPunctuationAndDoesntLengthenOnUppercase() {
        #expect(initials(["_bot@a.example"]) == ["B"])
        #expect(initials(["ßeta@a.example"]) == ["ß"])
        #expect(initials(["क्षमा@a.example"])[0] == "क्षमा".first.map(String.init))
        #expect(initials(["___@a.example"]) == ["?"])
    }

    @Test func handlePartsSplitAtTheLastAt() {
        let parts = handleParts("anna@social.example")
        #expect(parts.user == "anna" && parts.host == "social.example")
    }
}

@Suite("photoURL")
struct PhotoURLTests {
    private let photo = "https://media.example/a.png"

    @Test func readsAStringAnImageObjectALinkAndAList() {
        #expect(photoURL(.string(photo))?.absoluteString == photo)
        #expect(photoURL(["type": "Image", "url": .string(photo)])?.absoluteString == photo)
        #expect(photoURL(["type": "Image", "url": ["type": "Link", "href": .string(photo)]])?.absoluteString == photo)
        #expect(photoURL([["url": [.string(photo)]]])?.absoluteString == photo)
    }

    @Test func ignoresAnythingThatIsntAnHTTPSPhoto() {
        #expect(photoURL(.null) == nil)
        #expect(photoURL(["type": "Image"]) == nil)
        #expect(photoURL("http://media.example/a.png") == nil)
        #expect(photoURL("data:image/png;base64,AAAA") == nil)
        #expect(photoURL("https://home.example/avatars/original/missing.png") == nil)
    }
}

@Suite("Refresh timing")
struct RefreshTimingTests {
    private let now = Date(timeIntervalSince1970: 1_000_000_000)

    private func account(age: TimeInterval, version: Int = refreshVersion) -> Account {
        Account(
            id: "a", backend: "test", handle: "a@x.example",
            refreshed: RefreshStamp(at: now.addingTimeInterval(-age), version: version)
        )
    }

    @Test func isDueWhenNeverRefreshedADayOldFromAnotherVersionOrAheadOfTheClock() {
        #expect(isStale(Account(id: "a", backend: "test", handle: "a@x"), now: now))
        #expect(isStale(account(age: 24 * 3600), now: now))
        #expect(isStale(account(age: 0, version: refreshVersion - 1), now: now))
        #expect(isStale(account(age: -1000), now: now))
    }

    @Test func isNotDueWithinADay() {
        #expect(!isStale(account(age: 23 * 3600), now: now))
        var fresh = Account(id: "a", backend: "test", handle: "a@x")
        fresh.refreshed = refreshStamp(now: now)
        #expect(!isStale(fresh, now: now))
    }
}
