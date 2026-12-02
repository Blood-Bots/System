const express = require('express');
const { getCommonData } = require('../middlewares');
const logger = require('../../../utils/core/logger');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/leaderboard", checkAdminMiddleware, async (req, res) => {
        try {
            const commonData = await getCommonData(client);
            res.render("leaderboard", {
                user: req.user,
                active: 'leaderboard',
                ...commonData
            });
        } catch (err) {
            logger.error("SERVER", "Error rendering leaderboard page", err);
            res.status(500).send("Error loading leaderboard");
        }
    });

    return router;
};
