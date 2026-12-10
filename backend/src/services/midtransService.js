const snap = require('../config/midtrans');

const createSnapPayment = async ({
  orderId,
  grossAmount,
  paymentMethod
}) => {
  if (
    typeof orderId !== 'string' ||
    !orderId.startsWith('MM-') ||
    !Number.isSafeInteger(grossAmount) ||
    grossAmount <= 0
  ) {
    throw new Error('Data pembayaran tidak valid');
  }

  const paymentMethods = {
    qris: ['other_qris'],
    virtual_account: [
      'bca_va',
      'bni_va',
      'bri_va',
      'permata_va',
      'echannel'
    ]
  };

  const enabledPayments = paymentMethods[paymentMethod];

  if (!enabledPayments) {
    throw new Error('Metode pembayaran tidak didukung');
  }

  const parameter = {
    transaction_details: {
      order_id: orderId,
      gross_amount: grossAmount
    },
    enabled_payments: enabledPayments
  };

  const transaction = await snap.createTransaction(parameter);

  return {
    token: transaction.token,
    redirect_url: transaction.redirect_url
  };
};

module.exports = {
  createSnapPayment
};