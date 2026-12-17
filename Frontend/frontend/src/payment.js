import api from "./api";

// true = paid, false = user closed the popup
export async function payForBooking(bookingId, user) {
  const { data: o } = await api.post("/payment/create-order", {
    booking_id: bookingId,
  });

  return new Promise((resolve, reject) => {
    if (!window.Razorpay) {
      return reject(new Error("Razorpay could not load. Check internet / turn off adblock."));
    }
    const rzp = new window.Razorpay({
      key: o.key_id,
      amount: o.amount,
      currency: o.currency,
      order_id: o.order_id,
      name: "Online Event Planner",
      description: `Booking #${bookingId}`,
      prefill: { name: user?.name },
      theme: { color: "#5b3df5" },
      handler: async (resp) => {
        try {
          await api.post("/payment/verify", resp);
          resolve(true);
        } catch (e) {
          reject(e);
        }
      },
      modal: { ondismiss: () => resolve(false) },
    });
    rzp.on("payment.failed", (r) =>
      reject(new Error(r.error?.description || "Payment failed")));
    rzp.open();
  });
}