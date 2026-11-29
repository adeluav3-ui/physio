import { Module } from "@nestjs/common";
import { PaymentsService } from "./payments.service.js";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsCallbackController } from "./payments-callback.controller.js";
import { PaystackWebhookController } from "./paystack-webhook.controller.js";
import { PaymentsAdminController } from "./payments-admin.controller.js";

@Module({
    imports: [],
    providers: [PaymentsService],
    controllers: [PaymentsController, PaymentsCallbackController, PaystackWebhookController, PaymentsAdminController],
    exports: [PaymentsService],
})
export class PaymentsModule { }