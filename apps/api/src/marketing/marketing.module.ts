import { Module } from "@nestjs/common";
import { PhysioModule } from "../physio/physio.module.js";
import { MarketingController } from "./marketing.controller.js";
import { MarketingService } from "./marketing.service.js";

@Module({
    imports: [PhysioModule],
    controllers: [MarketingController],
    providers: [MarketingService],
})
export class MarketingModule { }
