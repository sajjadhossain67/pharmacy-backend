import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from "@nestjs/common";
import { MedicinesService } from "./medicines.service";
import { CreateMedicineDto } from "./dto/create-medicine.dto";
import { UpdateMedicineDto } from "./dto/update-medicine.dto";
import { QueryMedicineDto } from "./dto/query-medicine.dto";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";

@Controller("medicines")
@UseGuards(JwtAuthGuard)
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Get()
  findAll(@Query() query: QueryMedicineDto) {
    return this.medicinesService.findAll(query);
  }

  // IMPORTANT: barcode route MUST stay above :id route.
  // NestJS matches routes top-down; if :id comes first it would
  // capture the literal string "barcode" as an id value.
  @Get("barcode/:code")
  findByBarcode(@Param("code") code: string) {
    return this.medicinesService.findByBarcode(code);
  }

  @Get(":id")
  findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.medicinesService.findOne(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createMedicineDto: CreateMedicineDto) {
    return this.medicinesService.create(createMedicineDto);
  }

  @Patch(":id")
  @UseGuards(RolesGuard)
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() updateMedicineDto: UpdateMedicineDto,
  ) {
    return this.medicinesService.update(id, updateMedicineDto);
  }

  @Delete(":id")
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.OK)
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.medicinesService.remove(id);
  }
}
