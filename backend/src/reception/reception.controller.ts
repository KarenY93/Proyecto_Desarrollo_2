import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { parseChangeRoom } from './reception.dto.js';
import { ReceptionService } from './reception.service.js';
import type {
  AccountStatement,
  ChangeRoomResult,
  CheckInResult,
  CheckOutResult,
} from './reception.types.js';

@Controller('api/reception')
export class ReceptionController {
  constructor(
    @Inject(ReceptionService) private readonly reception: ReceptionService,
  ) {}

  @Post('reservations/:reservationId/check-in')
  @HttpCode(200)
  checkIn(@Param('reservationId') reservationId: string): CheckInResult {
    return this.reception.checkIn(reservationId);
  }

  @Post('reservations/:reservationId/check-out')
  @HttpCode(200)
  checkOut(@Param('reservationId') reservationId: string): CheckOutResult {
    return this.reception.checkOut(reservationId);
  }

  @Post('reservations/:reservationId/change-room')
  @HttpCode(200)
  changeRoom(
    @Param('reservationId') reservationId: string,
    @Body() body: unknown,
  ): ChangeRoomResult {
    return this.reception.changeRoom(
      reservationId,
      parseChangeRoom(body).roomId,
    );
  }

  @Get('reservations/:reservationId/account')
  account(@Param('reservationId') reservationId: string): AccountStatement {
    return this.reception.getAccount(reservationId);
  }

  @Get('reservations/:reservationId/account/pdf')
  accountPdf(@Param('reservationId') reservationId: string): StreamableFile {
    const { filename, content } = this.reception.getAccountPdf(reservationId);
    return new StreamableFile(content, {
      type: 'application/pdf',
      disposition: `inline; filename="${filename}"`,
    });
  }
}
