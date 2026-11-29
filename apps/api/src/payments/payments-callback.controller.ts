import { Controller, Get, Param } from "@nestjs/common";
import { PaymentsService } from "./payments.service.js";

/**
 * Public (no JWT) endpoints called by the browser after a Paystack redirect.
 * These routes only confirm payments that Paystack itself reports as successful,
 * so removing the auth guard is safe — the guard was preventing confirmation when
 * the callback landed on the wrong domain and had no session cookie.
 */
@Controller("payments")
export class PaymentsCallbackController {
    constructor(private readonly payments: PaymentsService) { }

    @Get("confirm-callback/:reference")
    confirmCallback(@Param("reference") reference: string) {
        return this.payments.confirmFromCallback(reference);
    }

    @Get("appointments/:appointmentId/confirm")
    confirmByAppointment(@Param("appointmentId") appointmentId: string) {
        return this.payments.confirmByAppointmentId(appointmentId);
    }
}
