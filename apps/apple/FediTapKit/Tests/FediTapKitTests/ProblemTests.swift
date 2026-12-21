import Foundation
import Testing

@testable import FediTapKit

@Suite("networkProblem")
struct NetworkProblemTests {
    @Test func saysAReadThatTimedOutWasSlowNotBlocked() {
        let problem = Problem.networkProblem(.timedOut)
        #expect(problem.title == "Your server took too long.")
        #expect(!problem.message.contains("gone through"))
        #expect(problem.help == nil)
    }

    @Test func warnsThatASendThatTimedOutMayStillHaveGoneThrough() {
        #expect(Problem.networkProblem(.timedOut, sent: true).message.contains("may still have gone through"))
    }

    @Test func keepsTheOfflineHelpForAnyOtherFailure() {
        let failed = Problem.networkProblem(.failed("Failed to fetch"))
        #expect(failed.title == "Couldn’t reach your server.")
        #expect(failed.detail?.contains("Failed to fetch") == true)
        #expect(Problem.networkProblem(.offline).message == "You appear to be offline.")
    }
}

@Suite("Notices")
struct NoticeTests {
    private let host = "tiny.example"

    @Test func cantReachStaysSecondaryUntilTryAgainFailsToo() {
        let problem = Problem.networkProblem(.failed("x"))
        let first = problem.notice(host: host)
        #expect(first.status == "Can’t Reach tiny.example")
        #expect(first.action == .tryAgain)
        #expect(!first.isRed)
        #expect(first.scope == .account)
        #expect(problem.notice(host: host, retried: true).isRed)
    }

    @Test func signedOutOffersSignInAndIsNeverRed() {
        let notice = Problem.sessionEnded(handle: "me@tiny.example").notice(host: host, retried: true)
        #expect(notice.status == "Signed Out")
        #expect(notice.action == .signIn)
        #expect(!notice.isRed)
        #expect(Problem.refused().notice(host: host).status == "Signed Out")
    }

    @Test func aFailedActionIsRedWithTryAgain() {
        let notice = Problem.rejected(status: 422, reason: "Nope").notice(host: host, action: .like)
        #expect(notice.status == "Couldn’t Like")
        #expect(notice.isRed)
        #expect(notice.action == .tryAgain)
        #expect(Problem.rejected(status: 500).notice(host: host, action: .follow).status == "Couldn’t Follow")
    }

    @Test func aSentRequestThatTimedOutIsAFailedActionToo() {
        let notice = Problem.networkProblem(.timedOut, sent: true).notice(host: host, action: .repost)
        #expect(notice.status == "Couldn’t Repost")
        #expect(notice.isRed)
    }

    @Test func anUncertainSendIsNotRedAndOffersNothingToRetry() {
        let notice = Problem.uncertain("HTTP 502").notice(host: host, action: .reply)
        #expect(notice.status == "May Have Gone Through")
        #expect(!notice.isRed)
        #expect(notice.action == nil)
        #expect(notice.explanation == "Check your account on tiny.example before sending again.")
    }

    @Test func offlineWithNothingToShowIsAContentUnavailableNotice() {
        let notice = Problem.networkProblem(.offline).notice(host: host, hasContent: false)
        #expect(notice.scope == .unavailable)
        #expect(notice.status == "No Internet Connection")
        #expect(notice.action == .tryAgain)
        #expect(Problem.networkProblem(.offline).notice(host: host).scope == .account)
    }

    @Test func aLinkNothingCanOpenOffersTheBrowser() {
        let notice = Problem.linkNotFound("https://blog.example/a").notice(host: host)
        #expect(notice.scope == .unavailable)
        #expect(notice.status == "Nothing to Act On Here")
        #expect(notice.action == .openInBrowser)
    }

    @Test func anAccountThatCantReadTheLinkIsACompactRow() {
        let notice = Problem.notAvailable("Bluesky can’t open Fediverse links.").notice(host: host)
        #expect(notice.scope == .otherAccounts)
        #expect(notice.status == "Not Available to This Account")
        #expect(notice.action == nil)
    }

    @Test func anUnsupportedServerIsAFooter() {
        let notice = Problem.unsupportedServer().notice(host: host)
        #expect(notice.scope == .footer)
        #expect(notice.status == "Unsupported Server")
    }

    @Test func aSentReplyHasWordsAndViewReply() {
        #expect(Notice.replySent.status == "Reply Sent")
        #expect(Notice.replySent.action == .viewReply)
        #expect(NoticeAction.tryAgain.rawValue == "Try Again" && NoticeAction.signIn.rawValue == "Sign In")
    }

    @Test func everyStatusIsATitleCaseFragmentWithoutAFullStop() {
        let problems: [(Problem, Action?)] = [
            (.networkProblem(.failed("x")), nil), (.sessionEnded(handle: "a@b"), nil), (.rejected(status: 400), .like),
            (.uncertain(), .reply), (.linkNotFound("https://a.example"), nil), (.notAvailable("r"), nil),
            (.unsupportedServer(), nil),
        ]
        for (problem, action) in problems {
            let status = problem.notice(host: "x.example", action: action).status
            #expect(!status.hasSuffix("."), "\(status)")
            let words = status.split(separator: " ").filter { !["to", "of", "on", "at"].contains($0.lowercased()) }
            #expect(words.allSatisfy { $0.first?.isUppercase == true || $0.first?.isNumber == true || $0.contains(".") }, "\(status)")
        }
    }

    @Test func problemsCarryTheirKindWithoutMatchingWords() {
        #expect(Problem.sessionEnded(handle: "a@b").sessionEnded)
        #expect(Problem.uncertain().ambiguous)
        #expect(!Problem.refused().ambiguous)
        #expect(Problem.of(HTTPError.timedOut).kind == .slow(sent: false))
    }

    @Test func oauthProblemsKeepTheDetail() {
        #expect(Problem.oauth("access_denied", description: "No").detail == "access_denied — No")
        #expect(Problem.oauth("server_error").title == "Connection failed")
    }
}
