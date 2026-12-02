const express = require('express');
const Transcript = require('../../../models/tickets/Transcript');
const { renderTranscriptHtml } = require('../../../utils/features/transcriptUtils');

module.exports = (client) => {
    const router = express.Router();

    router.get("/transcript/:id", async (req, res) => {
        try {
            const transcript = await Transcript.findOne({ shortId: req.params.id });
            if (!transcript) return res.status(404).send("<h1>Transcript not found</h1>");
            if (transcript.messages && Array.isArray(transcript.messages)) {
                const html = renderTranscriptHtml(transcript.channelName, transcript.messages);
                res.setHeader("Content-Type", "text/html");
                return res.send(html);
            }
            if (transcript.htmlContent) {
                res.setHeader("Content-Type", "text/html");
                return res.send(transcript.htmlContent);
            }
            res.status(404).send("<h1>Transcript content is empty</h1>");
        } catch (err) {
            console.error("[EXPRESS ERROR]", err);
        }
    });

    return router;
};
