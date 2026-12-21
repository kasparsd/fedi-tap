import Foundation

/// The languages the composer offers: ISO 639-1 codes, which Mastodon's `language`, an ActivityPub note's
/// `contentMap` and atproto's `langs` all take.
public let composerLanguages: [String] = (
    "ar bg ca cs cy da de el en eo es et eu fa fi fr ga gl he hi hr hu id is it ja ko lt lv nl no pl pt ro ru "
        + "sk sl sr sv th tr uk vi zh"
).split(separator: " ").map(String.init)

/// True for a language the composer offers.
public func knownLanguage(_ code: String) -> Bool { composerLanguages.contains(code) }

/// A language with its name in the reader's own language.
public struct LanguageOption: Sendable, Hashable, Identifiable {
    public var code: String
    public var name: String
    public var id: String { code }
}

/// The languages, named in `locale` and sorted by name.
public func languageOptions(locale: Locale = .current) -> [LanguageOption] {
    composerLanguages
        .map { code in
            LanguageOption(code: code, name: locale.localizedString(forLanguageCode: code) ?? code)
        }
        .sorted { $0.name.compare($1.name, locale: locale) == .orderedAscending }
}
