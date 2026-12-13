import { Module } from "@nestjs/common";
import { ExerciseLinksController } from "./exercise-links.controller.js";
import { ExerciseLinksService } from "./exercise-links.service.js";

@Module({
    controllers: [ExerciseLinksController],
    providers: [ExerciseLinksService],
    exports: [ExerciseLinksService],
})
export class ExerciseLinksModule { }
