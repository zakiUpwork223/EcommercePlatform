const getServerAddress = (req, res) => {
  try {
    const address = process.env.ETH_RECEIVER_ADDRESS;
    if (!address) {
      return res
        .status(404)
        .json({ error: "ETH receiver address not configured on server" });
    }
    return res.json({ address });
  } catch (err) {
    return res.status(500).json({ error: "Unable to fetch server address" });
  }
};

module.exports = { getServerAddress };


