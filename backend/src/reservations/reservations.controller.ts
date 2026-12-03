import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { Reservation, ReservationStatus } from '../common/hotel.types.js';
import type {
  CancelReservationResponse,
  CreateReservationDto,
  PriceQuoteResponse,
  UpdateReservationStatusDto,
} from './reservations.dto.js';
import { ReservationsService } from './reservations.service.js';

@Controller('api/reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Get()
  findAll(
    @Query('status') status?: ReservationStatus,
    @Query('code') code?: string,
  ): Reservation[] {
    return this.reservationsService.findAll({
      status: status || undefined,
      code: code || undefined,
    });
  }

  @Get('quote')
  getQuote(
    @Query('roomId') roomId: string,
    @Query('checkIn') checkIn: string,
    @Query('checkOut') checkOut: string,
  ): PriceQuoteResponse {
    return this.reservationsService.calculateQuote(roomId, checkIn, checkOut);
  }

  @Get('code/:code')
  findByCode(@Param('code') code: string): Reservation {
    return this.reservationsService.findByCode(code);
  }

  @Get(':id')
  findById(@Param('id') id: string): Reservation {
    return this.reservationsService.findById(id);
  }

  @Post()
  async create(@Body() dto: CreateReservationDto): Promise<Reservation> {
    return this.reservationsService.create(dto);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateReservationStatusDto,
  ): Reservation {
    return this.reservationsService.updateStatus(id, dto.status);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string): CancelReservationResponse {
    return this.reservationsService.cancel(id);
  }
}
