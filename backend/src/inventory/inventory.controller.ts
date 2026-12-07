import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type {
  Room,
  RoomOperationalStatus,
  RoomType,
} from '../common/hotel.types.js';
import {
  parseCreateRoom,
  parseCreateRoomType,
  parseRoomStatus,
  parseUpdateRoom,
  parseUpdateRoomType,
} from './inventory.dto.js';
import { InventoryService } from './inventory.service.js';

@Controller('api/inventory')
export class InventoryController {
  constructor(
    @Inject(InventoryService) private readonly inventory: InventoryService,
  ) {}

  // ---------- Tipos de habitación ----------

  @Get('room-types')
  listRoomTypes(): RoomType[] {
    return this.inventory.listRoomTypes();
  }

  @Get('room-types/:id')
  getRoomType(@Param('id') id: string): RoomType {
    return this.inventory.getRoomType(id);
  }

  @Post('room-types')
  @HttpCode(201)
  createRoomType(@Body() body: unknown): RoomType {
    return this.inventory.createRoomType(parseCreateRoomType(body));
  }

  @Patch('room-types/:id')
  updateRoomType(@Param('id') id: string, @Body() body: unknown): RoomType {
    return this.inventory.updateRoomType(id, parseUpdateRoomType(body));
  }

  @Delete('room-types/:id')
  @HttpCode(204)
  deleteRoomType(@Param('id') id: string): void {
    this.inventory.deleteRoomType(id);
  }

  // ---------- Habitaciones ----------

  @Get('rooms')
  listRooms(
    @Query('status') status?: string,
    @Query('roomTypeId') roomTypeId?: string,
  ): Room[] {
    return this.inventory.listRooms({
      status: status ? parseRoomStatus(status) : undefined,
      roomTypeId,
    });
  }

  @Get('rooms/:id')
  getRoom(@Param('id') id: string): Room {
    return this.inventory.getRoom(id);
  }

  @Post('rooms')
  @HttpCode(201)
  createRoom(@Body() body: unknown): Room {
    return this.inventory.createRoom(parseCreateRoom(body));
  }

  @Patch('rooms/:id')
  updateRoom(@Param('id') id: string, @Body() body: unknown): Room {
    return this.inventory.updateRoom(id, parseUpdateRoom(body));
  }

  @Patch('rooms/:id/status')
  changeRoomStatus(
    @Param('id') id: string,
    @Body() body: { status?: unknown },
  ): Room {
    const status: RoomOperationalStatus = parseRoomStatus(body?.status);
    return this.inventory.changeRoomStatus(id, status);
  }

  @Delete('rooms/:id')
  @HttpCode(204)
  deleteRoom(@Param('id') id: string): void {
    this.inventory.deleteRoom(id);
  }
}