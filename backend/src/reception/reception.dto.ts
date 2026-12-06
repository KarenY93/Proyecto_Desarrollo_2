import { BadRequestException } from '@nestjs/common';

export interface ChangeRoomDto {
  roomId: string;
}

export function parseChangeRoom(body: unknown): ChangeRoomDto {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new BadRequestException(
      'El cuerpo de la solicitud debe ser un objeto JSON.',
    );
  }
  const roomId = (body as Record<string, unknown>)['roomId'];
  if (typeof roomId !== 'string' || roomId.trim() === '') {
    throw new BadRequestException(
      'El campo "roomId" es obligatorio y debe ser un texto no vacío.',
    );
  }
  return { roomId: roomId.trim() };
}
