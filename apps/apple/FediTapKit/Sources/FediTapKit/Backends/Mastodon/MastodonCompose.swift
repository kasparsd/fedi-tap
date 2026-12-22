import Foundation

extension MastodonBackend {
    /// An image the server is still processing answers 202; asking for it says 206 until it is ready.
    private func processed(_ mediaID: String, session: AccountSession) async throws {
        for attempt in 0..<20 {
            try await pause(attempt == 0 ? 0.3 : 1)
            let response = try await api.call(session, "/api/v1/media/\(encode(mediaID))")
            if response.status == 200 { return }
            if response.status != 206 { throw api.rejected(response) }
        }
        throw Problem(
            title: "Image still processing",
            message: "Your server is still processing the image.",
            steps: "Try again in a moment.",
            detail: "The image wasn’t ready after 20 seconds."
        )
    }

    /// Uploads one image with its description and returns the server's id for it.
    private func upload(_ image: DraftImage, session: AccountSession) async throws -> String {
        var form = Multipart()
        form.file("file", filename: image.filename.isEmpty ? "image" : image.filename, mimeType: image.mimeType, data: image.data)
        let description = image.altText.trimmed
        if !description.isEmpty { form.field("description", description) }
        let response = try await api.post(
            session,
            "/api/v2/media",
            MastodonAPI.Options(multipart: form, timeout: 90, uploading: true)
        )
        guard let id = response.json(limit: 20_000)?["id"].string else {
            throw Problem(
                title: "Image not accepted",
                message: "Your server didn’t accept the image.",
                detail: "The answer had no media id."
            )
        }
        if response.status == 202 { try await processed(id, session: session) }
        return id
    }

    /// Sends a reply (to `draft.reply`) or a new post: plain text, the images uploaded first, and the
    /// language when one is set. A reply has the visibility it is given (never wider than the post it
    /// answers), else that of the post. A new post has the visibility chosen (public when none). The
    /// idempotency key belongs to the draft, so sending the same draft again after an unclear answer can't
    /// post it twice.
    public func compose(_ draft: Draft, session: AccountSession) async throws -> ActionResult {
        let reply = draft.reply
        guard !draft.text.trimmed.isEmpty || !draft.images.isEmpty else { throw Problem.nothingToSend() }
        var mediaIDs: [String] = []
        for (index, image) in draft.images.enumerated() {
            do {
                mediaIDs.append(try await upload(image, session: session))
            } catch var problem as Problem {
                // Say which image, so the person knows what to remove or replace.
                problem.message = "Image \(index + 1) (\(image.filename.isEmpty ? "unnamed" : image.filename)) wasn’t accepted. \(problem.message)"
                throw problem
            }
        }
        let visibility = reply != nil ? (draft.visibility ?? reply?.visibility) : (draft.visibility ?? .public)
        var fields: [(String, String)] = [
            ("status", composeText(draft.text, reply: reply, visibility: draft.visibility)),
            ("visibility", (visibility ?? .public).rawValue),
        ]
        if let statusID = reply?.extras["statusId"] { fields.append(("in_reply_to_id", statusID)) }
        if !draft.language.isEmpty { fields.append(("language", draft.language)) }
        for id in mediaIDs { fields.append(("media_ids[]", id)) }
        do {
            try await api.post(
                session,
                "/api/v1/statuses",
                MastodonAPI.Options(
                    form: fields,
                    headers: ["Idempotency-Key": draft.idempotencyKey ?? randomString()]
                )
            )
        } catch let problem as Problem {
            // Not every server honors the idempotency key, so a lost answer may hide a post that was made.
            switch problem.kind {
            case .unreachable, .slow:
                throw Problem.uncertain(problem.detail)
            default:
                if problem.detail?.hasPrefix("HTTP 5") == true { throw Problem.uncertain(problem.detail) }
                throw problem
            }
        }
        return ActionResult(action: reply == nil ? .post : .reply, undoable: false)
    }
}
