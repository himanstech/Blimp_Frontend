const SUCCESS_MODAL_EVENT = "blimp:success-modal";
const pendingQueue = [];

export function subscribeSuccessModal(listener) {
  if (typeof window === "undefined") return () => {};

  const handleEvent = (event) => {
    if (event?.detail) {
      listener(event.detail);
    }
  };

  window.addEventListener(SUCCESS_MODAL_EVENT, handleEvent);

  while (pendingQueue.length > 0) {
    listener(pendingQueue.shift());
  }

  return () => {
    window.removeEventListener(SUCCESS_MODAL_EVENT, handleEvent);
  };
}

export function showSuccessModal(message, options = {}) {
  const normalizedMessage =
    typeof message === "string" && message.trim()
      ? message.trim()
      : "Completed successfully!";

  const payload = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: options.title || "Success!",
    message: normalizedMessage,
    buttonText: options.buttonText || "Continue",
    onClose: typeof options.onClose === "function" ? options.onClose : null,
  };

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SUCCESS_MODAL_EVENT, { detail: payload }));
  } else {
    pendingQueue.push(payload);
  }
}

export function formatPayoutSuccessMessage(message) {
  const cleaned = String(message || "")
    .replace(/\s*Final status will arrive by webhook\.?/gi, "")
    .trim();
  if (!cleaned) {
    return "Withdrawal request submitted successfully. Your request will be processed within 24 hours.";
  }
  return /24 hours/i.test(cleaned)
    ? cleaned
    : `${cleaned} Your request will be processed within 24 hours.`;
}
