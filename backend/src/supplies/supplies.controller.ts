import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  parseMinibarConsumption,
  parseRestock,
  parseUpdateSupplyItem,
} from './supplies.dto.js';
import { SuppliesService } from './supplies.service.js';
import type {
  LowStockAlert,
  MinibarConsumptionResult,
  ReservationCharges,
  RoomSupplies,
  StockLine,
  SupplyItem,
} from './supplies.types.js';

@Controller('api/supplies')
export class SuppliesController {
  constructor(
    @Inject(SuppliesService) private readonly supplies: SuppliesService,
  ) {}

  @Get('items')
  listItems(): SupplyItem[] {
    return this.supplies.listItems();
  }

  @Patch('items/:itemId')
  updateItem(
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ): SupplyItem {
    return this.supplies.updateItem(itemId, parseUpdateSupplyItem(body));
  }

  @Get('alerts')
  alerts(): LowStockAlert[] {
    return this.supplies.listLowStockAlerts();
  }

  @Get('rooms/:roomId')
  roomSupplies(@Param('roomId') roomId: string): RoomSupplies {
    return this.supplies.getRoomSupplies(roomId);
  }

  @Post('rooms/:roomId/restock')
  @HttpCode(200)
  restock(@Param('roomId') roomId: string, @Body() body: unknown): StockLine {
    return this.supplies.restock(roomId, parseRestock(body));
  }

  @Post('rooms/:roomId/minibar-consumption')
  @HttpCode(201)
  consume(
    @Param('roomId') roomId: string,
    @Body() body: unknown,
  ): MinibarConsumptionResult {
    return this.supplies.registerMinibarConsumption(
      roomId,
      parseMinibarConsumption(body),
    );
  }

  @Get('reservations/:reservationId/consumptions')
  charges(@Param('reservationId') reservationId: string): ReservationCharges {
    return this.supplies.getReservationCharges(reservationId);
  }
}
