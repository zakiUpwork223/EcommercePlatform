const router = require("express").Router();
const { getServerAddress } = require("../controller/crypto");

// GET /api/crypto/address -> { address: "0x..." }
router.get("/crypto/address", getServerAddress);

module.exports = router;


