
const createPayment = (req, res) => {
  return res.status(200).json({
    success: true,
    message: "API pembayaran Mandalika Motor berhasil!",
    status: "simulation_only"
  });
};

module.exports = { createPayment };
