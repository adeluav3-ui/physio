import { Module } from "@nestjs/common";
import { LibraryFeedbackController } from "./library-feedback.controller.js";
import { LibraryFeedbackService } from "./library-feedback.service.js";

@Module({
    controllers: [LibraryFeedbackController],
    providers: [LibraryFeedbackService],
})
export class LibraryFeedbackModule { }
