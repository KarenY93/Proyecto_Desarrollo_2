import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseChangeRoom } from './reception.dto.js';

describe('parseChangeRoom', () => {
  it('acepta un roomId válido y recorta espacios', () => {
    expect(parseChangeRoom({ roomId: ' room-202 ' })).toEqual({
      roomId: 'room-202',
    });
  });

  it('rechaza cuerpos inválidos', () => {
    expect(() => parseChangeRoom(null)).toThrow(BadRequestException);
    expect(() => parseChangeRoom([])).toThrow(BadRequestException);
    expect(() => parseChangeRoom({})).toThrow(BadRequestException);
    expect(() => parseChangeRoom({ roomId: '  ' })).toThrow(
      BadRequestException,
    );
    expect(() => parseChangeRoom({ roomId: 5 })).toThrow(BadRequestException);
  });
});
