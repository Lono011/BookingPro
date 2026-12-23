"use client";
import { useEffect, useState } from "react";
import {
  ConfirmationCard,
  confirmationKey,
  type SafeConfirmation,
} from "./BookingFlow";

export default function BookingSuccess() {
  const [confirmation, setConfirmation] = useState<
    SafeConfirmation | null | undefined
  >(undefined);
  useEffect(() => {
    try {
      const item = window.sessionStorage.getItem(confirmationKey);
      const value = item ? (JSON.parse(item) as SafeConfirmation) : null;
      Promise.resolve().then(() =>
        setConfirmation(
          value &&
            value.id &&
            value.serviceName &&
            /^\d{4}-\d{2}-\d{2}$/.test(value.date)
            ? value
            : null,
        ),
      );
    } catch {
      Promise.resolve().then(() => setConfirmation(null));
    }
  }, []);
  return (
    <section className="public-container p-booking-page">
      {confirmation === undefined ? (
        <p className="p-empty p-skeleton-receipt" role="status">
          Загружаем подтверждение…
        </p>
      ) : (
        <ConfirmationCard confirmation={confirmation} />
      )}
    </section>
  );
}
